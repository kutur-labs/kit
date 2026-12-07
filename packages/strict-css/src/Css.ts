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
  | "factors";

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
  | "%";

/** What is written for a value of each kind: its text forms, or a composed value. */
export interface In {
  readonly color: Value<"color", string> | `#${string}` | "transparent" | "currentColor";
  readonly length: Value<"length", string> | Dim<LengthUnit> | 0;
  readonly number: Value<"number", string> | number;
  readonly time: Value<"time", string> | Dim<"ms" | "s">;
  readonly angle: Value<"angle", string> | Dim<"deg" | "turn">;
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
          : V extends Dim<"deg" | "turn">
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
): Value<K, R> => {
  const made = compose(kind, tree, { math, reads: from.flatMap((part) => part.reads) });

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
  given: Partial<ShadowLayer>,
  fields: ReadonlyArray<string>,
  takes: string,
): void => {
  const stray = Object.keys(given).find((name) => !fields.includes(name));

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
    layer,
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
        layer,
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
      layer,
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
