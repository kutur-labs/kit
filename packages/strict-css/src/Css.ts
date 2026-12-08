/**
 * Composed values. A value is written as text where the type of the text is exact (a number with
 * a unit, a keyword, a hex color) and with a constructor of this module where it is not: a
 * calculation, a mix of two colors, a shadow. Every constructor takes the text forms too.
 *
 * A style module imports this module. A view does not: values exist while styles are built.
 *
 * @since 0.1.0
 */

import type { Key, Range } from "./internal/table.ts";
import type { Wrong } from "./internal/wrong.ts";

import * as Predicate from "effect/Predicate";

import { InvalidValue, shown } from "./internal/errors.ts";
import { group, kebab, longhand } from "./internal/table.ts";
import {
  compose,
  finite,
  isComposed,
  kindOf,
  operandOf,
  quoted,
  read,
  wholeOf,
  type Read,
  type Tree,
  type Written,
} from "./internal/value.ts";

declare const KindId: unique symbol;

/** What a value is a value of. A property takes some kinds and no other. */
export type Kind =
  | "color"
  | "length"
  | "number"
  | "time"
  | "angle"
  | "easing"
  | "shadow"
  | "properties"
  | "fontFamily"
  | "position"
  | "string"
  | "tracks"
  | "times"
  | "pair"
  | "clip"
  | "image"
  | "timeline"
  | "corner"
  | "filter"
  | "textShadow"
  | "span"
  | "factors"
  | "percentage"
  | "resolution"
  | "url"
  | "ident"
  | "dashed"
  | "ratio"
  | "transform"
  | "symbols"
  | "ray"
  | "feature"
  | "range"
  | "areas"
  | "turned"
  | "content"
  | "quotes"
  | "slant"
  | "cursor"
  | "reversed"
  | "list"
  | "seq";

/**
 * A token group a value reads: `~token:palette`. A value holds one for each group made by
 * `Token.vars` it reads, since an element around the one that draws the value can set such a
 * group's tokens, and a recipe holds the keys its contract refuses a caller to the groups the
 * contract lists. It is no fact of a part: `Look.Facts` leaves it out.
 *
 * @since 0.1.0
 * @category models
 */
export type TokenRead<G extends string = string> = `~token:${G}`;

/**
 * A composed CSS value of one kind. Opaque: `Css`, `Token` and a part's facts make them.
 *
 * `R` is what the value reads: the facts of a part (a custom property effect/ui/kit writes
 * inline), and the token groups an element around can set. It passes through every constructor
 * into the look that sets the value. Left out, it is a value that reads no fact of a part and
 * any token: what a helper of a style module takes.
 */
export interface Value<out K extends Kind, out R extends string = TokenRead> {
  readonly [KindId]: K;
  readonly "~Reads": R;
}

/** What a written value reads. Text reads nothing. */
export type ReadsOf<V> = V extends Value<Kind, infer R> ? R : never;

/** Keyframes, and the properties they animate. `Look.keyframes` makes them. */
export interface Frames<out P extends string> {
  readonly "~Animates": P;
}

type Dim<Unit extends string> = `${number}${Unit}`;

type LengthUnit =
  | "px"
  | "rem"
  | "em"
  | "ch"
  | "lh"
  | "rlh"
  | "vw"
  | "vh"
  | "dvw"
  | "dvh"
  | "svh"
  | "lvh"
  | "cqi"
  | "cqb"
  | "%"
  | ("vmin" | "vmax" | "vi" | "vb" | "svw" | "lvw" | "dvi" | "dvb" | "svi" | "svb" | "lvi" | "lvb")
  | ("cqw" | "cqh" | "cqmin" | "cqmax" | "ex" | "cap" | "ic" | "rex" | "rcap" | "rch" | "ric")
  | ("cm" | "mm" | "q" | "in" | "pt" | "pc");

/** What is written for a value of each kind: its text forms, or a composed value. */
export interface In {
  readonly color: Value<"color", string> | `#${string}` | "transparent" | "currentColor";
  readonly length: Value<"length", string> | Dim<LengthUnit> | 0;
  readonly number: Value<"number", string> | number;
  readonly time: Value<"time", string> | Dim<"ms" | "s">;
  readonly angle: Value<"angle", string> | Dim<"deg" | "turn" | "rad" | "grad">;
  readonly easing:
    | Value<"easing", string>
    | "linear"
    | "ease"
    | "ease-in"
    | "ease-out"
    | "ease-in-out"
    | "step-start"
    | "step-end";
  readonly shadow: Value<"shadow", string> | "none";
  readonly properties: Value<"properties", string> | "none" | "all";
  readonly fontFamily: Value<"fontFamily", string>;
  readonly position:
    | Value<"position", string>
    | "center"
    | "top"
    | "bottom"
    | "left"
    | "right"
    | `${"top" | "bottom"} ${"left" | "right"}`;
  readonly string: Value<"string", string>;
  readonly tracks: Value<"tracks", string>;
  readonly times: Value<"times", string>;
  readonly pair: Value<"pair", string>;
  readonly clip: Value<"clip", string>;
  readonly image: Value<"image", string>;
  readonly timeline: Value<"timeline", string>;
  readonly corner: Value<"corner", string>;
  readonly filter: Value<"filter", string>;
  readonly textShadow: Value<"textShadow", string>;
  readonly span: Value<"span", string>;
  readonly factors: Value<"factors", string>;
  readonly percentage: Value<"percentage", string> | Dim<"%">;
  readonly resolution: Value<"resolution", string> | Dim<"dppx" | "dpi" | "dpcm" | "x">;
  readonly url: Value<"url", string>;
  readonly ident: Value<"ident", string>;
  readonly dashed: Value<"dashed", string>;
  readonly ratio: Value<"ratio", string>;
  readonly transform: Value<"transform", string>;
  readonly symbols: Value<"symbols", string>;
  readonly ray: Value<"ray", string>;
  readonly feature: Value<"feature", string>;
  readonly range: Value<"range", string>;
  readonly areas: Value<"areas", string>;
  readonly turned: Value<"turned", string>;
  readonly content: Value<"content", string>;
  readonly quotes: Value<"quotes", string>;
  readonly slant: Value<"slant", string>;
  readonly cursor: Value<"cursor", string>;
  readonly reversed: Value<"reversed", string>;
  readonly list: Value<"list", string>;
  readonly seq: Value<"seq", string>;
}

/**
 * Several values of one key, made by `Css.list`. `I` is what each is: a key that takes a list
 * takes one whose values are its own.
 *
 * @since 0.1.0
 * @category models
 */
export interface List<out I, out R extends string = TokenRead> extends Value<"list", R> {
  readonly "~Items": I;
}

/**
 * Values one after another, made by `Css.seq`. `P` is the values in their order: a key that
 * takes a sequence takes one whose values are its own, each in its place.
 *
 * @since 0.1.0
 * @category models
 */
export interface Seq<
  out P extends ReadonlyArray<unknown>,
  out R extends string = TokenRead,
> extends Value<"seq", R> {
  readonly "~Parts": P;
}

/** The kind of something written: a composed value's own, or the one its text form belongs to. */
export type KindOf<V> =
  V extends Value<infer K, string>
    ? K
    : V extends number
      ? "number"
      : V extends `#${string}` | "transparent" | "currentColor"
        ? "color"
        : V extends Dim<"ms" | "s">
          ? "time"
          : V extends Dim<"deg" | "turn" | "rad" | "grad">
            ? "angle"
            : V extends Dim<LengthUnit>
              ? "length"
              : never;

type Measure = "length" | "number" | "time" | "angle";

const measures: ReadonlyArray<Kind> = ["length", "number", "time", "angle"];

// The one place a composed value takes its type: the data is `Composed`, and the type is a
// phantom over it that says its kind and what it reads.
const value = <K extends Kind, R extends string = never>(
  kind: Kind,
  tree: Tree,
  from: ReadonlyArray<Pick<Read, "reads">> = [],
  math = false,
  items?: ReadonlyArray<Written>,
): Value<K, R> => {
  const made = compose(kind, tree, {
    math,
    reads: from.flatMap((part) => part.reads),
    items,
  });

  // SAFETY: Value is opaque. No member of its type is read at runtime: `read` takes it back by
  // the brand `compose` set.
  return made as typeof made & Value<K, R>;
};

const taking = (where: string, kinds: ReadonlyArray<Kind>, input: Written, range?: Range): Read =>
  read(where, range === undefined ? { kinds, words: [] } : { kinds, words: [], range }, input);

/**
 * A color for a light scheme and one for a dark scheme: `light-dark(a, b)`. It follows
 * `color-scheme`, so a region with `colorScheme: "dark"` draws the second.
 *
 * @since 0.1.0
 * @category constructors
 */
export const lightDark = <A extends In["color"], B extends In["color"]>(
  light: A,
  dark: B,
): Value<"color", ReadsOf<A | B>> => {
  const a = taking("Css.lightDark", ["color"], light);
  const b = taking("Css.lightDark", ["color"], dark);

  return value("color", ["light-dark(", ...a.tree, ",", ...b.tree, ")"], [a, b]);
};

const spaces = ["oklab", "srgb"] as const;

/**
 * `share` percent of `a` in `b`, mixed in OKLab, or in sRGB where a share of a color is its
 * channels scaled: a shadow thinned toward `transparent`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const mix = <A extends In["color"], B extends In["color"], const N extends number>(
  a: A,
  share: N & Share<N>,
  b: B,
  space: (typeof spaces)[number] = "oklab",
): Value<"color", ReadsOf<A | B>> => {
  const first = taking("Css.mix", ["color"], a);
  const second = taking("Css.mix", ["color"], b);

  if (!(share >= 0 && share <= 100)) {
    throw new InvalidValue({
      where: "Css.mix",
      value: shown(share),
      takes: "The share is a number from 0 to 100.",
    });
  }

  if (!spaces.includes(space)) {
    throw new InvalidValue({
      where: "Css.mix",
      value: shown(space),
      takes: `It mixes in one of ${spaces.join(", ")}.`,
    });
  }

  return value(
    "color",
    [
      `color-mix(in ${space},`,
      ...first.tree,
      ` ${finite("Css.mix", share)}%,`,
      ...second.tree,
      ")",
    ],
    [first, second],
  );
};

const systemColors = [
  "Canvas",
  "CanvasText",
  "Highlight",
  "HighlightText",
  "ButtonBorder",
  "ButtonFace",
  "ButtonText",
  "Field",
  "FieldText",
  "GrayText",
  "LinkText",
] as const;

/**
 * A system color, for a default under `Cond.forcedColors`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const system = (name: (typeof systemColors)[number]): Value<"color", never> => {
  if (!systemColors.includes(name)) {
    throw new InvalidValue({
      where: "Css.system",
      value: shown(name),
      takes: `It takes one of ${systemColors.join(", ")}.`,
    });
  }

  return value("color", [name]);
};

// A number as CSS text, held to a range: a channel outside it is a color the browser drops.
const inRange = (where: string, value: number, range: Range): string => {
  taking(where, ["number"], value, range);

  return finite(where, value);
};

/**
 * A color by its channels, each from 0 to 255, and its alpha from 0 to 1.
 *
 * @since 0.1.0
 * @category constructors
 */
