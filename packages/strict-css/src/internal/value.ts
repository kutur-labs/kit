// A value as data: CSS text with the names left open. A custom property, keyframes and a mark
// are references, so the stylesheet's writer chooses what each is called (a hash here, a short
// name in an app's build) and the text around them is fixed when the value is made.

import type { Frames, Kind, Value } from "../Css.ts";
import type { Range, Spec } from "./table.ts";

import * as Data from "effect/Data";
import * as Predicate from "effect/Predicate";

import { InvalidValue, shown } from "./errors.ts";

/** A name the stylesheet's writer chooses. */
export type Ref = Data.TaggedEnum<{
  /** A token, by `group.name`. */
  Var: { readonly id: string };
  /**
   * A custom property effect/ui/kit writes inline, by its own name. `otherwise` is the text
   * read where the part writes none.
   */
  Fact: { readonly name: string; readonly otherwise?: string };
  /** A number a view gives as a prop of a recipe that lists it under `dynamic`. */
  Dynamic: { readonly name: string };
  Frames: { readonly id: string };
  Mark: { readonly name: string };
}>;

export const Ref = Data.taggedEnum<Ref>();

/** CSS text, in pieces: text as it is written, and names. */
export type Tree = ReadonlyArray<string | Ref>;

/** One thing written where a value goes: a text form, or a composed value. */
export type Written = Value<Kind, string> | string | number;

/** What a key of a look takes besides: keyframes, for `animationName`. */
export type Single = Written | Frames<string>;

const brand = "~strict-css/value";

/** What `Css` and `Token` make. Frozen, and plain data but for a dynamic's `toString`. */
export interface Composed {
  readonly [brand]: Kind;
  readonly tree: Tree;
  /** The tree is the inside of a `calc()`: written with its brackets alone inside another. */
  readonly math: boolean;
  /** The facts of a part the value reads. */
  readonly reads: ReadonlyArray<string>;
}

export const compose = (
  kind: Kind,
  tree: Tree,
  options: { readonly math?: boolean; readonly reads?: ReadonlyArray<string> } = {},
): Composed =>
  Object.freeze({
    [brand]: kind,
    tree: Object.freeze([...tree]),
    math: options.math ?? false,
    reads: Object.freeze([...new Set(options.reads)]),
  });

export const isComposed = <V extends Single | undefined>(value: V): value is V & Composed =>
  Predicate.isObject(value) &&
  Predicate.hasProperty(value, brand) &&
  Predicate.hasProperty(value, "tree");

export const kindOf = (value: Composed): Kind => value[brand];

// A number as CSS reads it, with no exponent: `${number}` in a type also takes "1e3" and
// "Infinity", which this refuses.
const magnitude = String.raw`(?:0|[1-9]\d*)(?:\.\d*[1-9])?`;

const lengthText = new RegExp(
  `^-?${magnitude}(?:px|rem|em|ch|lh|rlh|vw|vh|dvw|dvh|svh|lvh|cqi|cqb|%)$`,
);

const timeText = new RegExp(`^${magnitude}(?:ms|s)$`);

const angleText = new RegExp(`^-?${magnitude}(?:deg|turn)$`);

const hexText = /^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/i;

const trackText = new RegExp(`^${magnitude}fr$`);

const keywords: Readonly<Record<Kind, ReadonlyArray<string>>> = {
  color: ["transparent", "currentColor"],
  length: [],
  number: [],
  time: [],
  angle: [],
  easing: ["linear", "ease", "ease-in", "ease-out", "ease-in-out", "step-start", "step-end"],
  shadow: ["none"],
  properties: ["none", "all"],
  fontFamily: [],
  position: [
    "center",
    "top",
    "bottom",
    "left",
    "right",
    "top left",
    "top right",
    "bottom left",
    "bottom right",
  ],
  string: [],
  tracks: [],
  times: [],
  pair: [],
  clip: [],
  image: [],
  timeline: [],
  corner: [],
  filter: [],
  textShadow: [],
  span: [],
  factors: [],
};