export const rgb = <A extends In["number"] = 1>(
  r: number,
  g: number,
  b: number,
  alpha?: A,
): Value<"color", ReadsOf<A>> => {
  const channels = [r, g, b]
    .map((channel) => inRange("Css.rgb", channel, { min: 0, max: 255 }))
    .join(" ");

  if (alpha === undefined) return value("color", [`rgb(${channels})`]);

  const a = taking("Css.rgb", ["number"], alpha, { min: 0, max: 1 });

  return value("color", [`rgb(${channels}/`, ...a.tree, ")"], [a]);
};

/**
 * A color by its lightness (0 to 1), chroma (0 or more) and hue in degrees, and its alpha from 0
 * to 1: `oklch(l c h / alpha)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const oklch = <A extends In["number"] = 1>(
  lightness: number,
  chroma: number,
  hue: number,
  alpha?: A,
): Value<"color", ReadsOf<A>> => {
  const channels = [
    inRange("Css.oklch", lightness, { min: 0, max: 1 }),
    inRange("Css.oklch", chroma, { min: 0 }),
    finite("Css.oklch", hue),
  ].join(" ");

  if (alpha === undefined) return value("color", [`oklch(${channels})`]);

  const a = taking("Css.oklch", ["number"], alpha, { min: 0, max: 1 });

  return value("color", [`oklch(${channels}/`, ...a.tree, ")"], [a]);
};

/**
 * `calc(a * by)`: the kind is `a`'s.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const times = <const A extends In[Measure], const B extends In["number"]>(
  a: A,
  by: B,
): Value<KindOf<A> & Measure, ReadsOf<A | B>> => {
  const first = taking("Css.times", measures, a);
  const second = taking("Css.times", ["number"], by);

  return value(
    first.kind ?? "number",
    [...operandOf(first), "*", ...operandOf(second)],
    [first, second],
    true,
  );
};

/**
 * `calc(a / by)`: the kind is `a`'s. A share that is no whole decimal is written with it:
 * `Css.over(Css.times(radius, 4), 3)` is four thirds exactly, where `Css.times(radius, 4 / 3)`
 * is the decimal JavaScript makes of it.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const over = <const A extends In[Measure], const B extends In["number"]>(
  a: A,
  by: B,
): Value<KindOf<A> & Measure, ReadsOf<A | B>> => {
  const first = taking("Css.over", measures, a);
  const second = taking("Css.over", ["number"], by);

  if (by === 0) {
    throw new InvalidValue({
      where: "Css.over",
      value: shown(by),
      takes: "It divides by a number that is not 0.",
    });
  }

  return value(
    first.kind ?? "number",
    [...operandOf(first), "/", ...operandOf(second)],
    [first, second],
    true,
  );
};

// What is said of an operand that is none. The operands are inferred as they are written and
// held to their kind by a sentence: a bound on the type parameter answers a text that is none
// with the union of every form a length has, and the parameter is then inferred as that bound,
// whose values read any fact of a part, so the look around was refused a second time for facts
// it does not read.
type Shown<V> = V extends string ? `"${V}"` : V extends number ? `${V}` : "this value";

// A sentence and no alias of `Wrong`: the compiler prints an alias of an object type by its
// name, and the error would not hold the sentence.
type Unfit<Where extends string, V, Takes extends string> = V extends `calc(${string}`
  ? `${Where} does not take ${Shown<V>}: a calculation is not written as text. Css.plus, Css.minus, Css.times and Css.over make one`
  : `${Where} does not take ${Shown<V>}: it takes ${Takes}`;

// The first operand: a value of one of the four kinds a calculation has.
type Operand<Where extends string, A> = [A] extends [In[Measure]]
  ? unknown
  : Wrong<Unfit<Where, A, "a length, a number, a time or an angle, each written with its unit">>;

// Another operand: of the kind of the first. Of a first that is none, nothing more is said.
type Fellow<Where extends string, A, B> = [A] extends [In[Measure]]
  ? [B] extends [In[KindOf<A> & Measure]]
    ? unknown
    : Wrong<Unfit<Where, B, `values of one kind, and its first is of the kind ${KindOf<A>}`>>
  : unknown;

const sum =
  <const Where extends string>(where: Where, sign: string) =>
  <const A, const B>(
    a: A & Operand<Where, A>,
    b: B & Fellow<Where, A, B>,
  ): Value<KindOf<A> & Measure, ReadsOf<A | B>> => {
    // SAFETY: each parameter's type is the value, or the sentence for one that is none; both
    // are read again here.
    const first = taking(where, measures, a as Written);
    // A sum is of one kind: a length and a time have none.
    // SAFETY: as the first.
    const second = taking(where, first.kind === undefined ? measures : [first.kind], b as Written);

    return value(
      first.kind ?? "number",
      [...operandOf(first), ` ${sign} `, ...operandOf(second)],
      [first, second],
      true,
    );
  };

/**
 * `calc(a + b)`: both of one kind, the first's.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const plus = sum("Css.plus", "+");

/**
 * `calc(a - b)`: both of one kind, the first's.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const minus = sum("Css.minus", "-");

const least =
  <const Where extends string>(where: Where, name: string) =>
  <const A, const Bs extends ReadonlyArray<unknown> = readonly []>(
    a: A & Operand<Where, A>,
    ...rest: Bs & { readonly [I in keyof Bs]: Fellow<Where, A, Bs[I]> }
  ): Value<KindOf<A> & Measure, ReadsOf<A | Bs[number]>> => {
    // SAFETY: as in `sum`.
    const first = taking(where, measures, a as Written);

    // SAFETY: as the first.
    const others = (rest as ReadonlyArray<Written>).map((other) =>
      taking(where, first.kind === undefined ? measures : [first.kind], other),
    );

    const all = [first, ...others];

    // An argument of `min()` is a calculation already, so one inside it needs no brackets.
    return value(
      first.kind ?? "number",
      [
        `${name}(`,
        ...all.flatMap((part, index) => [...(index === 0 ? [] : [","]), ...part.tree]),
        ")",
      ],
      all,
    );
  };

/**
 * The smallest of some values of one kind: `min(a, b)`.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const min = least("Css.min", "min");

/**
 * The largest of some values of one kind: `max(a, b)`.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const max = least("Css.max", "max");

// A record of a constructor, held to the fields it reads. The types refuse another field of a
// record written in place; one left unread here would be drawn without what its author wrote.
const fieldsOf = (
  where: string,
  given: ReadonlyArray<string>,
  fields: ReadonlyArray<string>,
  takes: string,
): void => {
  const stray = given.find((name) => !fields.includes(name));

  if (stray !== undefined) throw new InvalidValue({ where, value: shown(stray), takes });
};

// What a shadow of a text and one that follows a shape have: no spread, and none is inset.
const textShadowFields: ReadonlyArray<string> = ["x", "y", "blur", "color"];

/** One layer of a shadow. A length left out is 0. */
export interface ShadowLayer<
  out L extends In["length"] = In["length"],
  out C extends In["color"] = In["color"],
> {
  readonly inset?: boolean;
  readonly x?: L;
  readonly y?: L;
  readonly blur?: L;
  readonly spread?: L;
  readonly color: C;
}

/**
 * One shadow. Join several with `Css.shadows`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const shadow = <
  // Each length is inferred alone: one parameter for the four was inferred from the first, and
  // `{ x: 0, y: "4px" }` then refused the second.
  X extends In["length"] = never,
  Y extends In["length"] = never,
  B extends In["length"] = never,
  S extends In["length"] = never,
  C extends In["color"] = never,
>(layer: {
  readonly inset?: boolean;
  readonly x?: X;
  readonly y?: Y;
  readonly blur?: B;
  readonly spread?: S;
  readonly color: C;
}): Value<"shadow", ReadsOf<X | Y | B | S | C>> => {
  fieldsOf(
    "Css.shadow",
    Object.keys(layer),
    ["inset", "x", "y", "blur", "spread", "color"],
    "A shadow has inset, x, y, blur, spread and color.",
  );

  // A blur below 0 is a shadow the browser drops.
  const lengths = [layer.x, layer.y, layer.blur, layer.spread].map((length, index) =>
    taking("Css.shadow", ["length"], length ?? 0, index === 2 ? { min: 0 } : undefined),
  );

  const color = taking("Css.shadow", ["color"], layer.color);

  return value(
    "shadow",
    [
      layer.inset === true ? "inset " : "",
      ...lengths.flatMap((length) => [...wholeOf(length), " "]),
      ...color.tree,
    ],
    [...lengths, color],
  );
};

/**
 * Several shadows on one element, the first on top.
 *
 * @since 0.1.0
 * @category constructors
 */
export const shadows = <A extends In["shadow"], B extends In["shadow"] = never>(
  first: A,
  ...rest: ReadonlyArray<B>
): Value<"shadow", ReadsOf<A | B>> => {
  const all = [first, ...rest].map((layer) => taking("Css.shadows", ["shadow"], layer));

  return value(
    "shadow",
    all.flatMap((layer, index) => [...(index === 0 ? [] : [","]), ...layer.tree]),
    all,
  );
};

const physical = ["width", "height", "top", "right", "bottom", "left"] as const;

/**
 * A side or a size of the box by its physical name. No look sets one, and a transition may name
 * one: effect/ui/kit writes `left`, `top`, `width` and `height` in an element's inline style.
 */
export type Physical = (typeof physical)[number];

// Named by a transition and set by no look: what keeps a closing popover in the top layer while
// it leaves.
const transitional = ["overlay"] as const;

/** A property a transition names and no look sets. */
export type Transitional = (typeof transitional)[number];

type Unkeyed<N> =
  `"${N & string}" is no key of a look: a property is named as a look names it, in camelCase (backgroundColor, inlineSize)`;

/**
 * The properties a transition names: keys of a look, not text, the physical names a part
 * writes inline, and `overlay`, which a popover that leaves with a transition names beside
 * `display`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const props = <const Ks extends readonly [string, ...ReadonlyArray<string>]>(
  // Each name held to a key by itself: of a list of keys, one that is none was reported as "not
  // assignable" to a union of every key a look has.
  ...given: {
    readonly [I in keyof Ks]: Ks[I] extends Key | Physical | Transitional
      ? Ks[I]
      : Wrong<Unkeyed<Ks[I]>>;
  }
): Value<"properties", never> => {
  // SAFETY: the parameter's type is the names, or the sentence for one that is no key; each is
  // read again below.
  const names = given as ReadonlyArray<string>;

  for (const name of names) {
    if (
      longhand(name) === undefined &&
      group(name) === undefined &&
      ![...physical, ...transitional].some((own) => own === name)
    ) {
      throw new InvalidValue({
        where: "Css.props",
        value: shown(name),
        takes: `It takes the keys a look sets, and ${[...physical, ...transitional].join(", ")}.`,
      });
    }
  }

  return value("properties", [names.map(kebab).join(",")]);
};

/**
 * An easing curve: `cubic-bezier(a, b, c, d)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const cubicBezier = <const A extends number, const C extends number>(
  a: A & Unit<A>,
  b: number,
  c: C & Unit<C>,
  d: number,
): Value<"easing", never> => {
  // CSS takes a curve whose two x coordinates are within 0 and 1, and drops the declaration of
  // any other.
  for (const x of [a, c]) {
    if (!(x >= 0 && x <= 1)) {
      throw new InvalidValue({
        where: "Css.cubicBezier",
        value: shown(x),
        takes: "The first and the third number are x coordinates, from 0 to 1.",
      });
    }
  }

  return value("easing", [
    `cubic-bezier(${[a, b, c, d].map((n) => finite("Css.cubicBezier", n)).join(",")})`,
  ]);
};

type Digit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";

// A number written where it is given is held to its range in the types; one that is computed
// has the type `number`, and the constructor holds it when the style module runs.
type Unit<N extends number> = number extends N
  ? unknown
  : `${N}` extends "0" | "1" | `0.${string}` | `${string}e-${string}`
    ? unknown
    : Wrong<"an x coordinate of a curve is a number from 0 to 1">;

type Share<N extends number> = number extends N
  ? unknown
  : `${N}` extends `-${string}` | `${string}e+${string}`
    ? Wrong<"the share is a number from 0 to 100">
    : (`${N}` extends `${infer Whole}.${string}` ? Whole : `${N}`) extends
          | Digit
          | `${Digit}${Digit}`
          | "100"
          | `${string}e-${string}`
      ? unknown
      : Wrong<"the share is a number from 0 to 100">;

const generic = new Set([
  "system-ui",
  // Keywords of one vendor each, which name the system's font where `system-ui` is not read.
  "-apple-system",
  "BlinkMacSystemFont",
  "ui-sans-serif",
  "ui-serif",
  "ui-monospace",
  "ui-rounded",
  "sans-serif",
  "serif",
  "monospace",
]);

/**
 * A font stack. A generic family is written bare and any other name quoted and escaped.
 *
 * @since 0.1.0
 * @category constructors
 */
export const fontStack = (first: string, ...rest: ReadonlyArray<string>): Value<"fontFamily"> =>
  value("fontFamily", [
    [first, ...rest]
      .map((name) => {
        if (!Predicate.isString(name) || name === "") {
          throw new InvalidValue({
            where: "Css.fontStack",
            value: shown(name),
            takes: "It takes the names of font families.",
          });
        }

        return generic.has(name) ? name : quoted(name);
      })
      .join(","),
  ]);

/**
 * A CSS string, for `content`. Quoted and escaped.
 *
 * @since 0.1.0
 * @category constructors
 */
export const str = (text: string): Value<"string", never> => {
  if (!Predicate.isString(text)) {
    throw new InvalidValue({ where: "Css.str", value: shown(text), takes: "It takes text." });
  }

  return value("string", [quoted(text)]);
};

/** One track of a grid: a length, a share of what is left, a keyword, or `Css.minmax`. */
export type Track =
  | In["length"]
  | In["tracks"]
  | `${number}fr`
  | "auto"
  | "min-content"
  | "max-content";

const trackWords = ["auto", "min-content", "max-content"];

/**
 * The tracks of a grid, for `gridTemplateColumns` and `gridTemplateRows`. `repeat` is how many
 * times the tracks repeat: a count, or as many as fit.
 *
 * @since 0.1.0
 * @category constructors
 */
export const tracks = <const L extends readonly [Track, ...ReadonlyArray<Track>]>(
  list: L,
  repeat?: number | "auto-fill" | "auto-fit",
): Value<"tracks", ReadsOf<L[number]>> => {
  const all = list.map((track) =>
    read("Css.tracks", { kinds: ["length", "tracks"], words: trackWords }, track),
  );

  const text = all.flatMap((track, index) => [...(index === 0 ? [] : [" "]), ...wholeOf(track)]);

  if (repeat === undefined) return value("tracks", text, all);

  if (
    repeat !== "auto-fill" &&
    repeat !== "auto-fit" &&
    !(Number.isInteger(repeat) && repeat > 0)
  ) {
    throw new InvalidValue({
      where: "Css.tracks",
      value: shown(repeat),
      takes: 'It repeats a whole number of times, or "auto-fill" or "auto-fit".',
    });
  }

  return value("tracks", [`repeat(${repeat},`, ...text, ")"], all);
};

/**
 * A track between two sizes: `minmax(min, max)`. `Css.minmax(0, "1fr")` is a share of what is
 * left that may shrink below its content.
 *
 * @since 0.1.0
 * @category constructors
 */
export const minmax = <
  A extends Exclude<Track, In["tracks"]>,
  B extends Exclude<Track, In["tracks"]>,
>(
  least: A,
  most: B,
): Value<"tracks", ReadsOf<A | B>> => {
  const bound = (track: A | B) => {
    // A share is text of the kind `tracks`; a composed one is a whole track, which no bound is.
    if (isComposed(track) && kindOf(track) === "tracks") {
      throw new InvalidValue({
        where: "Css.minmax",
        value: "a track",
        takes: "A bound is a length, a share of what is left, or a keyword.",
      });
    }

    return read("Css.minmax", { kinds: ["length", "tracks"], words: trackWords }, track);
  };

  const a = bound(least);
  const b = bound(most);

  return value("tracks", ["minmax(", ...wholeOf(a), ",", ...wholeOf(b), ")"], [a, b]);
};

/**
 * `a` rounded to the nearest multiple of `step`: `round(a, step)`. Both of one kind, the first's.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const round = <const A extends In[Measure], const B extends In[KindOf<A> & Measure]>(
  a: A,
  step: B,
): Value<KindOf<A> & Measure, ReadsOf<A | B>> => {
  const first = taking("Css.round", measures, a);
  const second = taking("Css.round", first.kind === undefined ? measures : [first.kind], step);

  return value(
    first.kind ?? "number",
    ["round(", ...first.tree, ",", ...second.tree, ")"],
    [first, second],
  );
};

/**
 * One duration for each property a transition names, in their order.
 *
 * ```ts
 * Look.make({
 *   transitionProperty: Css.props("color", "scale"),
 *   transitionDuration: Css.durations("0s", "100ms"),
 * })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const durations = <const T extends readonly [In["time"], ...ReadonlyArray<In["time"]>]>(
  ...each: T
): Value<"times", ReadsOf<T[number]>> => {
  const all = each.map((time) => taking("Css.durations", ["time"], time));

  return value(
    "times",
    all.flatMap((time, index) => [...(index === 0 ? [] : [","]), ...wholeOf(time)]),
    all,
  );
};

/**
 * Two lengths, across and then down: a place for `transformOrigin` and `maskPosition`, a shift
 * for `translate`, a size for `maskSize`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const xy = <X extends In["length"], Y extends In["length"]>(
  x: X,
  y: Y,
): Value<"pair", ReadsOf<X | Y>> => {
  const across = taking("Css.xy", ["length"], x);
  const down = taking("Css.xy", ["length"], y);

  return value("pair", [...wholeOf(across), " ", ...wholeOf(down)], [across, down]);
};

/**
 * Two factors for `scale`, across and then down: `Css.factors(-1, 1)` mirrors an element, as an
 * arrow drawn for a left-to-right page is turned over on a right-to-left one.
 *
 * @since 0.1.0
 * @category constructors
 */
export const factors = <X extends In["number"], Y extends In["number"]>(
  x: X,
  y: Y,
): Value<"factors", ReadsOf<X | Y>> => {
  const across = taking("Css.factors", ["number"], x);
  const down = taking("Css.factors", ["number"], y);

  return value("factors", [...wholeOf(across), " ", ...wholeOf(down)], [across, down]);
};

/**
 * A rectangle cut in from the edges of the box, for `clipPath`: `inset(top right bottom left)`.
 * The sides are physical, as CSS has them. `right` left out is `top`, `bottom` left out is `top`
 * and `left` left out is `right`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const inset = <
  const S extends readonly [
    In["length"],
    (In["length"] | undefined)?,
    (In["length"] | undefined)?,
    (In["length"] | undefined)?,
  ],
>(
  ...edges: S
): Value<"clip", ReadsOf<S[number]>> => {
  const [top, right, bottom, left] = edges;
  const written = [top, right, bottom, left];
  const count = written.reduce((last, side, index) => (side === undefined ? last : index + 1), 1);

  const sides = written.slice(0, count).map((side) => taking("Css.inset", ["length"], side ?? top));

  return value(
    "clip",
    [
      "inset(",
      ...sides.flatMap((side, index) => [...(index === 0 ? [] : [" "]), ...wholeOf(side)]),
      ")",
    ],
    sides,
  );
};

/** A stop of a gradient: a color, or a color and where along the line it is. */
export type Stop = In["color"] | readonly [In["color"], In["length"]];

type StopReads<S> = S extends readonly [infer C, infer L] ? ReadsOf<C | L> : ReadsOf<S>;

const sides = ["top", "right", "bottom", "left"] as const;

const isSide = (to: (typeof sides)[number] | In["angle"]): to is (typeof sides)[number] =>
  sides.some((side) => side === to);

const isPlaced = (stop: Stop): stop is readonly [In["color"], In["length"]] => Array.isArray(stop);

const stopsOf = (where: string, along: ReadonlyArray<Stop>) =>
  along.map((stop) => {
    const color = taking(where, ["color"], isPlaced(stop) ? stop[0] : stop);
    const place = isPlaced(stop) ? taking(where, ["length"], stop[1]) : undefined;

    return {
      tree: [...color.tree, ...(place === undefined ? [] : [" ", ...wholeOf(place)])],
      reads: [...color.reads, ...(place?.reads ?? [])],
    };
  });

/**
 * A gradient along a line, for `backgroundImage` and `maskImage`: `linear-gradient(to right, ...)`. `to` is a side of
 * the box, physical as CSS has it, or an angle.
 *
 * @since 0.1.0
 * @category constructors
 */
export const linearGradient = <
  const To extends (typeof sides)[number] | In["angle"],
  const S extends readonly [Stop, Stop, ...ReadonlyArray<Stop>],
>(
  to: To,
  ...along: S
): Value<"image", ReadsOf<To> | StopReads<S[number]>> => {
  const toward = isSide(to)
    ? { tree: [`to ${to}`], reads: [] }
    : taking("Css.linearGradient", ["angle"], to);

  const stops = stopsOf("Css.linearGradient", along);

  return value(
    "image",
    ["linear-gradient(", ...toward.tree, ...stops.flatMap((stop) => [",", ...stop.tree]), ")"],
    [toward, ...stops],
  );
};

/**
 * A gradient out of a point in circles, for `backgroundImage` and `maskImage`:
 * `radial-gradient(circle at x y, ...)`. The point is measured from the left and the top of the
 * box, physical as CSS has it, and a stop's place from the point.
 *
 * @since 0.1.0
 * @category constructors
 */
export const radialGradient = <
  X extends In["length"],
  Y extends In["length"],
  const S extends readonly [Stop, Stop, ...ReadonlyArray<Stop>],
>(
  at: readonly [x: X, y: Y],
  ...along: S
): Value<"image", ReadsOf<X | Y> | StopReads<S[number]>> => {
  const x = taking("Css.radialGradient", ["length"], at[0]);
  const y = taking("Css.radialGradient", ["length"], at[1]);
  const stops = stopsOf("Css.radialGradient", along);

  return value(
    "image",
    [
      "radial-gradient(circle at ",
      ...wholeOf(x),
      " ",
      ...wholeOf(y),
      ...stops.flatMap((stop) => [",", ...stop.tree]),
      ")",
    ],
    [x, y, ...stops],
  );
};

const insets = [
  "safe-area-inset-top",
  "safe-area-inset-right",
  "safe-area-inset-bottom",
  "safe-area-inset-left",
] as const;

/**
 * A length the browser's surroundings give: `env(safe-area-inset-bottom, 0px)`, what a screen's
 * rounded corner or a home indicator covers. `otherwise` is what a browser that knows no such
 * name reads.
 *
 * @since 0.1.0
 * @category constructors
 */