/** The words a kind takes as they are written, beside its text forms. */
export const keywordsOf = (kind: Kind): ReadonlyArray<string> => keywords[kind];

// `0.5rem` is `.5rem` and `#ffffff` is `#fff`: the same value in fewer bytes.
const trimmed = (text: string): string => text.replace(/^(-?)0+(?=\.\d)/, "$1");

const shortHex = (text: string): string => {
  const hex = text.toLowerCase();
  const pairs = hex.slice(1).match(/../g) ?? [];

  return (hex.length === 7 || hex.length === 9) && pairs.every((pair) => pair[0] === pair[1])
    ? `#${pairs.map((pair) => pair[0]).join("")}`
    : hex;
};

/** A finite number as CSS text, or `undefined`. JavaScript writes small ones as `1e-7`, which CSS reads. */
const numberText = (value: Single): string | undefined =>
  Predicate.isNumber(value) && Number.isFinite(value) ? trimmed(String(value)) : undefined;

const patterns: Readonly<Partial<Record<Kind, RegExp>>> = {
  length: lengthText,
  time: timeText,
  angle: angleText,
  tracks: trackText,
};

/** The text of something written for a kind, or `undefined` if the kind does not take it. */
const textOf = (kind: Kind, input: Single): string | undefined => {
  if (Predicate.isNumber(input)) {
    if (kind === "number") return numberText(input);

    return kind === "length" && input === 0 ? "0" : undefined;
  }

  if (!Predicate.isString(input)) return undefined;

  if (keywords[kind].includes(input)) return input;

  if (kind === "color") return hexText.test(input) ? shortHex(input) : undefined;

  return patterns[kind]?.test(input) === true ? trimmed(input) : undefined;
};

const taken = (kinds: ReadonlyArray<Kind>, words: ReadonlyArray<string>): string => {
  const forms = [
    ...kinds.map((kind) => `${/^[aeiou]/.test(kind) ? "an" : "a"} ${kind}`),
    ...words.map((word) => JSON.stringify(word)),
  ];

  return `It takes ${forms.join(", ") || "nothing"}.`;
};

// What a range takes, as the end of a sentence.
const ranged = (range: Range): string =>
  [
    range.whole === true ? "a whole number" : "",
    range.nonZero === true ? "not 0" : "",
    range.min === undefined ? "" : `${range.min} or more`,
    range.max === undefined ? "" : `${range.max} or less`,
  ]
    .filter((part) => part !== "")
    .join(", ");

// A number or a length written as text, held to the property's range: outside it the browser
// drops the declaration. A composed value is a calculation or a token, whose number no build
// knows.
const inRange = (range: Range | undefined, kind: Kind, text: string): boolean => {
  if (range === undefined || (kind !== "number" && kind !== "length")) return true;

  const number = Number.parseFloat(text);

  return (
    (range.min === undefined || number >= range.min) &&
    (range.max === undefined || number <= range.max) &&
    (range.whole !== true || Number.isInteger(number)) &&
    (range.nonZero !== true || number !== 0)
  );
};

// A text form as a read value, or `InvalidValue` for a number outside the property's range.
const within = (
  where: string,
  range: Range | undefined,
  kind: Kind,
  text: string,
  written: string,
): Read => {
  if (!inRange(range, kind, text)) {
    throw new InvalidValue({ where, value: written, takes: `It takes ${ranged(range ?? {})}.` });
  }

  return { kind, tree: [text], math: false, reads: [] };
};

// A length or a number as a tree holds it: `-.5px` for "-0.5px".
const measureText = /^-?(?:\d+\.?\d*|\.\d+)[a-z%]*$/;