export const env = <const L extends In["length"] = "0px">(
  name: (typeof insets)[number],
  otherwise?: L,
): Value<"length", ReadsOf<L>> => {
  if (!insets.includes(name)) {
    throw new InvalidValue({
      where: "Css.env",
      value: shown(name),
      takes: `It takes one of ${insets.join(", ")}.`,
    });
  }

  const fallback = taking("Css.env", ["length"], otherwise ?? "0px");

  return value("length", [`env(${name},`, ...wholeOf(fallback), ")"], [fallback]);
};

const scrollers = ["nearest", "root", "self"] as const;

const axes = ["block", "inline", "x", "y"] as const;

/**
 * A timeline that follows a scroller, for `animationTimeline`: `scroll(scroller axis)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const scroll = (
  scroller: (typeof scrollers)[number] = "nearest",
  axis: (typeof axes)[number] = "block",
): Value<"timeline", never> => {
  if (!scrollers.includes(scroller) || !axes.includes(axis)) {
    throw new InvalidValue({
      where: "Css.scroll",
      value: shown(scrollers.includes(scroller) ? axis : scroller),
      takes: `It takes one of ${scrollers.join(", ")}, then one of ${axes.join(", ")}.`,
    });
  }

  // The defaults are what `scroll()` means, and what `@supports` is asked.
  const named = [scroller === "nearest" ? "" : scroller, axis === "block" ? "" : axis];

  return value("timeline", [`scroll(${named.filter((name) => name !== "").join(" ")})`]);
};

/**
 * The curve of a corner, for `cornerShape`: 1 is a circle's, 2 a squircle's.
 *
 * @since 0.1.0
 * @category constructors
 */
export const superellipse = (curve: number): Value<"corner", never> => {
  if (!(curve >= 0)) {
    throw new InvalidValue({
      where: "Css.superellipse",
      value: shown(curve),
      takes: "It takes a number, 0 or more.",
    });
  }

  return value("corner", [`superellipse(${finite("Css.superellipse", curve)})`]);
};

// The functions of a filter that take a number: 1 is the image as it is for the first three,
// and 0 for the last three, which take a share up to 1.
const amounts = ["brightness", "contrast", "saturate", "grayscale", "invert", "sepia"] as const;

/**
 * The functions of a filter, each with what it takes. They are applied in the order written.
 *
 * @since 0.1.0
 * @category models
 */
export interface FilterSteps<
  L extends In["length"] = In["length"],
  N extends In["number"] = In["number"],
  A extends In["angle"] = In["angle"],
  C extends In["color"] = In["color"],
> {
  readonly blur?: L;
  readonly brightness?: N;
  readonly contrast?: N;
  readonly saturate?: N;
  readonly grayscale?: N;
  readonly invert?: N;
  readonly sepia?: N;
  readonly hueRotate?: A;
  /** A shadow that follows the element's shape: `drop-shadow(x y blur color)`. */
  readonly dropShadow?: {
    readonly x?: L;
    readonly y?: L;
    readonly blur?: L;
    readonly color: C;
  };
}

/**
 * A filter, for `filter` and `backdropFilter`: its functions in the order they are written.
 *
 * ```ts
 * Css.filter({ blur: "8px", saturate: 1.8 })   // blur(8px) saturate(1.8)
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const filter = <
  L extends In["length"] = never,
  N extends In["number"] = never,
  A extends In["angle"] = never,
  C extends In["color"] = never,
>(
  steps: FilterSteps<L, N, A, C>,
): Value<"filter", ReadsOf<L | N | A | C>> => {
  const read_: Array<Read> = [];

  const taken = (kind: Kind, input: Written, range?: Range): Tree => {
    const one = taking("Css.filter", [kind], input, range);

    read_.push(one);

    // A color is one value already; a sum is written in its own `calc`.
    return kind === "color" ? one.tree : wholeOf(one);
  };

  // The functions in the order they were written: a filter applies them in turn.
  const written = Object.keys(steps).flatMap((name): ReadonlyArray<Tree> => {
    // A negative blur or amount is a declaration the browser drops.
    if (name === "blur") {
      return steps.blur === undefined
        ? []
        : [["blur(", ...taken("length", steps.blur, { min: 0 }), ")"]];
    }

    if (name === "hueRotate") {
      return steps.hueRotate === undefined
        ? []
        : [["hue-rotate(", ...taken("angle", steps.hueRotate), ")"]];
    }

    if (name === "dropShadow") {
      const layer = steps.dropShadow;

      if (layer === undefined) return [];

      fieldsOf(
        "Css.filter",
        Object.keys(layer),
        textShadowFields,
        "A drop shadow has x, y, blur and color, and no spread or inset, which are a box's (Css.shadow).",
      );

      return [
        [
          "drop-shadow(",
          ...taken("length", layer.x ?? 0),
          " ",
          ...taken("length", layer.y ?? 0),
          " ",
          ...taken("length", layer.blur ?? 0, { min: 0 }),
          " ",
          ...taken("color", layer.color),
          ")",
        ],
      ];
    }

    const amount = amounts.find((known) => known === name);

    if (amount === undefined) {
      throw new InvalidValue({
        where: "Css.filter",
        value: shown(name),
        takes:
          "A filter has blur, brightness, contrast, saturate, grayscale, invert, sepia, hueRotate and dropShadow.",
      });
    }

    const given = steps[amount];

    return given === undefined ? [] : [[`${amount}(`, ...taken("number", given, { min: 0 }), ")"]];
  });

  if (written.length === 0) {
    throw new InvalidValue({
      where: "Css.filter",
      value: "a filter with no function",
      takes: 'A filter has a function: for none, the key takes "none".',
    });
  }

  return value(
    "filter",
    written.flatMap((step, index) => [...(index === 0 ? [] : [" "]), ...step]),
    read_,
  );
};

/**
 * One shadow of a text. A length left out is 0.
 *
 * @since 0.1.0
 * @category models
 */
export interface TextShadowLayer {
  readonly x?: In["length"];
  readonly y?: In["length"];
  readonly blur?: In["length"];
  readonly color: In["color"];
}

// Each layer held to the four fields a text's shadow has. The layers are inferred one by one,
// so a hex layer stands beside one made by `Css.rgb` or read from a token; a field inferred so
// is not held to the layer's by the compiler's own check of a record written in place.
type TextShadowLayers<Ls> = {
  readonly [I in keyof Ls]: {
    readonly [K in keyof Ls[I]]: K extends keyof TextShadowLayer
      ? Ls[I][K]
      : Wrong<`"${K & string}" is no part of a text's shadow: it has x, y, blur and color, and no spread or inset, which are a box's (Css.shadow)`>;
  };
};

/**
 * The shadows of an element's text, for `textShadow`, the first on top. A text's shadow has no
 * spread and none is inset: `Css.shadow` is the box's.
 *
 * ```ts
 * Css.textShadow({ y: "1px", color: "#000000" }, { blur: "4px", color: Css.rgb(0, 0, 0, 0.5) })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const textShadow = <
  const Ls extends readonly [TextShadowLayer, ...ReadonlyArray<TextShadowLayer>],
>(
  ...given: Ls & TextShadowLayers<Ls>
): Value<"textShadow", ReadsOf<Ls[number][keyof TextShadowLayer]>> => {
  // SAFETY: the parameter's type is the layers, or the sentence for a field that is none; each
  // field is read again below.
  const all = given as ReadonlyArray<TextShadowLayer>;
  const read_: Array<Read> = [];

  if (all.length === 0) {
    throw new InvalidValue({
      where: "Css.textShadow",
      value: "a text shadow with no layer",
      takes: 'A text shadow has a layer: for none, the key takes "none".',
    });
  }

  const layers = all.map((layer): Tree => {
    fieldsOf(
      "Css.textShadow",
      Object.keys(layer),
      textShadowFields,
      "A text's shadow has x, y, blur and color, and no spread or inset, which are a box's (Css.shadow).",
    );

    const lengths = [layer.x, layer.y, layer.blur].map((length, index) =>
      taking("Css.textShadow", ["length"], length ?? 0, index === 2 ? { min: 0 } : undefined),
    );

    const color = taking("Css.textShadow", ["color"], layer.color);

    read_.push(...lengths, color);

    return [...lengths.flatMap((length) => [...wholeOf(length), " "]), ...color.tree];
  });

  return value(
    "textShadow",
    layers.flatMap((layer, index) => [...(index === 0 ? [] : [","]), ...layer]),
    read_,
  );
};

/**
 * A number of tracks an item of a grid spans, for `gridColumnEnd`, `gridRowEnd` and their
 * starts: `span 2`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const span = (count: number): Value<"span", never> => {
  if (!(Number.isInteger(count) && count > 0)) {
    throw new InvalidValue({
      where: "Css.span",
      value: shown(count),
      takes: "It takes a whole number of tracks, 1 or more.",
    });
  }

  return value("span", [`span ${count}`]);
};

/** What is written in a list or a sequence: a text form, or a composed value. */
export type Item = string | number | Value<Kind, string>;

// What a value written in a list or a sequence reads. The key that takes it holds each value to
// what it takes, when the look is made.
const readsOf = (where: string, items: ReadonlyArray<Item>): ReadonlyArray<Pick<Read, "reads">> => {
  if (items.length === 0) {
    throw new InvalidValue({ where, value: "no value", takes: "It takes one value or more." });
  }

  return items.map((item) => {
    if (isComposed(item)) return { reads: item.reads };

    if (!Predicate.isString(item) && !Predicate.isNumber(item)) {
      throw new InvalidValue({
        where,
        value: shown(item),
        takes: "It takes values: text, numbers and what the constructors of Css make.",
      });
    }

    return { reads: [] };
  });
};

/**
 * Several values of one key, for a key that takes a list: the layers of a background, the
 * animations of an element, the counters it sets. The key says what joins them, a comma or a
 * space, and holds each value to what it takes.
 *
 * ```ts
 * Look.make({ animationDirection: Css.list("normal", "reverse") })   // normal,reverse
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const list = <const Is extends readonly [Item, ...ReadonlyArray<Item>]>(
  ...items: Is
): List<Is[number], ReadsOf<Is[number]>> => {
  const made = value<"list", ReadsOf<Is[number]>>(
    "list",
    [],
    readsOf("Css.list", items),
    false,
    items,
  );

  // SAFETY: List is opaque as Value is; the key that takes the list reads its values again.
  return made as typeof made & List<Is[number], ReadsOf<Is[number]>>;
};

/**
 * Values one after another, for a key whose value is several in a fixed order: a keyword beside
 * a length, a name beside a number. The key holds the sequence to the ones it takes.
 *
 * ```ts
 * Look.make({ containIntrinsicBlockSize: Css.seq("auto", "300px") })   // auto 300px
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const seq = <const Ps extends readonly [Item, Item, ...ReadonlyArray<Item>]>(
  ...parts: Ps
): Seq<Ps, ReadsOf<Ps[number]>> => {
  const made = value<"seq", ReadsOf<Ps[number]>>(
    "seq",
    [],
    readsOf("Css.seq", parts),
    false,
    parts,
  );

  // SAFETY: as `list`.
  return made as typeof made & Seq<Ps, ReadsOf<Ps[number]>>;
};

// --- Helpers of the constructors below ------------------------------------------------------------

const among = <T extends string>(where: string, given: T, known: ReadonlyArray<T>): T => {
  if (!known.includes(given)) {
    throw new InvalidValue({
      where,
      value: shown(given),
      takes: `It takes one of ${known.join(", ")}.`,
    });
  }

  return given;
};

const joined = (parts: ReadonlyArray<Tree>, sep: string): Tree =>
  parts.flatMap((part, index) => [...(index === 0 ? [] : [sep]), ...part]);

const call = (name: string, args: ReadonlyArray<Tree>, sep = ","): Tree => [
  `${name}(`,
  ...joined(args, sep),
  ")",
];

// A name CSS reads as an identifier: letters, digits, `-` and `_`, and no digit first.
const identText = /^-?[A-Z_a-z][\w-]*$/;

// The words a name must not be: each means something else where a name is read.
const reserved = [
  "inherit",
  "initial",
  "unset",
  "revert",
  "revert-layer",
  "default",
  "none",
  "auto",
];

const named = (where: string, name: string): string => {
  if (!Predicate.isString(name) || !identText.test(name) || reserved.includes(name)) {
    throw new InvalidValue({
      where,
      value: shown(name),
      takes:
        "It takes a name in letters, digits, - and _, that starts with no digit and is no keyword of CSS.",
    });
  }

  return name;
};

// --- Names ----------------------------------------------------------------------------------------

/**
 * A name an author gives: a counter, a grid line or area, a container, a view transition.
 *
 * ```ts
 * Look.make({ containerName: Css.ident("card"), counterIncrement: Css.ident("step") })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const ident = (name: string): Value<"ident", never> =>
  value("ident", [named("Css.ident", name)]);

/**
 * A name CSS writes with two dashes: an anchor, a scroll or view timeline, a font palette.
 * `Css.dashed("tip")` is `--tip`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const dashed = (name: string): Value<"dashed", never> =>
  value("dashed", [`--${named("Css.dashed", name)}`]);

/**
 * A resource by its address: an image, a font, a cursor, an SVG filter or mask. The address is
 * quoted and escaped; it is the one text a look takes as it is written.
 *
 * ```ts
 * Look.make({ backgroundImage: Css.url("/img/paper.png") })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const url = (href: string): Value<"url", never> => {
  if (!Predicate.isString(href) || href === "") {
    throw new InvalidValue({ where: "Css.url", value: shown(href), takes: "It takes an address." });
  }

  return value("url", [`url(${quoted(href)})`]);
};

/**
 * A ratio of a width to a height, for `aspectRatio`: `Css.ratio(16, 9)` is `16/9`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const ratio = (width: number, height: number): Value<"ratio", never> =>
  value("ratio", [
    `${inRange("Css.ratio", width, { min: 0 })}/${inRange("Css.ratio", height, { min: 0 })}`,
  ]);

// --- Colors ---------------------------------------------------------------------------------------

type Hue = number | In["angle"];

const hueOf = (where: string, hue: Hue): Read => taking(where, ["number", "angle"], hue);

const colored =
  <const Where extends string>(
    where: Where,
    name: string,
    ranges: readonly [Range | "hue", Range | "hue", Range | "hue"],
    unit: readonly [string, string, string] = ["", "", ""],
  ) =>
  <A extends In["number"] = 1>(
    first: number | Hue,
    second: number,
    third: number | Hue,
    alpha?: A,
  ): Value<"color", ReadsOf<A>> => {
    const channels = [first, second, third].map((channel, index) => {
      const range = ranges[index] ?? {};

      if (range === "hue") return hueOf(where, channel).tree;

      if (!Predicate.isNumber(channel)) {
        throw new InvalidValue({
          where,
          value: shown(channel),
          takes: "This channel is a number.",
        });
      }

      return [`${inRange(where, channel, range)}${unit[index] ?? ""}`];
    });

    if (alpha === undefined) return value("color", call(name, channels, " "));

    const a = taking(where, ["number"], alpha, { min: 0, max: 1 });

    return value("color", [`${name}(`, ...joined(channels, " "), "/", ...a.tree, ")"], [a]);
  };

const percent = { min: 0, max: 100 } as const;

/**
 * A color by its hue (degrees, or an angle), saturation and lightness (each 0 to 100, percent):
 * `hsl(h s% l% / alpha)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const hsl = colored("Css.hsl", "hsl", ["hue", percent, percent], ["", "%", "%"]);

/**
 * A color by its hue, whiteness and blackness (each 0 to 100, percent): `hwb(h w% b% / alpha)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const hwb = colored("Css.hwb", "hwb", ["hue", percent, percent], ["", "%", "%"]);

/**
 * A color in CIE Lab: lightness 0 to 100, and its two axes. `lab(l a b / alpha)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const lab = colored("Css.lab", "lab", [percent, {}, {}]);

/**
 * A color in CIE LCH: lightness 0 to 100, chroma 0 or more, and hue. `lch(l c h / alpha)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const lch = colored("Css.lch", "lch", [percent, { min: 0 }, "hue"]);

/**
 * A color in OKLab: lightness 0 to 1, and its two axes. `oklab(l a b / alpha)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const oklab = colored("Css.oklab", "oklab", [{ min: 0, max: 1 }, {}, {}]);

const colorSpaces = [
  ...(["srgb", "srgb-linear", "display-p3", "a98-rgb", "prophoto-rgb", "rec2020"] as const),
  ...(["xyz", "xyz-d50", "xyz-d65"] as const),
];

/**
 * A color by its three channels in a color space: `color(display-p3 1 0.5 0 / alpha)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const inSpace = <A extends In["number"] = 1>(
  space: (typeof colorSpaces)[number],
  channels: readonly [number, number, number],
  alpha?: A,
): Value<"color", ReadsOf<A>> => {
  const text = `color(${among("Css.inSpace", space, colorSpaces)} ${channels.map((channel) => finite("Css.inSpace", channel)).join(" ")}`;

  if (alpha === undefined) return value("color", [`${text})`]);

  const a = taking("Css.inSpace", ["number"], alpha, { min: 0, max: 1 });

  return value("color", [`${text}/`, ...a.tree, ")"], [a]);
};

const relatives = {
  rgb: ["r", "g", "b"],
  hsl: ["h", "s", "l"],
  hwb: ["h", "w", "b"],
  lab: ["l", "a", "b"],
  lch: ["l", "c", "h"],
  oklab: ["l", "a", "b"],
  oklch: ["l", "c", "h"],
} as const;

/** The color functions a relative color is written in. */
export type RelativeSpace = keyof typeof relatives;

const isRelative = (space: string): space is RelativeSpace => Object.hasOwn(relatives, space);

/**
 * What a relative color changes: a function for each channel of the space, and for `alpha`.
 * Each is given the channel of the color it starts from, as a number to compute with.
 */
export type Channels<S extends RelativeSpace, R extends string = string> = {
  readonly [C in (typeof relatives)[S][number] | "alpha"]?: (
    channel: Value<"number", never>,
  ) => In["number"] & (Value<"number", R> | number);
};

/**
 * A color made from another, channel by channel: `oklch(from <color> calc(l * 0.9) c h)`. A
 * channel left out is the color's own.
 *
 * ```ts
 * Css.from(color.accent, "oklch", { l: (l) => Css.times(l, 0.9), alpha: () => 0.5 })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const from = <C extends In["color"], const S extends RelativeSpace>(
  color: C,
  space: S,
  channels: Channels<S>,
): Value<"color", ReadsOf<C>> => {
  const origin = taking("Css.from", ["color"], color);

  // SAFETY: the record's keys are the channels of the space, which `fieldsOf` holds below.
  const written = channels as Readonly<
    Record<string, ((channel: Value<"number", never>) => In["number"]) | undefined>
  >;

  if (!isRelative(space)) {
    throw new InvalidValue({
      where: "Css.from",
      value: shown(space),
      takes: `It takes one of ${Object.keys(relatives).join(", ")}.`,
    });
  }

  const names: ReadonlyArray<string> = relatives[space];

  fieldsOf(
    "Css.from",
    Object.keys(channels),
    [...names, "alpha"],
    `A color in ${space} has the channels ${names.join(", ")} and alpha.`,
  );

  const reads: Array<Read> = [origin];

  const channel = (name: string): Tree => {
    const change = written[name];

    if (change === undefined) return [name];

    const made = taking("Css.from", ["number"], change(value("number", [name])));

    reads.push(made);

    return wholeOf(made);
  };

  return value(
    "color",
    [
      `${space}(from `,
      ...origin.tree,
      " ",
      ...joined(names.map(channel), " "),
      ...(written["alpha"] === undefined ? [] : ["/", ...channel("alpha")]),
      ")",
    ],
    reads,
  );
};

// --- Lengths --------------------------------------------------------------------------------------

/**
 * A value held between two others: `clamp(least, value, most)`. All of one kind, the first's.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const clamp = <
  const A extends In[Measure],
  const B extends In[KindOf<A> & Measure],
  const C extends In[KindOf<A> & Measure],
>(
  least_: A,
  preferred: B,
  most: C,
): Value<KindOf<A> & Measure, ReadsOf<A | B | C>> => {
  const first = taking("Css.clamp", measures, least_);
  const kinds = first.kind === undefined ? measures : [first.kind];
  const all = [first, taking("Css.clamp", kinds, preferred), taking("Css.clamp", kinds, most)];

  return value(
    first.kind ?? "number",
    call(
      "clamp",
      all.map((part) => part.tree),
    ),
    all,
  );
};

const single =
  <const Where extends string>(where: Where, name: string) =>
  <const A extends In[Measure]>(a: A): Value<KindOf<A> & Measure, ReadsOf<A>> => {
    const first = taking(where, measures, a);

    return value(first.kind ?? "number", call(name, [first.tree]), [first]);
  };

/**
 * A value without its sign: `abs(a)`.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const abs = single("Css.abs", "abs");

const stepped =
  <const Where extends string>(where: Where, name: string) =>
  <const A extends In[Measure], const B extends In[KindOf<A> & Measure]>(
    a: A,
    by: B,
  ): Value<KindOf<A> & Measure, ReadsOf<A | B>> => {
    const first = taking(where, measures, a);
    const second = taking(where, first.kind === undefined ? measures : [first.kind], by);

    return value(first.kind ?? "number", call(name, [first.tree, second.tree]), [first, second]);
  };

/**
 * What is left of `a` divided by `by`, with the sign of `by`: `mod(a, by)`.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const mod = stepped("Css.mod", "mod");

/**
 * What is left of `a` divided by `by`, with the sign of `a`: `rem(a, by)`.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const rem = stepped("Css.rem", "rem");

/**
 * A size that fits its content up to a limit, for a size and for a track of a grid:
 * `fit-content(limit)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const fitContent = <L extends In["length"]>(limit: L): Value<"length", ReadsOf<L>> => {
  const most = taking("Css.fitContent", ["length"], limit, { min: 0 });

  return value("length", call("fit-content", [wholeOf(most)]), [most]);
};

const anchorSides = [
  ...(["inside", "outside", "top", "left", "right", "bottom", "start", "end"] as const),
  ...(["self-start", "self-end", "center"] as const),
];

/** What `Css.anchor` and `Css.anchorSize` read besides: the anchor, and a length where there is none. */
export interface AnchorOptions<L extends In["length"] = In["length"]> {
  /** The anchor's name, made by `Css.dashed`. Left out, it is the element's `positionAnchor`. */
  readonly of?: In["dashed"];
  readonly otherwise?: L;
}