// A composed value, held to what the property reads of it beyond its kind. The two lengths of a
// pair are held to the property's range as one length is: `border-spacing:2px -4px` is dropped
// as `border-spacing:-4px` is. A length inside a calculation or a function is no length of the
// pair. And tracks that repeat are refused where the property takes them written out.
const composedWithin = (where: string, range: Range | undefined, kind: Kind, tree: Tree): void => {
  if (range?.repeats === false && Predicate.isString(tree[0]) && tree[0].startsWith("repeat(")) {
    throw new InvalidValue({
      where,
      value: "a repeat of tracks",
      takes:
        "It takes its tracks written out: Css.tracks with no count. A browser reads repeat() in gridTemplateRows and gridTemplateColumns alone.",
    });
  }

  if (kind !== "pair") return;

  let depth = 0;

  for (const piece of tree) {
    if (!Predicate.isString(piece)) continue;

    if (piece.endsWith("(")) depth += 1;
    else if (piece === ")") depth -= 1;
    else if (depth === 0 && measureText.test(piece))
      within(where, range, "length", piece, shown(piece));
  }
};

/** What one written value comes to: its text, and the facts it reads. */
export interface Read {
  readonly kind: Kind | undefined;
  readonly tree: Tree;
  readonly math: boolean;
  readonly reads: ReadonlyArray<string>;
}

/**
 * Reads something written where values of `kinds` and the keywords `words` are taken: a composed
 * value of one of the kinds, a text form of one, or a keyword. Anything else is `InvalidValue`,
 * which is what a value behind a cast meets.
 */
export const read = (
  where: string,
  spec: Pick<Spec, "kinds" | "words" | "range">,
  input: Single,
): Read => {
  if (isComposed(input)) {
    const kind = kindOf(input);

    if (spec.kinds.includes(kind)) {
      composedWithin(where, spec.range, kind, input.tree);

      return { kind, tree: input.tree, math: input.math, reads: input.reads };
    }
  } else {
    for (const kind of spec.kinds) {
      const text = textOf(kind, input);

      if (text !== undefined) return within(where, spec.range, kind, text, shown(input));
    }

    if (Predicate.isString(input) && spec.words.includes(input)) {
      return { kind: undefined, tree: [input], math: false, reads: [] };
    }
  }

  throw new InvalidValue({
    where,
    value: isComposed(input) ? `a ${kindOf(input)}` : shown(input),
    takes: taken(spec.kinds, spec.words),
  });
};

/** A read value as it stands alone. */
export const wholeOf = (value: Read): Tree =>
  value.math ? ["calc(", ...value.tree, ")"] : value.tree;

/** A read value as an operand of a calculation. */
export const operandOf = (value: Read): Tree =>
  value.math ? ["(", ...value.tree, ")"] : value.tree;

/** The kind of a token's default, read off what is written. */
export const kindOfWritten = (where: string, input: Single): Kind => {
  const kinds: ReadonlyArray<Kind> = ["number", "color", "time", "angle", "length"];

  const kind = isComposed(input)
    ? kindOf(input)
    : kinds.find((candidate) => textOf(candidate, input) !== undefined);

  if (kind === undefined) {
    throw new InvalidValue({
      where,
      value: shown(input),
      takes: "It takes a number, a hex color, a length, a time, an angle or a composed value.",
    });
  }

  return kind;
};

/** Whether a tree reads a token, a dynamic property or a fact of a part. */
export const refers = (tree: Tree): boolean => tree.some((piece) => !Predicate.isString(piece));

/** Whether a tree reads one token. */
export const readsVariable = (tree: Tree, id: string): boolean =>
  tree.some((piece) => !Predicate.isString(piece) && Ref.$is("Var")(piece) && piece.id === id);

/** A string as CSS quotes it. Every character that could end the string or the rule is escaped. */
export const quoted = (text: string): string =>
  `"${text.replaceAll(/["\\<>{};\n\r\f]/g, (char) => `\\${char.codePointAt(0)?.toString(16) ?? ""} `)}"`;

/** A finite number as CSS text, or `InvalidValue`. */
export const finite = (where: string, value: number): string => {
  const text = numberText(value);

  if (text === undefined) {
    throw new InvalidValue({ where, value: shown(value), takes: "It takes a finite number." });
  }

  return text;
};