const anchored = (where: string, options: AnchorOptions | undefined) => {
  const of = options?.of === undefined ? undefined : taking(where, ["dashed"], options.of);

  const otherwise =
    options?.otherwise === undefined ? undefined : taking(where, ["length"], options.otherwise);

  return { of, otherwise, reads: otherwise === undefined ? [] : [otherwise] };
};

/**
 * Where a side of an anchor is, for an inset of a positioned element: `anchor(--tip bottom, 0px)`.
 *
 * ```ts
 * Look.make({ insetBlockStart: Css.anchor("bottom", { of: Css.dashed("tip") }) })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const anchor = <L extends In["length"] = never>(
  side: (typeof anchorSides)[number] | In["percentage"],
  options?: AnchorOptions<L>,
): Value<"length", ReadsOf<L>> => {
  const { of, otherwise, reads } = anchored("Css.anchor", options);

  const word = anchorSides.find((known) => known === side);
  const at = word === undefined ? taking("Css.anchor", ["percentage"], side).tree : [word];

  return value(
    "length",
    [
      "anchor(",
      ...(of === undefined ? [] : [...of.tree, " "]),
      ...at,
      ...(otherwise === undefined ? [] : [",", ...wholeOf(otherwise)]),
      ")",
    ],
    reads,
  );
};

const anchorSizes = ["width", "height", "block", "inline", "self-block", "self-inline"] as const;

/**
 * A size of an anchor, for a size, an inset or a margin of a positioned element:
 * `anchor-size(--tip inline, 0px)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const anchorSize = <L extends In["length"] = never>(
  size: (typeof anchorSizes)[number],
  options?: AnchorOptions<L>,
): Value<"length", ReadsOf<L>> => {
  const { of, otherwise, reads } = anchored("Css.anchorSize", options);

  return value(
    "length",
    [
      "anchor-size(",
      ...(of === undefined ? [] : [...of.tree, " "]),
      among("Css.anchorSize", size, anchorSizes),
      ...(otherwise === undefined ? [] : [",", ...wholeOf(otherwise)]),
      ")",
    ],
    reads,
  );
};

// --- Places ---------------------------------------------------------------------------------------

type Across = "left" | "center" | "right";

type Down = "top" | "center" | "bottom";

/**
 * A place in a box, for `objectPosition`, `backgroundPosition`, `transformOrigin` and a
 * gradient's center: a keyword or a length for each axis, or a side and how far from it.
 *
 * ```ts
 * Css.position("center", "25%")                       // center 25%
 * Css.position(["right", "8px"], ["bottom", "8px"])   // right 8px bottom 8px
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const position = <X extends In["length"] = never, Y extends In["length"] = never>(
  x: Across | X | readonly [side: "left" | "right", offset: X],
  y: Down | Y | readonly [side: "top" | "bottom", offset: Y],
): Value<"position", ReadsOf<X | Y>> => {
  const reads: Array<Read> = [];

  // CSS has two values or four: a side with its offset beside a bare keyword is three, so the
  // keyword is written as the side it is with no offset, and `center` as half from the first.
  const paired = Array.isArray(x) !== Array.isArray(y);

  const axis = (
    given: Written | readonly [string, Written],
    words: ReadonlyArray<string>,
  ): Tree => {
    if (isOffset(given)) {
      const [side, offset] = given;
      const far = taking("Css.position", ["length"], offset);

      reads.push(far);

      return [
        among(
          "Css.position",
          side,
          words.filter((word) => word !== "center"),
        ),
        " ",
        ...wholeOf(far),
      ];
    }

    if (paired && !words.some((word) => word === given)) {
      throw new InvalidValue({
        where: "Css.position",
        value: "a side with its offset beside a length",
        takes:
          "Both axes are a keyword or a length, or one a side with its offset and the other a keyword.",
      });
    }

    const one = read("Css.position", { kinds: ["length"], words }, given);

    reads.push(one);

    if (!paired) return wholeOf(one);

    return given === "center" ? [`${words[0] ?? ""} 50%`] : [...one.tree, " 0px"];
  };

  const across = axis(x, ["left", "center", "right"]);
  const down = axis(y, ["top", "center", "bottom"]);

  return value("position", [...across, " ", ...down], reads);
};

const isOffset = (
  given: Written | readonly [string, Written],
): given is readonly [string, Written] => Array.isArray(given);

// --- Images ---------------------------------------------------------------------------------------

const gradient =
  <const Where extends string>(where: Where, name: string) =>
  <
    const To extends (typeof sides)[number] | In["angle"],
    const S extends readonly [Stop, Stop, ...ReadonlyArray<Stop>],
  >(
    to: To,
    ...along: S
  ): Value<"image", ReadsOf<To> | StopReads<S[number]>> => {
    const toward = isSide(to) ? { tree: [`to ${to}`], reads: [] } : taking(where, ["angle"], to);
    const stops = stopsOf(where, along);

    return value(
      "image",
      [`${name}(`, ...toward.tree, ...stops.flatMap((stop) => [",", ...stop.tree]), ")"],
      [toward, ...stops],
    );
  };

/**
 * A gradient along a line that repeats past its last stop: `repeating-linear-gradient(…)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const repeatingLinearGradient = gradient(
  "Css.repeatingLinearGradient",
  "repeating-linear-gradient",
);

const figures = ["circle", "ellipse"] as const;

const radialExtents = [
  "closest-side",
  "closest-corner",
  "farthest-side",
  "farthest-corner",
] as const;

/** Where a gradient out of a point starts, and how far it reaches. */
export interface RadialOptions<
  P extends In["position"] | In["pair"] = In["position"] | In["pair"],
> {
  /** A circle, or an ellipse: what the gradient's rings are. */
  readonly figure?: (typeof figures)[number];
  readonly extent?: (typeof radialExtents)[number];
  /** The center: a keyword, `Css.position` or `Css.xy`. Left out, the middle of the box. */
  readonly at?: P;
}

const radial =
  <const Where extends string>(where: Where, name: string) =>
  <
    P extends In["position"] | In["pair"] = never,
    const S extends readonly [Stop, Stop, ...ReadonlyArray<Stop>] = readonly [Stop, Stop],
  >(
    options: RadialOptions<P>,
    ...along: S
  ): Value<"image", ReadsOf<P> | StopReads<S[number]>> => {
    fieldsOf(
      where,
      Object.keys(options),
      ["figure", "extent", "at"],
      "A radial gradient has figure, extent and at.",
    );

    const at =
      options.at === undefined
        ? undefined
        : read(where, { kinds: ["position", "pair"], words: [] }, options.at);

    const stops = stopsOf(where, along);

    const head = [
      options.figure === undefined ? "" : among(where, options.figure, figures),
      options.extent === undefined ? "" : among(where, options.extent, radialExtents),
    ]
      .filter((word) => word !== "")
      .join(" ");

    return value(
      "image",
      [
        `${name}(${head}`,
        ...(at === undefined ? [] : [`${head === "" ? "" : " "}at `, ...at.tree]),
        ...stops.flatMap((stop, index) => [
          index === 0 && head === "" && at === undefined ? "" : ",",
          ...stop.tree,
        ]),
        ")",
      ],
      [...(at === undefined ? [] : [at]), ...stops],
    );
  };

/**
 * A gradient out of a point, by its figure, its reach and its center:
 * `radial-gradient(ellipse farthest-corner at center, …)`. `Css.radialGradient` is the circle at
 * a point measured from the left and the top.
 *
 * @since 0.1.0
 * @category constructors
 */
export const radialGradientWith = radial("Css.radialGradientWith", "radial-gradient");

/**
 * A gradient out of a point that repeats past its last stop: `repeating-radial-gradient(…)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const repeatingRadialGradient = radial(
  "Css.repeatingRadialGradient",
  "repeating-radial-gradient",
);

/** A stop of a gradient around a point: a color, or a color and the angle it is at. */
export type AngleStop = In["color"] | readonly [In["color"], In["angle"] | In["percentage"]];

const isAngled = (
  stop: AngleStop,
): stop is readonly [In["color"], In["angle"] | In["percentage"]] => Array.isArray(stop);

/** Where a gradient around a point starts, and its center. */
export interface ConicOptions<
  A extends In["angle"] = In["angle"],
  P extends In["position"] | In["pair"] = In["position"] | In["pair"],
> {
  readonly from?: A;
  readonly at?: P;
}

const conic =
  <const Where extends string>(where: Where, name: string) =>
  <
    A extends In["angle"] = never,
    P extends In["position"] | In["pair"] = never,
    const S extends readonly [AngleStop, AngleStop, ...ReadonlyArray<AngleStop>] = readonly [
      AngleStop,
      AngleStop,
    ],
  >(
    options: ConicOptions<A, P>,
    ...along: S
  ): Value<"image", ReadsOf<A | P> | StopReads<S[number]>> => {
    fieldsOf(where, Object.keys(options), ["from", "at"], "A conic gradient has from and at.");

    const turn = options.from === undefined ? undefined : taking(where, ["angle"], options.from);

    const at =
      options.at === undefined
        ? undefined
        : read(where, { kinds: ["position", "pair"], words: [] }, options.at);

    const stops = along.map((stop) => {
      const color = taking(where, ["color"], isAngled(stop) ? stop[0] : stop);
      const place = isAngled(stop) ? taking(where, ["angle", "percentage"], stop[1]) : undefined;

      return {
        tree: [...color.tree, ...(place === undefined ? [] : [" ", ...wholeOf(place)])],
        reads: [...color.reads, ...(place?.reads ?? [])],
      };
    });

    const head: Tree = [
      ...(turn === undefined ? [] : ["from ", ...wholeOf(turn)]),
      ...(at === undefined ? [] : [`${turn === undefined ? "" : " "}at `, ...at.tree]),
    ];

    return value(
      "image",
      [
        `${name}(`,
        ...head,
        ...stops.flatMap((stop, index) => [
          index === 0 && head.length === 0 ? "" : ",",
          ...stop.tree,
        ]),
        ")",
      ],
      [...(turn === undefined ? [] : [turn]), ...(at === undefined ? [] : [at]), ...stops],
    );
  };

/**
 * A gradient around a point: `conic-gradient(from 90deg at center, …)`. A stop's place is an
 * angle or a percentage of the turn.
 *
 * @since 0.1.0
 * @category constructors
 */
export const conicGradient = conic("Css.conicGradient", "conic-gradient");

/**
 * A gradient around a point that repeats past its last stop: `repeating-conic-gradient(…)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const repeatingConicGradient = conic(
  "Css.repeatingConicGradient",
  "repeating-conic-gradient",
);

/**
 * One image of several by the screen's density: `image-set(url("a.png") 1x, url("a@2x.png") 2x)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const imageSet = <
  const Os extends readonly [
    readonly [In["image"] | In["url"], In["resolution"]],
    ...ReadonlyArray<readonly [In["image"] | In["url"], In["resolution"]]>,
  ],
>(
  ...options: Os
): Value<"image", ReadsOf<Os[number][0]>> => {
  const all = options.map(([image, density]) => {
    const drawn = taking("Css.imageSet", ["image", "url"], image);
    const at = taking("Css.imageSet", ["resolution"], density);

    return { tree: [...drawn.tree, " ", ...at.tree], reads: drawn.reads };
  });

  return value(
    "image",
    call(
      "image-set",
      all.map((option) => option.tree),
    ),
    all,
  );
};

/** One image of a cross-fade: an image, or an image and its share. */
export type Faded = In["image"] | In["url"] | readonly [In["image"] | In["url"], In["percentage"]];

const isShared = (layer: Faded): layer is readonly [In["image"] | In["url"], In["percentage"]] =>
  Array.isArray(layer);

/**
 * Images drawn over one another, each by its share: `cross-fade(a 30%, b)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const crossFade = <const Ls extends readonly [Faded, ...ReadonlyArray<Faded>]>(
  ...layers: Ls
): Value<"image", string> => {
  const all = layers.map((layer) => {
    const drawn = taking("Css.crossFade", ["image", "url"], isShared(layer) ? layer[0] : layer);
    const share = isShared(layer) ? taking("Css.crossFade", ["percentage"], layer[1]) : undefined;

    return {
      tree: [...drawn.tree, ...(share === undefined ? [] : [" ", ...share.tree])],
      reads: drawn.reads,
    };
  });

  return value(
    "image",
    call(
      "cross-fade",
      all.map((layer) => layer.tree),
    ),
    all,
  );
};

// --- Easing ---------------------------------------------------------------------------------------

/**
 * An easing through points: `linear(0, 0.25 75%, 1)`. A point is how far along the output is,
 * or that and where in the time it is.
 *
 * @since 0.1.0
 * @category constructors
 */
export const linear = (
  ...points: readonly [
    number | readonly [number, In["percentage"]],
    number | readonly [number, In["percentage"]],
    ...ReadonlyArray<number | readonly [number, In["percentage"]]>,
  ]
): Value<"easing", never> => {
  if (points.length < 2) {
    throw new InvalidValue({
      where: "Css.linear",
      value: `${points.length} points`,
      takes: "It takes two points or more.",
    });
  }

  const all = points.map((point) => {
    if (Predicate.isNumber(point)) return finite("Css.linear", point);

    const [output, at] = point;

    const when = taking("Css.linear", ["percentage"], at).tree.filter(Predicate.isString);

    return `${finite("Css.linear", output)} ${when.join("")}`;
  });

  return value("easing", [`linear(${all.join(",")})`]);
};

const jumps = ["jump-start", "jump-end", "jump-none", "jump-both", "start", "end"] as const;

/**
 * An easing in steps: `steps(4, jump-end)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const steps = (
  count: number,
  jump: (typeof jumps)[number] = "end",
): Value<"easing", never> => {
  // `jump-none` holds both ends, so it takes two steps or more.
  if (!(Number.isInteger(count) && count >= (jump === "jump-none" ? 2 : 1))) {
    throw new InvalidValue({
      where: "Css.steps",
      value: shown(count),
      takes: "It takes a whole number of steps, 1 or more, and 2 or more with jump-none.",
    });
  }

  return value("easing", [`steps(${count},${among("Css.steps", jump, jumps)})`]);
};

// --- Transforms -----------------------------------------------------------------------------------

type N2<T> = T | readonly [T, T];

/**
 * One function of a transform. A step is a record of one of these.
 *
 * @since 0.1.0
 * @category models
 */
export interface TransformSteps {
  readonly translate: N2<In["length"]>;
  readonly translateX: In["length"];
  readonly translateY: In["length"];
  readonly translateZ: In["length"];
  readonly translate3d: readonly [In["length"], In["length"], In["length"]];
  readonly scale: N2<In["number"]>;
  readonly scaleX: In["number"];
  readonly scaleY: In["number"];
  readonly scaleZ: In["number"];
  readonly scale3d: readonly [In["number"], In["number"], In["number"]];
  readonly rotate: In["angle"];
  readonly rotateX: In["angle"];
  readonly rotateY: In["angle"];
  readonly rotateZ: In["angle"];
  readonly rotate3d: readonly [number, number, number, In["angle"]];
  readonly skew: N2<In["angle"]>;
  readonly skewX: In["angle"];
  readonly skewY: In["angle"];
  readonly matrix: readonly [number, number, number, number, number, number];
  readonly perspective: In["length"];
}

/** One step of a transform: one function with what it takes. */
export type TransformStep = {
  readonly [F in keyof TransformSteps]: { readonly [K in F]: TransformSteps[F] };
}[keyof TransformSteps];

const transforms: Readonly<Record<keyof TransformSteps, ReadonlyArray<Kind>>> = {
  translate: ["length", "length"],
  translateX: ["length"],
  translateY: ["length"],
  translateZ: ["length"],
  translate3d: ["length", "length", "length"],
  scale: ["number", "number"],
  scaleX: ["number"],
  scaleY: ["number"],
  scaleZ: ["number"],
  scale3d: ["number", "number", "number"],
  rotate: ["angle"],
  rotateX: ["angle"],
  rotateY: ["angle"],
  rotateZ: ["angle"],
  rotate3d: ["number", "number", "number", "angle"],
  skew: ["angle", "angle"],
  skewX: ["angle"],
  skewY: ["angle"],
  matrix: ["number", "number", "number", "number", "number", "number"],
  perspective: ["length"],
};

const isSeveral = (given: Written | ReadonlyArray<Written>): given is ReadonlyArray<Written> =>
  Array.isArray(given);

const isTransform = (name: string): name is keyof TransformSteps => Object.hasOwn(transforms, name);

/**
 * A transform, for `transform`: its functions in the order they are written, each a step. The
 * properties `translate`, `scale` and `rotate` are one function each and need none of this; a
 * skew, a matrix, a perspective and an order of one's own do.
 *
 * ```ts
 * Css.transform({ perspective: "600px" }, { rotateY: "30deg" }, { skewX: "4deg" })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const transform = <
  const Ss extends readonly [TransformStep, ...ReadonlyArray<TransformStep>],
>(
  ...steps_: Ss
): Value<"transform", ReadsOf<Ss[number][keyof Ss[number]]>> => {
  const reads: Array<Read> = [];

  const functions = steps_.map((step): Tree => {
    const [name = "", ...more] = Object.keys(step);

    if (!isTransform(name) || more.length > 0) {
      throw new InvalidValue({
        where: "Css.transform",
        value: shown(Object.keys(step).join(", ")),
        takes: `A step is one function: ${Object.keys(transforms).join(", ")}.`,
      });
    }

    const kinds = transforms[name];
    // SAFETY: a step's value is one value or a list of them; each is read against its kind.
    const given = (step as Readonly<Record<string, Written | ReadonlyArray<Written>>>)[name];
    const args = given === undefined ? [] : isSeveral(given) ? given : [given];

    // `translate`, `scale` and `skew` take one value or two; every other its own count.
    if (args.length > kinds.length || (args.length < kinds.length && args.length !== 1)) {
      throw new InvalidValue({
        where: "Css.transform",
        value: `${name} with ${args.length} values`,
        takes: `It takes ${kinds.length}.`,
      });
    }

    const read_ = args.map((arg, index) =>
      taking(
        "Css.transform",
        [kinds[index] ?? "number"],
        arg,
        name === "perspective" ? { min: 0 } : undefined,
      ),
    );

    reads.push(...read_);

    // A function's name is CSS's own: `translateX` keeps its capital.
    return call(
      name,
      read_.map((arg) => wholeOf(arg)),
    );
  });

  return value("transform", joined(functions, " "), reads);
};

/**
 * A turn about an axis, for `rotate`: `Css.turned("x", "45deg")`, or about a vector.
 *
 * @since 0.1.0
 * @category constructors
 */
export const turned = <A extends In["angle"]>(
  axis: "x" | "y" | "z" | readonly [number, number, number],
  angle: A,
): Value<"turned", ReadsOf<A>> => {
  const by = taking("Css.turned", ["angle"], angle);

  const about = Predicate.isString(axis)
    ? among("Css.turned", axis, ["x", "y", "z"])
    : axis.map((part) => finite("Css.turned", part)).join(" ");

  return value("turned", [`${about} `, ...wholeOf(by)], [by]);
};

// --- Grids ----------------------------------------------------------------------------------------

/**
 * The names of a line of a grid, for a list of tracks: `Css.lines("full-start", "main-start")`
 * is `[full-start main-start]`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const lines = (first: string, ...rest: ReadonlyArray<string>): Value<"tracks", never> =>
  value("tracks", [`[${[first, ...rest].map((name) => named("Css.lines", name)).join(" ")}]`]);

/**
 * The tracks of the grid around, for `gridTemplateColumns` and `gridTemplateRows` of a grid
 * inside it: `subgrid`, and the names it gives its lines.
 *
 * @since 0.1.0
 * @category constructors
 */
export const subgrid = (...names: ReadonlyArray<In["tracks"]>): Value<"tracks", never> => {
  const all = names.map((name) => taking("Css.subgrid", ["tracks"], name));

  if (all.some(({ tree: [head] }) => !(Predicate.isString(head) && head.startsWith("[")))) {
    throw new InvalidValue({
      where: "Css.subgrid",
      value: "a track",
      takes: "It takes the names of lines, made by Css.lines.",
    });
  }

  return value("tracks", ["subgrid", ...all.flatMap((name) => [" ", ...name.tree])]);
};

/**
 * The areas of a grid, a row a list: a name for each cell, and `.` for a cell of no area.
 *
 * ```ts
 * Look.make({ gridTemplateAreas: Css.areas(["head", "head"], ["side", "main"]) })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const areas = (
  first: ReadonlyArray<string>,
  ...rest: ReadonlyArray<ReadonlyArray<string>>
): Value<"areas", never> => {
  const rows = [first, ...rest];

  if (first.length === 0 || rows.some((row) => row.length !== first.length)) {
    throw new InvalidValue({
      where: "Css.areas",
      value: `rows of ${rows.map((row) => row.length).join(", ")} cells`,
      takes: "Every row has the same number of cells, one or more.",
    });
  }

  return value("areas", [
    rows
      .map((row) =>
        quoted(row.map((cell) => (cell === "." ? cell : named("Css.areas", cell))).join(" ")),
      )
      .join(" "),
  ]);
};

// --- Shapes ---------------------------------------------------------------------------------------

type Radius = In["length"] | "closest-side" | "farthest-side";

const radiusWords = ["closest-side", "farthest-side"];

const centered = (where: string, at: In["position"] | In["pair"] | undefined): Read | undefined =>
  at === undefined ? undefined : read(where, { kinds: ["position", "pair"], words: [] }, at);

/**
 * A circle, for `clipPath`, `shapeOutside` and `offsetPath`: `circle(50% at center)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const circle = <R extends Radius = never, P extends In["position"] | In["pair"] = never>(
  radius?: R,
  at?: P,
): Value<"clip", ReadsOf<R | P>> => {
  const r =
    radius === undefined
      ? undefined
      : read("Css.circle", { kinds: ["length"], words: radiusWords, range: { min: 0 } }, radius);

  const center = centered("Css.circle", at);

  return value(
    "clip",
    [
      "circle(",
      ...(r === undefined ? [] : wholeOf(r)),
      ...(center === undefined ? [] : [`${r === undefined ? "" : " "}at `, ...center.tree]),
      ")",
    ],
    [...(r === undefined ? [] : [r]), ...(center === undefined ? [] : [center])],
  );
};

/**
 * An ellipse by its two radii, across and down: `ellipse(40% 50% at center)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const ellipse = <
  X extends Radius,
  Y extends Radius,
  P extends In["position"] | In["pair"] = never,
>(
  across: X,
  down: Y,
  at?: P,
): Value<"clip", ReadsOf<X | Y | P>> => {
  const radii = [across, down].map((radius) =>
    read("Css.ellipse", { kinds: ["length"], words: radiusWords, range: { min: 0 } }, radius),
  );

  const center = centered("Css.ellipse", at);

  return value(
    "clip",
    [
      "ellipse(",
      ...joined(radii.map(wholeOf), " "),
      ...(center === undefined ? [] : [" at ", ...center.tree]),
      ")",
    ],
    [...radii, ...(center === undefined ? [] : [center])],
  );
};

/**
 * A polygon by its corners, each across and down: `polygon(50% 0, 100% 100%, 0 100%)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const polygon = <
  const Ps extends readonly [
    readonly [In["length"], In["length"]],
    readonly [In["length"], In["length"]],
    readonly [In["length"], In["length"]],
    ...ReadonlyArray<readonly [In["length"], In["length"]]>,
  ],
>(
  ...points: Ps
): Value<"clip", ReadsOf<Ps[number][number]>> => {
  if (points.length < 3) {
    throw new InvalidValue({
      where: "Css.polygon",
      value: `${points.length} corners`,
      takes: "It takes three corners or more.",
    });
  }

  const corners = points.map(([across, down]) => [
    taking("Css.polygon", ["length"], across),
    taking("Css.polygon", ["length"], down),
  ]);

  return value(
    "clip",
    call(
      "polygon",
      corners.map((corner) => joined(corner.map(wholeOf), " ")),
    ),
    corners.flat(),
  );
};

const boxed =
  <const Where extends string>(where: Where, name: string, auto: boolean) =>
  <const S extends readonly [In["length"], In["length"], In["length"], In["length"]]>(
    ...edges: S
  ): Value<"clip", ReadsOf<S[number]>> => {
    const all = edges.map((edge) =>
      read(where, { kinds: ["length"], words: auto ? ["auto"] : [] }, edge),
    );

    if (all.length !== 4) {
      throw new InvalidValue({ where, value: `${all.length} values`, takes: "It takes four." });
    }

    return value("clip", [`${name}(`, ...joined(all.map(wholeOf), " "), ")"], all);
  };

/**
 * A rectangle by where its four edges are, each from the top or the left of the box:
 * `rect(top right bottom left)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const rect = boxed("Css.rect", "rect", true);

/**
 * A rectangle by its corner and its size: `xywh(x y width height)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const xywh = boxed("Css.xywh", "xywh", false);

/**
 * A shape by an SVG path: `path("M0 0 L10 10 Z")`. The path is quoted and escaped.
 *
 * @since 0.1.0
 * @category constructors
 */
export const path = (data: string): Value<"clip", never> => {
  if (!Predicate.isString(data) || !/^\s*[Mm]/.test(data)) {
    throw new InvalidValue({
      where: "Css.path",
      value: shown(data),
      takes: "It takes the data of an SVG path, which starts with a move: M or m.",
    });
  }

  return value("clip", [`path(${quoted(data)})`]);
};

const raySizes = [
  ...(["closest-side", "closest-corner", "farthest-side", "farthest-corner"] as const),
  "sides" as const,
];

/**
 * A line out of a point at an angle, for `offsetPath`: `ray(45deg closest-side)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const ray = <A extends In["angle"]>(
  angle: A,
  size: (typeof raySizes)[number] = "closest-side",
): Value<"ray", ReadsOf<A>> => {
  const toward = taking("Css.ray", ["angle"], angle);

  return value(
    "ray",
    ["ray(", ...wholeOf(toward), ` ${among("Css.ray", size, raySizes)})`],
    [toward],
  );
};

// --- Timelines ------------------------------------------------------------------------------------

/**
 * A timeline that follows an element through its scroller's view, for `animationTimeline`:
 * `view(inline)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const view = (axis: (typeof axes)[number] = "block"): Value<"timeline", never> =>
  value("timeline", [`view(${among("Css.view", axis, axes) === "block" ? "" : axis})`]);

const ranges = [
  "cover",
  "contain",
  "entry",
  "exit",
  "entry-crossing",
  "exit-crossing",
  "scroll",
] as const;

/**
 * A point of a view timeline, for `animationRangeStart` and `animationRangeEnd`: a part of the
 * element's way through the view, and how far into it. `Css.range("entry", "25%")`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const range = <L extends In["length"] = never>(
  name: (typeof ranges)[number],
  offset?: L,
): Value<"range", ReadsOf<L>> => {
  const far = offset === undefined ? undefined : taking("Css.range", ["length"], offset);

  return value(
    "range",
    [among("Css.range", name, ranges), ...(far === undefined ? [] : [" ", ...wholeOf(far)])],
    far === undefined ? [] : [far],
  );
};

// --- Text, lists and fonts ------------------------------------------------------------------------

/**
 * The value of an attribute of the element, as text for `content`: `attr(data-label, "")`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const attr = (name: string, otherwise?: string): Value<"string", never> => {
  if (!Predicate.isString(name) || !/^[a-z][\da-z-]*$/.test(name)) {
    throw new InvalidValue({
      where: "Css.attr",
      value: shown(name),
      takes: "It takes the name of an attribute, in lower-case letters, digits and hyphens.",
    });
  }

  return value("string", [
    `attr(${name}${otherwise === undefined ? "" : `,${quoted(otherwise)}`})`,
  ]);
};

/**
 * A counter as text, for `content`: `counter(step, upper-roman)`. With `between`, every counter
 * of the name from the outermost in, joined by it: `counters(step, ".")`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const counter = (
  name: In["ident"],
  options: { readonly style?: In["ident"] | In["symbols"]; readonly between?: string } = {},
): Value<"string", never> => {
  const of = taking("Css.counter", ["ident"], name);

  const style =
    options.style === undefined
      ? undefined
      : taking("Css.counter", ["ident", "symbols"], options.style);

  return value("string", [
    options.between === undefined ? "counter(" : "counters(",
    ...of.tree,
    ...(options.between === undefined ? [] : [`,${quoted(options.between)}`]),
    ...(style === undefined ? [] : [",", ...style.tree]),
    ")",
  ]);
};

/**
 * A counter that counts down, for `counterReset`: `reversed(step)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const reversed = (name: In["ident"]): Value<"reversed", never> =>
  value("reversed", ["reversed(", ...taking("Css.reversed", ["ident"], name).tree, ")"]);

const symbolTypes = ["cyclic", "numeric", "alphabetic", "symbolic", "fixed"] as const;

/**
 * A counter style written in place, for `listStyleType` and `Css.counter`:
 * `symbols(cyclic "*" "†")`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const symbols = (
  type: (typeof symbolTypes)[number],
  first: string,
  ...rest: ReadonlyArray<string>
): Value<"symbols", never> =>
  value("symbols", [
    `symbols(${among("Css.symbols", type, symbolTypes)} ${[first, ...rest].map((mark) => quoted(mark)).join(" ")})`,
  ]);

const contentWords = [
  "open-quote",
  "close-quote",
  "no-open-quote",
  "no-close-quote",
  "contents",
] as const;

/** One piece of generated content: text, an image, or a quotation mark of `quotes`. */
export type ContentPart = In["string"] | In["image"] | In["url"] | (typeof contentWords)[number];

/**
 * Generated content of several pieces, for `content`, and the text a screen reader reads in its
 * place: `"(" counter(step) ")" / "step"`.
 *
 * ```ts
 * Css.content([Css.str("("), Css.counter(Css.ident("step")), Css.str(")")], { alt: "" })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const content = <const Ps extends readonly [ContentPart, ...ReadonlyArray<ContentPart>]>(
  parts: Ps,
  options: { readonly alt?: string } = {},
): Value<"content", ReadsOf<Ps[number]>> => {
  const all = parts.map((part) =>
    read("Css.content", { kinds: ["string", "image", "url"], words: contentWords }, part),
  );

  if (all.length === 0) {
    throw new InvalidValue({
      where: "Css.content",
      value: "content with no piece",
      takes: 'Content has a piece: for none, the key takes "none".',
    });
  }

  return value(
    "content",
    [
      ...joined(
        all.map((part) => part.tree),
        " ",
      ),
      ...(options.alt === undefined ? [] : [`/${quoted(options.alt)}`]),
    ],
    all,
  );
};

/**
 * The quotation marks of an element, a pair for each depth: `Css.quotes(["«", "»"], ["‹", "›"])`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const quotes = (
  first: readonly [open: string, close: string],
  ...deeper: ReadonlyArray<readonly [open: string, close: string]>
): Value<"quotes", never> =>
  value("quotes", [
    [first, ...deeper]
      .map((pair) => {
        if (pair.length !== 2 || !pair.every((mark) => Predicate.isString(mark))) {
          throw new InvalidValue({
            where: "Css.quotes",
            value: shown(pair),
            takes: "A depth is two marks: the one that opens and the one that closes.",
          });
        }

        return pair.map((mark) => quoted(mark)).join(" ");
      })
      .join(" "),
  ]);

/**
 * A slanted face by its angle, for `fontStyle`: `oblique 14deg`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const oblique = (angle: Dim<"deg">): Value<"slant", never> => {
  const by = taking("Css.oblique", ["angle"], angle);
  const degrees = Number.parseFloat(angle);

  if (!(degrees >= -90 && degrees <= 90)) {
    throw new InvalidValue({
      where: "Css.oblique",
      value: shown(angle),
      takes: "It takes an angle from -90deg to 90deg.",
    });
  }

  return value("slant", ["oblique ", ...by.tree]);
};

/**
 * A feature or an axis of a font by its four-letter tag, for `fontFeatureSettings` and
 * `fontVariationSettings`: `Css.feature("liga", 0)` is `"liga" 0`, `Css.feature("wght", 625)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const feature = (tag: string, setting?: number): Value<"feature", never> => {
  if (!Predicate.isString(tag) || !/^[ -~]{4}$/.test(tag)) {
    throw new InvalidValue({
      where: "Css.feature",
      value: shown(tag),
      takes: "A tag is four characters of ASCII.",
    });
  }

  return value("feature", [
    `${quoted(tag)}${setting === undefined ? "" : ` ${finite("Css.feature", setting)}`}`,
  ]);
};

const cursors = [
  ...(["auto", "default", "none", "context-menu", "help", "pointer", "progress", "wait"] as const),
  ...(["cell", "crosshair", "text", "vertical-text", "alias", "copy", "move", "no-drop"] as const),
  ...(["not-allowed", "grab", "grabbing", "all-scroll", "col-resize", "row-resize"] as const),
  ...(["n-resize", "e-resize", "s-resize", "w-resize", "ne-resize", "nw-resize"] as const),
  ...(["se-resize", "sw-resize", "ew-resize", "ns-resize", "nesw-resize", "nwse-resize"] as const),
  ...(["zoom-in", "zoom-out"] as const),
];

/**
 * A cursor drawn from an image, and the cursor shown where the image cannot be:
 * `url("hand.png") 4 4, pointer`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const cursor = (
  image: In["url"] | In["image"],
  otherwise: (typeof cursors)[number],
  hotspot?: readonly [x: number, y: number],
): Value<"cursor", never> => {
  const drawn = taking("Css.cursor", ["url", "image"], image);

  return value("cursor", [
    ...drawn.tree,
    ...(hotspot === undefined
      ? []
      : [` ${hotspot.map((part) => finite("Css.cursor", part)).join(" ")}`]),
    `,${among("Css.cursor", otherwise, cursors)}`,
  ]);
};
