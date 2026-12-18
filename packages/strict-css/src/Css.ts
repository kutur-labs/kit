/**
 * Composed values. A value is written as text where the type of the text is exact (a number with
 * a unit, a keyword, a hex color) and with a constructor of this module where it is not: a
 * calculation, a mix of two colors, a shadow. Every constructor takes the text forms too.
 *
 * A style module imports this module. A view does not: values exist while styles are built.
 *
 * @since 0.1.0
 */

import type { Consistent, Known, Literals, OwnToken, Page as PageOf } from "./Cond.ts";
import type {
  Checked,
  CompareNumber,
  OutOfRangeText,
  Plain,
  Proven,
  Sum,
} from "./internal/decimal.ts";
import type { Cell, Named } from "./internal/ident.ts";
import type { Printed, PrintedIn } from "./internal/printed.ts";
import type { Key, Range } from "./internal/table.ts";
import type { IsUnion, Overlong, Spelt, Wrong } from "./internal/wrong.ts";

import * as Predicate from "effect/Predicate";

import { isTinted } from "./internal/branches.ts";
import { ifTestOf, literals, undecided } from "./internal/cond.ts";
import { InvalidValue, shown } from "./internal/errors.ts";
import { heldTo, type Held as HeldFunction } from "./internal/functions.ts";
import { cellOf, identOf } from "./internal/ident.ts";
import { anchorText } from "./internal/names.ts";
import { pathProblem, type PathData } from "./internal/path.ts";
import { alone } from "./internal/properties.ts";
import { group, kebab, longhand } from "./internal/table.ts";
import {
  compose,
  finite,
  framesOf,
  isComposed,
  kindOf,
  namedColors,
  systemColors,
  type forcedSystemColors,
  operandOf,
  isUnspoken,
  quoted,
  read,
  Ref,
  wholeOf,
  type Read,
  type Single,
  type Tree,
  type Written,
  type Zoom,
  leastZoom,
  negated,
  zoomOf,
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
  | "pair"
  | "clip"
  | "rect"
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
  | "axis"
  | "range"
  | "areas"
  | "turned"
  | "content"
  | "quotes"
  | "slant"
  | "cursor"
  | "reversed"
  | "path"
  | "counterStyle"
  | "palette"
  | "fallback"
  | "page"
  | "transition"
  | "transitionClass"
  | "anchor"
  | "list"
  | "seq"
  | "size"
  | "autoSize"
  | "rangeLimit"
  | "alternates";

/**
 * A token group a value reads: `~token:palette`, and each of its tokens a value reads by name
 * (`ThemeRead`), so a helper typed `Css.Value<"color", Css.TokenRead<"palette">>` takes any value
 * that reads the group. A value holds one for each group made by
 * `Token.vars` it reads, since an element around the one that draws the value can set such a
 * group's tokens, and a recipe holds the keys its contract refuses a caller to the groups the
 * contract lists. It is no fact of a part: `Look.Facts` leaves it out.
 *
 * @since 0.1.0
 * @category models
 */
export type TokenRead<G extends string = string> = `~token:${G}` | `~token:${G}.${string}`;

/**
 * A token a value reads, by its group and its name: `~token:palette.ink`. A recipe that themes
 * the token in the look that reads it draws the value it sets the token to, so a key the contract
 * refuses a caller is held to the groups that value reads too. A value holds one for each token
 * it reads, whatever made its group. It is a `TokenRead` of a name with a dot, which no group
 * has: no group's own read, and no fact of a part.
 *
 * @since 0.1.0
 * @category models
 */
export type ThemeRead<T extends `${string}.${string}` = `${string}.${string}`> = `~token:${T}`;

/**
 * What of an anchor a value reads: a side on one axis (`block`, `inline`), a side on either
 * (`any`) or a size (`size`). A value made by `Css.anchor` or `Css.anchorSize` holds one, and
 * so does every value computed from it, since a browser reads `anchor()` in the insets alone,
 * each on its own axis, and `anchor-size()` in the insets, the sizes and the margins. It is no
 * fact of a part: `Look.Facts` leaves it out.
 *
 * @since 0.1.0
 * @category models
 */
export type AnchorRead<A extends "side" | "size" = "side" | "size"> = `~anchor:${A}`;

/**
 * A composed CSS value of one kind. Opaque: `Css`, `Token` and a part's facts make them.
 *
 * `R` is what the value reads: the facts of a part (a custom property effect/ui/kit writes
 * inline), and the token groups an element around can set. It passes through every constructor
 * into the look that sets the value. Left out, it is a value that reads no fact of a part and
 * any token: what a helper of a style module takes.
 */
export interface Value<out K extends Kind, out R extends string = TokenRead | ZoomRead | TintRead> {
  readonly [KindId]: K;
  readonly "~Reads": R;
}

/**
 * What a written value reads. Text reads nothing. A value made of it is no length that may be a
 * percentage unless a calculation makes it, and has no terms of a calculation: `PercentRead` and
 * `ZoomRead` are left out.
 */
export type ReadsOf<V> =
  V extends Value<Kind, infer R> ? Exclude<R, PercentRead | ZoomRead> : never;

/**
 * A length that may be a percentage, among what a value reads: a calculation of `"50%"`. A key
 * whose lengths are no percentage (`borderWidth`) refuses it, as it refuses `"50%"`. It is no
 * fact of a part: `Look.Facts` leaves it out.
 *
 * @since 0.1.0
 * @category models
 */
export type PercentRead = "~percent";

/**
 * What a calculation's terms are, among what a value reads, as page zoom reads them: `fixed` where
 * a term is a length of the viewport or a container that is not 0, which zoom leaves as it is,
 * `scaled` where a term is another length or a percentage that is not 0, which zoom scales, and
 * `against` where such a term is subtracted, negative or multiplied by a number not known to be
 * 0 or more, which zoom shrinks. A text size with `fixed`, and no `scaled` or a term `against`,
 * keeps its size when the page is zoomed or shrinks with it (WCAG 2.2 1.4.4). A token is `fixed`
 * where a branch of its default is such a size, and `scaled` where none is and one scales,
 * `against` too where one shrinks. It is no fact of a part: `Look.Facts` leaves it out.
 *
 * @since 0.1.0
 * @category models
 */
export type ZoomRead<Z extends "fixed" | "scaled" | "against" = "fixed" | "scaled" | "against"> =
  `~zoom:${Z}`;

// What a term is to page zoom with its sign turned: a scaling term subtracted shrinks with zoom.
type Negated<R> =
  R extends ZoomRead<"scaled">
    ? ZoomRead<"against">
    : R extends ZoomRead<"against">
      ? ZoomRead<"scaled">
      : R;

// The sign of a factor: a number literal is known, and a number `Css.number` checked, a value of
// the number kind and a widened number are not, so a term multiplied by one is read both ways.
type FactorSign<B> = B extends number
  ? number extends B
    ? "unknown"
    : B extends Checked
      ? "unknown"
      : `${B}` extends `-${string}`
        ? "negative"
        : "positive"
  : "unknown";

// What a calculation multiplied or divided by `B` reads.
type Signed<B, R> =
  FactorSign<B> extends "positive"
    ? R
    : FactorSign<B> extends "negative"
      ? Negated<R>
      : R | Negated<R>;

/**
 * A value that carries a color in a value of another kind: a gradient, an image of one color, a
 * filter with a shadow. A shadow of a box or of text is one by its kind. A branch under the
 * system's color scheme or under forced colors refuses it, as it refuses a color. It is no fact
 * of a part: `Look.Facts` leaves it out.
 *
 * @since 0.1.0
 * @category models
 */
export type TintRead = "~tint";

/**
 * The units of a length that follows the viewport or a container, and not the text's size: page
 * zoom leaves such a length as it is.
 *
 * @since 0.1.0
 * @category models
 */
export type Fixed =
  | "vw"
  | "vh"
  | "vi"
  | "vb"
  | "vmin"
  | "vmax"
  | `${"s" | "l" | "d"}${"vw" | "vh" | "vi" | "vb" | "vmin" | "vmax"}`
  | "cqw"
  | "cqh"
  | "cqi"
  | "cqb"
  | "cqmin"
  | "cqmax";

// What a term written as text is to page zoom: 0 is neither. A unit of the viewport or a
// container is the one of a length with a `v` or `cq` in it, and a time or an angle is neither.
// Read so and not against the units by name: each operand of every calculation is asked. A
// negative length is turned as a subtracted one is.
type ZoomOf<V> = V extends `-${infer U}`
  ? Negated<ZoomOf<U>>
  : V extends `0${string}`
    ? V extends `0.${string}`
      ? NonzeroZoom<V>
      : never
    : V extends string
      ? NonzeroZoom<V>
      : never;

type NonzeroZoom<V> = V extends `${string}v${string}` | `${string}cq${string}`
  ? ZoomRead<"fixed">
  : V extends `${string}${"s" | "deg" | "grad" | "rad" | "turn"}`
    ? never
    : ZoomRead<"scaled">;

// What the operands of a calculation read, whether one is a percentage written as text, and what
// each is to page zoom.
type MathReads<V> =
  V extends Value<"percentage", infer R>
    ? R | PercentRead
    : V extends Value<Kind, infer R>
      ? R
      : V extends `${string}%`
        ? PercentRead | ZoomOf<V>
        : ZoomOf<V>;

/**
 * What values are to page zoom, as a calculation of them reads its terms: a value of a custom
 * function's call is what its arguments and its result are together.
 *
 * @since 0.1.0
 * @category models
 */
export type ZoomsOf<V> = Extract<MathReads<V>, ZoomRead>;

// What an operand that is no term of a calculation reads: the step of `round()` and of
// `random()`. What it is to page zoom is left out.
type StepReads<V> = Exclude<MathReads<V>, ZoomRead>;

// A length of the viewport or a container among some operands, as what a share of them is to page
// zoom: `Css.progress("100vw", "0px", "1280px")`.
type FixedIn<V> = ZoomRead<"fixed"> extends MathReads<V> ? ZoomRead<"fixed"> : never;

// An operand a text size may not double by under zoom: a term of the viewport or a container
// (S10, `isUnzoomed` of internal/value.ts).
type FixedOperand<V> = V extends unknown
  ? ZoomRead<"fixed"> extends MathReads<V>
    ? V
    : never
  : never;

// What one of some operands reads, as `min()`, `max()`, `clamp()` and `random()` choose: where
// one is a size zoom leaves as it is, it can be the one chosen, and the size then stays as it is
// whatever the others are. `leastZoom` of internal/value.ts reads it so when the module runs.
type LeastReads<V> = [FixedOperand<V>] extends [never]
  ? MathReads<V>
  : Exclude<MathReads<V>, ZoomRead<"scaled" | "against">>;

// A term that is no term: multiplied by 0, or a difference of two equal ones, or a sum of one
// and its negation, which draws 0 whatever zoom is. What it is to page zoom is left out.
type Cancels<Sign, A, B> = A extends string
  ? B extends string
    ? Sign extends "-"
      ? [A] extends [B]
        ? [B] extends [A]
          ? true
          : false
        : false
      : [B] extends [`-${A}`]
        ? true
        : [A] extends [`-${B}`]
          ? true
          : false
    : false
  : false;

/**
 * Keyframes, the properties they animate, and the tokens their declarations read: a key the
 * contract refuses a caller is held to the groups the keyframes it names read, as to those its
 * own value reads. `Motion.keyframes` makes them.
 */
export interface Frames<out P extends string, out R extends string = string> {
  readonly "~Animates": P;
  readonly "~FrameReads": R;
}

type Dim<Unit extends string> = `${number}${Unit}`;

/**
 * A share of the space a grid has left, as text: `"1fr"`. A key that takes tracks takes one.
 *
 * @since 0.1.0
 * @category models
 */
export type Fr = Dim<"fr">;

/**
 * The name of a color in CSS: one of the 148, `"rebeccapurple"`. `Css.named` makes the color.
 * A name is no text form of a color: the names would be 148 members of the type of every key
 * that takes a color, which was a sixth of what an app's looks cost to check.
 *
 * @since 0.1.0
 * @category models
 */
export type NamedColor = (typeof namedColors)[number];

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
  | ("cm" | "mm" | "Q" | "in" | "pt" | "pc");

/** What is written for a value of each kind: its text forms, or a composed value. */
export interface In {
  readonly color: Value<"color", string> | `#${string}` | "transparent" | "currentColor";
  readonly length: Value<"length", string> | Value<"percentage", string> | Dim<LengthUnit> | 0;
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
  readonly pair: Value<"pair", string>;
  readonly clip: Value<"clip", string>;
  readonly rect: Value<"rect", string>;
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
  readonly axis: Value<"axis", string>;
  readonly range: Value<"range", string>;
  readonly areas: Value<"areas", string>;
  readonly turned: Value<"turned", string>;
  readonly content: Value<"content", string>;
  readonly quotes: Value<"quotes", string>;
  readonly slant: Value<"slant", string>;
  readonly cursor: Value<"cursor", string>;
  readonly reversed: Value<"reversed", string>;
  readonly path: Value<"path", string>;
  readonly counterStyle: Value<"counterStyle", string>;
  readonly palette: Value<"palette", string>;
  readonly fallback: Value<"fallback", string>;
  readonly page: Value<"page", string>;
  readonly transition: Value<"transition", string>;
  readonly transitionClass: Value<"transitionClass", string>;
  readonly anchor: Value<"anchor", string>;
  readonly list: Value<"list", string>;
  readonly seq: Value<"seq", string>;
  readonly size: Value<"size", string>;
  readonly autoSize: Value<"autoSize", string>;
  readonly rangeLimit: Value<"rangeLimit", string>;
  readonly alternates: Value<"alternates", string>;
}

/**
 * Several values of one key, made by `Css.list`. `I` is what each is: a key that takes a list
 * takes one whose values are its own. `N` is how many they are.
 *
 * @since 0.1.0
 * @category models
 */
export interface List<out I, out R extends string = TokenRead, out N extends number = number>
  extends Value<"list", R>, Count<N> {
  readonly "~Items": I;
}

/**
 * How many values a list holds: 2 for `Css.list("1s", "2s")` and for `Css.props("color",
 * "scale")`. The keys an element's animations are written by are lists a browser reads side by
 * side, the second duration for the second keyframes, and so are the keys of its transitions, of
 * its background's layers and of its mask's: a look holds the lists of one such set to one
 * count.
 *
 * @since 0.1.0
 * @category models
 */
export interface Count<out N extends number> {
  readonly "~Count": N;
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

/**
 * The values one of which a value is, as they were written: what `Css.when` and
 * `Css.randomItem` choose among, and the fallback of `Css.inherit` and `Css.attrAs`. A key holds
 * each to its range, as it holds one value it is given.
 *
 * @since 0.1.0
 * @category models
 */
export interface Choices<out I> {
  readonly "~Choices": I;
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

type Measure = "length" | "percentage" | "number" | "time" | "angle";

// A percentage written as text, or one a constructor made.
type Pct = `${string}%` | Value<"percentage", string>;

// A length that is a percentage or may be one: "5%", a percentage a constructor made, and a
// length a calculation of a percentage made. A length typed `Value<"length", string>` says
// nothing of it, and is held when the module runs.
type Percentish<V> = V extends `${string}%`
  ? true
  : V extends Value<"percentage", string>
    ? true
    : V extends Value<"length", infer R>
      ? string extends R
        ? never
        : PercentRead extends R
          ? true
          : never
      : never;

// What a slot of a constructor holds a length to beyond its spelling, as the run holds it
// (`Range`): no percentage, where the function's grammar has none (`blur(5%)` is dropped), and
// nothing below 0. A text with a unit is held to its sign.
interface Bounds {
  readonly percent?: false;
  readonly min?: 0;
}

/** A length that is no percentage. */
interface Flat {
  readonly percent: false;
}

/** A length that is no percentage and not below 0. */
interface FlatOver {
  readonly percent: false;
  readonly min: 0;
}

/** A length not below 0. */
interface Over {
  readonly min: 0;
}

// The ends of sentences for what `V` is outside of.
type Off<V, Rg extends Bounds> =
  | (Rg extends Flat
      ? true extends Percentish<V>
        ? "takes a length that is no percentage here: a browser drops the function"
        : never
      : never)
  | (Rg extends Over
      ? V extends string | number
        ? `${V}` extends `-${string}`
          ? "takes no length below 0 here"
          : never
        : never
      : never);

// `unknown` where nothing is outside, and the sentence otherwise.
type Said<Where extends string, Reason> = [Reason] extends [never]
  ? unknown
  : Wrong<`${Where} ${Reason & string}`>;

// The first check that says something: a spelling, then a range.
type First<A, B> = [A] extends [Wrong<string>] ? A : B;

// A text a slot of `Rg` takes: spelt as a key spells it, and within the slot's bounds.
type Taken<Where extends string, V, Rg extends Bounds> = First<
  Printed<Where, V>,
  Said<Where, Off<V, Rg>>
>;

// The kind of a calculation, its first operand's: a percentage where each operand is one, and a
// length where lengths and percentages are mixed. `calc(50% + 10%)` is a percentage, which
// `fontStretch` takes, and `calc(50% + 1px)` a length that may be a percentage.
type MathKind<A, All> =
  KindOf<A> extends "length" | "percentage"
    ? [All] extends [Pct]
      ? "percentage"
      : "length"
    : KindOf<A> & Measure;

// The kind of a value one of several values is (`Css.when`, `Css.randomItem`): the first's, and
// a percentage where each is one, as `MathKind` has it. `fontStretch` takes an `if()` of
// percentages, and `opacity` one of numbers or of percentages.
type ChoiceKind<A, All> =
  KindOf<A> extends "length" | "percentage"
    ? [All] extends [Pct]
      ? "percentage"
      : "length"
    : KindOf<A>;

// What the other operands of a calculation are: of the first's kind, a percentage and a length
// being one, as a length that may be a percentage is. A bare 0 is among them, and `Zero` refuses
// it after a first that is no number.
type Fellows<A> = In[(KindOf<A> extends "percentage" ? "length" : KindOf<A>) & Measure];

// A bare 0 is a number first, as `KindOf` reads it: a length after it is of another kind. A
// percentage a constructor made is taken where a length is.
const measures: ReadonlyArray<Kind> = ["number", "length", "time", "angle"];

// A read operand that is a percentage: one a constructor made, or one written as text.
const isPercent = (part: Read): boolean =>
  part.kind === "percentage" ||
  (part.kind === "length" &&
    part.tree.length === 1 &&
    Predicate.isString(part.tree[0]) &&
    part.tree[0].endsWith("%"));

// `MathKind` of the operands read.
const mathKind = (parts: ReadonlyArray<Read>): Kind => {
  const kind = parts[0]?.kind ?? "number";

  if (kind !== "length" && kind !== "percentage") return kind;

  return parts.every((part) => isPercent(part)) ? "percentage" : "length";
};

// `ChoiceKind` of the values read: the first's kind, and a percentage where each is one.
const choiceKind = (parts: ReadonlyArray<Read>): Kind => {
  const kind = parts[0]?.kind ?? "number";

  return kind === "length" && parts.every((part) => isPercent(part)) ? "percentage" : kind;
};

// `Fellows` of the first operand read.
const fellowKinds = (first: Read): ReadonlyArray<Kind> =>
  first.kind === undefined ? measures : [first.kind === "percentage" ? "length" : first.kind];

// Another operand of a calculation, read as `Fellows` has it: a bare 0 after a first that is no
// number is refused, since it is a number there and no engine reads the calculation.
const fellow = (where: string, first: Read, input: Written): Read => {
  const kinds = fellowKinds(first);

  if (input === 0 && !kinds.includes("number")) {
    throw new InvalidValue({ where, value: "0", takes: bareZero });
  }

  return taking(where, kinds, input);
};

const bareZero =
  'A bare 0 in a calculation is a number, and its first value is not: write "0px" for a length of 0.';

// What a calculation, `random()` and `calc-mix()` are held as where the engines read them in
// fewer keys, by the kind each makes: the step tried each of every kind in every key of that kind
// (test/engines.test.ts). A length's is the function's own name.
const heldOf = (fn: "calc()" | "random()" | "calc-mix()" | "attr()", kind: Kind): HeldFunction => {
  const of = plurals.get(kind);

  return of === undefined ? fn : `${fn} of ${of}`;
};

const plurals = new Map<Kind, "numbers" | "percentages" | "angles" | "times">([
  ["number", "numbers"],
  ["percentage", "percentages"],
  ["angle", "angles"],
  ["time", "times"],
]);

// What `attr()` with a type is held as, by the kind it makes, as `heldOf` has a calculation: a
// color is a kind of its own there.
const attrHeld = (kind: Kind): HeldFunction =>
  kind === "color" ? "attr() of colors" : heldOf("attr()", kind);

// The functions that make a number, held by the number they make in a key that takes numbers.
const numbering: ReadonlyArray<string> = ["sibling-index()", "sibling-count()", "progress()"];

const inKinds = new Map<Kind, "lengths" | "percentages" | "angles" | "times">([
  ["length", "lengths"],
  ["percentage", "percentages"],
  ["angle", "angles"],
  ["time", "times"],
]);

// A function a part of a calculation carries, as the calculation of `kind` carries it: a key
// reads the whole value, so `calc(7px * sibling-index())` is held as a length, where
// `sibling-index()` alone is a number, and `calc(7px * (2 + 1))` as `calc()` of a length. The
// step tried each in a calculation of each kind (test/engines.test.ts).
const carried = (fn: string, kind: Kind): string => {
  const base = fn.replace(/\(\).*$/, "()");

  if (base === "calc()" || base === "random()" || base === "calc-mix()" || base === "attr()") {
    return heldOf(base, kind);
  }

  const of = inKinds.get(kind);

  if (!numbering.includes(base) || of === undefined) return fn;

  return `${base} in ${of}`;
};

/** Where `Css.round` rounds to: the nearest step, the one above, the one below, or toward 0. */
const roundings = ["nearest", "up", "down", "to-zero"] as const;

// The one place a composed value takes its type: the data is `Composed`, and the type is a
// phantom over it that says its kind and what it reads.
// A value carries the functions its parts carry, beside its own, and is a length that may be a
// percentage where a part of it is.
// A value carries what the terms of a calculation are to page zoom (`terms`, as `MathReads` reads
// them): what a composed term carries, and what one written as text is. It carries a color where a part does,
// or where it is a shadow, or where its constructor says so (`tinted`).
const value = <K extends Kind, R extends string = never>(
  kind: Kind,
  tree: Tree,
  from: ReadonlyArray<
    Pick<Read, "reads"> & Partial<Pick<Read, "held" | "percent" | "zoom" | "tinted" | "kind">>
  > = [],
  options: {
    readonly math?: boolean;
    readonly items?: ReadonlyArray<Single>;
    readonly choices?: ReadonlyArray<Single>;
    readonly held?: ReadonlyArray<HeldFunction>;
    readonly tests?: ReadonlyArray<string>;
    readonly terms?: ReadonlyArray<Read>;
    /** What the value is to page zoom, where its terms together do not say it. */
    readonly zoom?: ReadonlyArray<Zoom> | undefined;
    readonly tinted?: boolean;
  } = {},
): Value<K, R> => {
  const made = compose(kind, tree, {
    math: options.math ?? false,
    reads: from.flatMap((part) => part.reads),
    items: options.items,
    choices: options.choices,
    tests: options.tests,
    held: [
      ...from.flatMap((part) =>
        (part.held ?? []).map((fn) => (options.math === true ? carried(fn, kind) : fn)),
      ),
      ...(options.held ?? []),
      // A calculation is held as `calc()` is, whatever its operator.
      ...(options.math === true ? [heldOf("calc()", kind)] : []),
    ],
    percent: from.some((part) => part.percent === true),
    zoom: options.zoom ?? (options.terms ?? []).flatMap((term) => zoomOf(term)),
    tinted:
      options.tinted === true ||
      from.some(
        (part) => part.tinted === true || part.kind === "shadow" || part.kind === "textShadow",
      ),
  });

  // SAFETY: Value is opaque. No member of its type is read at runtime: `read` takes it back by
  // the brand `compose` set.
  return made as typeof made & Value<K, R>;
};

const taking = (where: string, kinds: ReadonlyArray<Kind>, input: Written, range?: Range): Read =>
  read(where, range === undefined ? { kinds, words: [] } : { kinds, words: [], range }, input);

/**
 * What `Css.lightDark` makes: a color whose type holds the two colors it was given, so two token
 * groups whose defaults are two pairs of one type are two groups to the types too
 * (`Token.Group.Identity`).
 *
 * @since 0.1.0
 * @category models
 */
export interface LightDark<out A, out B, out R extends string> extends Value<"color", R> {
  readonly "~written": readonly [A, B];
}

/**
 * A color for a light scheme and one for a dark scheme: `light-dark(a, b)`. It follows
 * `color-scheme`, so a region with `colorScheme: "dark"` draws the second.
 *
 * @since 0.1.0
 * @category constructors
 */
export const lightDark = <A extends In["color"], B extends In["color"]>(
  light: A & Printed<"Css.lightDark", A> & Unforced<A>,
  dark: B & Printed<"Css.lightDark", B> & Unforced<B>,
): LightDark<A, B, ReadsOf<A | B>> => {
  const a = taking("Css.lightDark", ["color"], light);
  const b = taking("Css.lightDark", ["color"], dark);

  // SAFETY: Value is opaque; `~written` is a member of the type alone, as `~Reads` is, and no
  // code reads it.
  return value("color", ["light-dark(", ...a.tree, ",", ...b.tree, ")"], [a, b]) as never;
};

const rectangular = [
  ...(["srgb", "srgb-linear", "display-p3", "a98-rgb", "prophoto-rgb", "rec2020"] as const),
  ...(["lab", "oklab", "xyz", "xyz-d50", "xyz-d65"] as const),
];

const polar = ["hsl", "hwb", "lch", "oklch"] as const;

const hueWays = ["shorter", "longer", "increasing", "decreasing"] as const;

/**
 * The color space two colors are mixed in, and a gradient's colors: a rectangular one, or a
 * polar one, with the way round the hue circle where it is not the shorter (`"oklch longer hue"`).
 *
 * @since 0.1.0
 * @category models
 */
export type Interpolation =
  | (typeof rectangular)[number]
  | (typeof polar)[number]
  | `${(typeof polar)[number]} ${(typeof hueWays)[number]} hue`;

const interpolations: ReadonlyArray<string> = [
  ...rectangular,
  ...polar,
  ...polar.flatMap((space) => hueWays.map((way) => `${space} ${way} hue`)),
];

// `in oklch longer hue`, or `InvalidValue` for a space that is none.
const interpolated = (where: string, space: string): string => {
  if (!interpolations.includes(space)) {
    throw new InvalidValue({
      where,
      value: shown(space),
      takes: `It takes one of ${[...rectangular, ...polar].join(", ")}, and after a polar one the way round the hue: "oklch longer hue".`,
    });
  }

  return `in ${space}`;
};

const mixSpaces = ["srgb", "srgb-linear", "oklab", "lab", "xyz", "xyz-d50", "xyz-d65"] as const;

/**
 * The spaces `Css.mix` mixes in: rectangular ones, which every engine mixes alike. In a polar
 * one the engines differ on a grey's hue, which the check of contrast cannot read exactly.
 *
 * @since 0.1.0
 * @category models
 */
export type MixSpace = (typeof mixSpaces)[number];

/**
 * `share` percent of `a` in `b`, mixed in OKLab, or in sRGB where a share of a color is its
 * channels scaled: a shadow thinned toward `transparent`. The space is a rectangular one: in a
 * polar one engines differ on a grey's hue. A gradient on a `Surface.decor` takes any.
 *
 * @since 0.1.0
 * @category constructors
 */
// A value of `Forced.as` inside another: it answers forced colors at a field or a branch alone,
// as the run holds it (round c2: the types took one in a mix and a shadow).
type Unforced<V> = V extends { readonly "~ForcedAs": unknown }
  ? Wrong<"Forced.as answers forced colors at a field or a branch, never inside another value: Chromium draws a mix of system colors as Canvas">
  : unknown;

type ColorArguments<Args> = { readonly "~colorArguments": Args };

export const mix = <
  const A extends In["color"],
  const B extends In["color"],
  const N extends number,
  const Space extends MixSpace = "oklab",
>(
  a: A & Printed<"Css.mix", A> & Unforced<A>,
  share: N & Share<N>,
  b: B & Printed<"Css.mix", B> & Unforced<B>,
  inSpace?: Space,
): Value<"color", ReadsOf<A | B>> &
  Clears<A | B> &
  ColorArguments<readonly ["mix", A, N, B, Space]> => {
  const space = inSpace === undefined ? "oklab" : inSpace;
  const first = taking("Css.mix", ["color"], a);
  const second = taking("Css.mix", ["color"], b);

  if (!(share >= 0 && share <= 100)) {
    throw new InvalidValue({
      where: "Css.mix",
      value: shown(share),
      takes: "The share is a number from 0 to 100.",
    });
  }

  if (!mixSpaces.includes(space)) {
    throw new InvalidValue({
      where: "Css.mix",
      value: shown(space),
      takes:
        "Mix in a rectangular space (oklab, srgb, srgb-linear, lab, xyz): engines differ on a grey's hue in a polar one.",
    });
  }

  const within = interpolated("Css.mix", space);

  // SAFETY: `Clears` is a phantom the types read, of no field the run holds.
  return value(
    "color",
    [`color-mix(${within},`, ...first.tree, ` ${finite("Css.mix", share)}%,`, ...second.tree, ")"],
    [first, second],
  ) as Value<"color", ReadsOf<A | B>> &
    Clears<A | B> &
    ColorArguments<readonly ["mix", A, N, B, Space]>;
};

/**
 * The name of a system color.
 *
 * @since 0.1.0
 * @category models
 */
export type SystemColor = (typeof systemColors)[number];

/**
 * The name of a system color that forced colors set to the user's palette: a branch under
 * `Cond.forcedColors` takes it. `Mark`, `SelectedItem` and `AccentColor` with their texts keep
 * one color in every palette.
 *
 * @since 0.1.0
 * @category models
 */
export type ForcedSystemColor = (typeof forcedSystemColors)[number];

/**
 * A system color `Css.system` made, with its name in its type: under `Cond.forcedColors` a key
 * of a color takes a system color, and the build compares two of them by name.
 *
 * @since 0.1.0
 * @category models
 */
export interface System<out N extends SystemColor = SystemColor> extends Value<"color", never> {
  readonly "~System": N;
}

/**
 * A system color. Under `Cond.forcedColors`, a key of a color takes one of `ForcedSystemColor`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const system = <const N extends SystemColor>(name: N): System<N> => {
  if (!systemColors.includes(name)) {
    throw new InvalidValue({
      where: "Css.system",
      value: shown(name),
      takes: `It takes one of ${systemColors.join(", ")}.`,
    });
  }

  // SAFETY: the name is in the value's type alone, where a branch under forced colors reads it.
  return value("color", [name]) as System<N>;
};

// A number as CSS text, held to a range: a channel outside it is a color the browser drops.
/**
 * A color by its name in CSS: `Css.named("rebeccapurple")`. One of the 148 names of CSS Color 4,
 * a closed set: a word that is none is a type error, where a stylesheet would take it and draw
 * nothing.
 *
 * @since 0.1.0
 * @category constructors
 */
export const named = (name: NamedColor): Value<"color", never> => {
  if (!namedColors.some((known) => known === name)) {
    throw new InvalidValue({
      where: "Css.named",
      value: shown(name),
      takes: "It takes one of the 148 colors CSS names: rebeccapurple, tomato, navy.",
    });
  }

  return value("color", [name]);
};

// The number a value is multiplied or divided by, which follows it: CSS reads `40ms *
// sibling-index()` in either order, and a constructor in one.
type Factor<Where extends string, B> = [B] extends [In["number"]]
  ? Printed<Where, B>
  : Wrong<`${Where} takes the value first and the number after it: ${Where}("40ms", Css.siblingIndex)`>;

const factorOf = (where: string, by: Written): Read => {
  if (isComposed(by) ? kindOf(by) === "number" : Predicate.isNumber(by)) {
    return taking(where, ["number"], by);
  }

  throw new InvalidValue({
    where,
    value: isComposed(by) ? `a ${kindOf(by)}` : shown(by),
    takes: `It takes the value first and the number after it: ${where}("40ms", Css.siblingIndex).`,
  });
};

// What a term multiplied or divided by a factor is to page zoom: turned by a negative number, and
// both ways by a factor whose sign is not known here, as `Signed` reads it.
const signed = (by: Written, zoom: ReadonlyArray<Zoom>): ReadonlyArray<Zoom> =>
  Predicate.isNumber(by) ? (by < 0 ? negated(zoom) : zoom) : [...zoom, ...negated(zoom)];

const inRange = (where: string, value: number, range: Range): string => {
  taking(where, ["number"], value, range);

  return finite(where, value);
};

/**
 * `calc(a * by)`: the kind is `a`'s.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const times = <const A extends In[Measure], const B>(
  a: A & Printed<"Css.times", A>,
  by: B & Factor<"Css.times", B>,
): Value<
  MathKind<A, A>,
  [B] extends [0] ? Exclude<MathReads<A | B>, ZoomRead> : Signed<B, MathReads<A | B>>
> => {
  const first = taking("Css.times", measures, a);
  // SAFETY: as in `sum`.
  const factor = by as Written;
  const second = factorOf("Css.times", factor);

  return value(
    mathKind([first]),
    [...operandOf(first), "*", ...operandOf(second)],
    [first, second],
    // A term multiplied by 0 is 0 whatever zoom is.
    { math: true, terms: [first, second], zoom: by === 0 ? [] : signed(factor, zoomOf(first)) },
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
export const over = <const A extends In[Measure], const B>(
  a: A & Printed<"Css.over", A>,
  by: B & Factor<"Css.over", B>,
): Value<MathKind<A, A>, Signed<B, MathReads<A | B>>> => {
  const first = taking("Css.over", measures, a);
  // SAFETY: as in `sum`.
  const factor = by as Written;
  const second = factorOf("Css.over", factor);

  if (by === 0) {
    throw new InvalidValue({
      where: "Css.over",
      value: shown(by),
      takes: "It divides by a number that is not 0.",
    });
  }

  return value(
    mathKind([first]),
    [...operandOf(first), "/", ...operandOf(second)],
    [first, second],
    { math: true, terms: [first, second], zoom: signed(factor, zoomOf(first)) },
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
  : V extends 0
    ? `${Where} does not take 0 here: a bare 0 in a calculation is a number, and its first value is not. Write "0px" for a length of 0`
    : `${Where} does not take ${Shown<V>}: it takes ${Takes}`;

// The first operand: a value of one of the four kinds a calculation has.
type Operand<Where extends string, A> = [A] extends [In[Measure]]
  ? Printed<Where, A>
  : Wrong<Unfit<Where, A, "a length, a number, a time or an angle, each written with its unit">>;

// A bare 0 after a first operand that is no number: a number there, which no engine reads beside
// a length. The bound of the operand takes 0 as a length, and this refuses it with a sentence.
type Zero<Where extends string, A, B> = [B] extends [0]
  ? KindOf<A> extends "number"
    ? unknown
    : Wrong<Unfit<Where, B, "">>
  : unknown;

// Another operand: of the kind of the first. Of a first that is none, nothing more is said.
type Fellow<Where extends string, A, B> = [A] extends [In[Measure]]
  ? [B] extends [Fellows<A>]
    ? Printed<Where, B> & Zero<Where, A, B>
    : Wrong<Unfit<Where, B, `values of one kind, and its first is of the kind ${KindOf<A>}`>>
  : unknown;

const sum =
  <const Where extends string, const Sign extends "+" | "-">(where: Where, sign: Sign) =>
  <const A, const B>(
    a: A & Operand<Where, A>,
    b: B & Fellow<Where, A, B>,
    // A third term is no term of `a + b`: JavaScript passes it and the sum would drop it. The
    // sentence says how three are added (round c3: the types said "never").
    ...more: ReadonlyArray<
      Wrong<`${Where} takes two terms: ${Where}(a, ${Where}(b, c)) adds three`>
    >
  ): Value<
    MathKind<A, A | B>,
    Cancels<Sign, A, B> extends true
      ? Exclude<MathReads<A | B>, ZoomRead>
      : Sign extends "-"
        ? MathReads<A> | Negated<MathReads<B>>
        : MathReads<A | B>
  > => {
    if (more.length > 0) {
      throw new InvalidValue({
        where,
        value: `${2 + more.length} terms`,
        takes: `It takes two terms: ${where}(a, ${where}(b, c)) adds three.`,
      });
    }

    // SAFETY: each parameter's type is the value, or the sentence for one that is none; both
    // are read again here.
    const first = taking(where, measures, a as Written);
    // A sum is of one kind: a length and a time have none.
    // SAFETY: as the first.
    const second = fellow(where, first, b as Written);

    // Terms written as text that draw 0 together whatever zoom is, as `Cancels` reads them.
    const [x] = first.tree;
    const [y] = second.tree;

    const cancels =
      first.tree.length === 1 &&
      second.tree.length === 1 &&
      Predicate.isString(x) &&
      Predicate.isString(y) &&
      (sign === "-" ? x === y : y === `-${x}` || x === `-${y}`);

    return value(
      mathKind([first, second]),
      [...operandOf(first), ` ${sign} `, ...operandOf(second)],
      [first, second],
      {
        math: true,
        terms: [first, second],
        // A term subtracted is against zoom where it scales.
        zoom: cancels
          ? []
          : sign === "-"
            ? [...zoomOf(first), ...negated(zoomOf(second))]
            : undefined,
      },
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
  <const Where extends string, const Name extends "min" | "max">(where: Where, name: Name) =>
  <const A, const Bs extends ReadonlyArray<unknown> = readonly []>(
    a: A & Operand<Where, A>,
    ...rest: Bs & { readonly [I in keyof Bs]: Fellow<Where, A, Bs[I]> }
  ): Value<MathKind<A, A | Bs[number]>, LeastReads<A | Bs[number]>> => {
    // SAFETY: as in `sum`.
    const first = taking(where, measures, a as Written);

    // SAFETY: as the first.
    const others = (rest as ReadonlyArray<Written>).map((other) => fellow(where, first, other));

    const all = [first, ...others];

    // An argument of `min()` is a calculation already, so one inside it needs no brackets.
    return value(
      mathKind(all),
      [
        `${name}(`,
        ...all.flatMap((part, index) => [...(index === 0 ? [] : [","]), ...part.tree]),
        ")",
      ],
      all,
      {
        held: [heldOf("calc()", mathKind(all))],
        terms: all,
        // `max()` chooses a length of the viewport where it is the larger, as in a wide
        // window, as `min()` does where it is the smaller.
        zoom: leastZoom(all),
      },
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

type RadiusLength = Exclude<In["length"], 0>;

/** Subtract the entire border-box inset, including padding and border. */
export const innerRadius = <const A extends RadiusLength, const B extends RadiusLength>(
  outer: A & Taken<"Css.innerRadius", A, FlatOver>,
  inset: B & Taken<"Css.innerRadius", B, FlatOver>,
): Value<"length", MathReads<A> | Negated<MathReads<B>>> => {
  const length = (input: RadiusLength) => {
    const part = taking("Css.innerRadius", ["length"], input, { min: 0, percent: false });

    if (Predicate.isNumber(input) || part.kind !== "length")
      throw new InvalidValue({
        where: "Css.innerRadius",
        value: shown(input),
        takes: "Write lengths with units, including 0px.",
      });

    return part;
  };

  const first = length(outer);
  const second = length(inset);

  return value(
    "length",
    ["max(", "0px,", ...operandOf(first), " - ", ...operandOf(second), ")"],
    [first, second],
    {
      held: [heldOf("calc()", "length")],
      terms: [first, second],
      zoom: [...zoomOf(first), ...negated(zoomOf(second))],
    },
  );
};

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
  readonly x?: X & Taken<"Css.shadow", X, Flat>;
  readonly y?: Y & Taken<"Css.shadow", Y, Flat>;
  readonly blur?: B & Taken<"Css.shadow", B, FlatOver>;
  readonly spread?: S & Taken<"Css.shadow", S, Flat>;
  readonly color: C & Printed<"Css.shadow", C> & Unforced<C>;
}): Value<"shadow", ReadsOf<X | Y | B | S | C>> => {
  fieldsOf(
    "Css.shadow",
    Object.keys(layer),
    ["inset", "x", "y", "blur", "spread", "color"],
    "A shadow has inset, x, y, blur, spread and color.",
  );

  // A blur below 0 is a shadow the browser drops, and so is a percentage: box-shadow has none.
  const lengths = [layer.x, layer.y, layer.blur, layer.spread].map((length, index) =>
    taking(
      "Css.shadow",
      ["length"],
      length ?? 0,
      index === 2 ? { min: 0, percent: false } : { percent: false },
    ),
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

// What `willChange` names that is no property: where the element scrolls to, and what it holds.
const hinted = ["scroll-position", "contents"] as const;

/** What `willChange` names besides a property. */
export type Hinted = (typeof hinted)[number];

/** A property a transition names and no look sets. */
export type Transitional = (typeof transitional)[number];

// A token: a custom property a transition runs between two values of, where the token's group
// registers it (a number, a length, a color, an angle or a time).
type Custom = Value<Kind, string> & { readonly "~token": string };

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
export const props = <
  const Ks extends readonly [string | Custom, ...ReadonlyArray<string | Custom>],
>(
  // Each name held to a key by itself: of a list of keys, one that is none was reported as "not
  // assignable" to a union of every key a look has.
  ...given: {
    readonly [I in keyof Ks]: Ks[I] extends Key | Physical | Transitional | Hinted | Custom
      ? Ks[I]
      : Wrong<Unkeyed<Ks[I]>>;
  }
): Value<"properties", ReadsOf<Ks[number]>> & Count<Ks["length"]> & PropNames<Ks[number]> => {
  // SAFETY: the parameter's type is the names and the tokens, or the sentence for one that is
  // neither; each is read again below.
  const all = given as ReadonlyArray<string | Value<Kind, string>>;

  const trees = all.map((name): Tree => {
    if (Predicate.isString(name)) {
      if (
        longhand(name) === undefined &&
        group(name) === undefined &&
        ![...physical, ...transitional, ...hinted].some((own) => own === name)
      ) {
        throw new InvalidValue({
          where: "Css.props",
          value: shown(name),
          takes: `It takes the keys a look sets, a token, and ${[...physical, ...transitional, ...hinted].join(", ")}.`,
        });
      }

      // A key written under a prefixed name is named by that one.
      return [alone[kebab(name)] ?? kebab(name)];
    }

    const tree: Tree = isComposed(name) ? name.tree : [];
    const [only] = tree;

    // A token is named by its custom property, which the stylesheet's writer names.
    if (
      tree.length === 1 &&
      only !== undefined &&
      !Predicate.isString(only) &&
      Ref.$is("Var")(only)
    ) {
      return [Ref.Var({ id: only.id, bare: true })];
    }

    throw new InvalidValue({
      where: "Css.props",
      value: isComposed(name) ? `a ${kindOf(name)}` : shown(name),
      takes: "It takes the keys a look sets, and a token made by Token.vars.",
    });
  });

  const made = value<"properties", ReadsOf<Ks[number]>>(
    "properties",
    trees.flatMap((tree, index) => [...(index === 0 ? [] : [","]), ...tree]),
    [],
    // How many it names: the look that sets it holds the lists beside it to that.
    { items: all },
  );

  // SAFETY: the count and the names are opaque as Value is: the look reads them off the names.
  return made as typeof made & Count<Ks["length"]> & PropNames<Ks[number]>;
};

/**
 * The properties `Css.props` names, as its type holds them: `Motion.fade` takes those that move
 * nothing.
 *
 * @since 0.1.0
 * @category models
 */
export interface PropNames<out N> {
  readonly "~Props": N;
}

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

// A number written where it is given is held to its range in the types, with the sentence the
// run gives. One that is computed has the type `number`, which no check of the types reads: it
// is refused, as a value widened to `number` is refused by a key of a look. A program the run
// refuses is a type error where its values are written out, and a style module runs when the
// build does, so each of its numbers can be.

// A number widened to `number`, as the sentence of the constructor that refuses it. The sentence
// is a literal and each check writes `Wrong<Computed>`: an error names an alias of an object type
// by its name, and `Computed` for the whole `Wrong` printed `number & Computed`.
type Computed =
  "a number is written out, or checked by Css.number: a number widened to number is read by no check";

// A number `Css.number` checked to ends within `Lo` to `Hi`: what the check proves, or `Says`.
type Gate<N, Lo extends string, Hi extends string, Whole extends boolean, Says extends string> =
  Proven<N, Lo, Hi, Whole> extends true ? unknown : Wrong<Says>;

// From 0 to 1.
type UpToOne<N, Says extends string> = N extends Checked
  ? Gate<N, "0", "1", false, Says>
  : N extends number
    ? number extends N
      ? Wrong<Computed>
      : `${N}` extends "0" | "1" | `0.${string}` | `${string}e-${string}`
        ? unknown
        : Wrong<Says>
    : unknown;

// From 0 to 100.
type UpToHundred<N, Says extends string> = N extends Checked
  ? Gate<N, "0", "100", false, Says>
  : N extends number
    ? number extends N
      ? Wrong<Computed>
      : `${N}` extends `-${string}` | `${string}e+${string}` | `100.${string}`
        ? Wrong<Says>
        : (`${N}` extends `${infer Whole}.${string}` ? Whole : `${N}`) extends
              | Digit
              | `${Digit}${Digit}`
              | "100"
              | `${string}e-${string}`
          ? unknown
          : Wrong<Says>
    : unknown;

// 0 or more.
type NotBelowZero<N, Says extends string> = N extends Checked
  ? Gate<N, "0", "", false, Says>
  : N extends number
    ? number extends N
      ? Wrong<Computed>
      : `${N}` extends `-${string}`
        ? Wrong<Says>
        : unknown
    : unknown;

type UnderFive = "0" | "1" | "2" | "3" | "4";

// From 0 to 255.
type UpToByte<N, Says extends string> = N extends Checked
  ? Gate<N, "0", "255", false, Says>
  : N extends number
    ? number extends N
      ? Wrong<Computed>
      : `${N}` extends `-${string}` | `${string}e+${string}`
        ? Wrong<Says>
        : `${N}` extends "255" | `${string}e-${string}`
          ? unknown
          : (`${N}` extends `${infer Whole}.${string}` ? Whole : `${N}`) extends
                | Digit
                | `${Digit}${Digit}`
                | `1${Digit}${Digit}`
                | `2${UnderFive}${Digit}`
                | `25${UnderFive}`
            ? unknown
            : Wrong<Says>
    : unknown;

// A whole number, 1 or more.
type Counted<N, Says extends string> = N extends Checked
  ? Gate<N, "1", "", true, Says>
  : N extends number
    ? number extends N
      ? Wrong<Computed>
      : `${N}` extends "0" | `-${string}` | `${string}.${string}` | `${string}e-${string}`
        ? Wrong<Says>
        : unknown
    : unknown;

type Unit<N extends number> = UpToOne<N, "an x coordinate of a curve is a number from 0 to 1">;

type Share<N extends number> = UpToHundred<N, "the share is a number from 0 to 100">;

// A text written out. A text widened to `string` is known to no check of the types, and the run
// would be the first to read it.
type WrittenOut<N extends string, What extends string> = string extends N
  ? Wrong<`${What} is written out: a text widened to string is read by no check`>
  : unknown;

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
 * Font families, the first a device has drawn with: `"Inter", system-ui, sans-serif`. A name is
 * a family of the device, quoted unless it is a generic one, and a family `FontFace.family`
 * made is the files of the app.
 *
 * ```ts
 * Look.make({ fontFamily: Css.fontStack(inter, "system-ui", "sans-serif") })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const fontStack = (
  first: string | In["fontFamily"],
  ...rest: ReadonlyArray<string | In["fontFamily"]>
): Value<"fontFamily", never> =>
  value(
    "fontFamily",
    [first, ...rest].flatMap((name, index): Tree => {
      const before = index === 0 ? [] : [","];

      if (isComposed(name))
        return [...before, ...taking("Css.fontStack", ["fontFamily"], name).tree];

      if (!Predicate.isString(name) || name === "") {
        throw new InvalidValue({
          where: "Css.fontStack",
          value: shown(name),
          takes: "It takes the names of font families, and families FontFace.family made.",
        });
      }

      return [...before, generic.has(name) ? name : quoted(name)];
    }),
  );

/**
 * A CSS string, for `content`. Quoted and escaped. The text is in its type, where a key that
 * reads a tag of it holds it: `fontLanguageOverride` takes 1 to 4 characters of printable ASCII.
 *
 * @since 0.1.0
 * @category constructors
 */
export const str = <const T extends string>(text: T): Str<T> => {
  if (!Predicate.isString(text)) {
    throw new InvalidValue({ where: "Css.str", value: shown(text), takes: "It takes text." });
  }

  // SAFETY: the text is in the value's type alone, where a key that reads a tag holds it.
  return value("string", [quoted(text)]) as Str<T>;
};

/**
 * A string `Css.str` made, with its text in its type.
 *
 * @since 0.1.0
 * @category models
 */
export interface Str<out T extends string = string> extends Value<"string", never> {
  readonly "~Text": T;
}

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
  list: L & PrintedIn<"Css.tracks", L>,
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
  least: A & Printed<"Css.minmax", A>,
  most: B & Printed<"Css.minmax", B>,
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
export const round = <const A extends In[Measure], const B extends Fellows<A>>(
  a: A & Printed<"Css.round", A>,
  step: B & Printed<"Css.round", B> & Zero<"Css.round", A, B>,
  toward: (typeof roundings)[number] = "nearest",
): Value<MathKind<A, A | B>, MathReads<A> | StepReads<B>> => {
  const first = taking("Css.round", measures, a);
  const second = fellow("Css.round", first, step);
  const strategy = among("Css.round", toward, roundings);

  return value(
    mathKind([first, second]),
    [
      // `nearest` is what a browser rounds to where none is written.
      "round(",
      ...(strategy === "nearest" ? [] : [strategy + ","]),
      ...first.tree,
      ",",
      ...second.tree,
      ")",
    ],
    [first, second],
    // A calculation is held where an engine reads none, as `calc()` is. The step is no term.
    { held: [heldOf("calc()", mathKind([first, second]))], terms: [first] },
  );
};

// A function of one value of some kinds that gives a value of one kind.
const turnedInto =
  <const Where extends string, const From extends Measure, const To extends Measure>(
    where: Where,
    name: string,
    from: ReadonlyArray<From>,
    to: To,
  ) =>
  <const A extends In[From]>(a: A & Printed<Where, A>): Value<To, ReadsOf<A>> => {
    const first = taking(where, from, a);

    return value(to, call(name, [first.tree]), [first]);
  };

/**
 * The sine of an angle, or of a number of radians: `sin(a)`, a number from -1 to 1.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const sin = turnedInto("Css.sin", "sin", ["angle", "number"], "number");

/**
 * The cosine of an angle, or of a number of radians: `cos(a)`, a number from -1 to 1.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const cos = turnedInto("Css.cos", "cos", ["angle", "number"], "number");

/**
 * The tangent of an angle, or of a number of radians: `tan(a)`, a number.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const tan = turnedInto("Css.tan", "tan", ["angle", "number"], "number");

/**
 * The angle whose sine a number is: `asin(a)`.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const asin = turnedInto("Css.asin", "asin", ["number"], "angle");

/**
 * The angle whose cosine a number is: `acos(a)`.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const acos = turnedInto("Css.acos", "acos", ["number"], "angle");

/**
 * The angle whose tangent a number is: `atan(a)`.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const atan = turnedInto("Css.atan", "atan", ["number"], "angle");

/**
 * The angle of the line from the origin to a point, `y` first: `atan2(y, x)`. Both of one kind.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const atan2 = <const Y extends In[Measure], const X extends Fellows<Y>>(
  y: Y & Printed<"Css.atan2", Y>,
  x: X & Printed<"Css.atan2", X> & Zero<"Css.atan2", Y, X>,
): Value<"angle", ReadsOf<Y | X>> => {
  const first = taking("Css.atan2", measures, y);
  const second = fellow("Css.atan2", first, x);

  return value("angle", call("atan2", [first.tree, second.tree]), [first, second]);
};

/**
 * The square root of a number: `sqrt(a)`.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const sqrt = turnedInto("Css.sqrt", "sqrt", ["number"], "number");

/**
 * `e` to the power of a number: `exp(a)`.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const exp = turnedInto("Css.exp", "exp", ["number"], "number");

/**
 * -1, 0 or 1 by the sign of a value: `sign(a)`, a number.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const sign = turnedInto("Css.sign", "sign", ["length", "number", "time", "angle"], "number");

/**
 * A number to the power of another: `pow(base, exponent)`.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const pow = <const A extends In["number"], const B extends In["number"]>(
  base: A,
  exponent: B,
): Value<"number", ReadsOf<A | B>> => {
  const first = taking("Css.pow", ["number"], base);
  const second = taking("Css.pow", ["number"], exponent);

  return value("number", call("pow", [first.tree, second.tree]), [first, second]);
};

/**
 * The logarithm of a number: `log(a)` to the base `e`, or `log(a, base)`.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const log = <const A extends In["number"], const B extends In["number"] = never>(
  a: A,
  base?: B,
): Value<"number", ReadsOf<A | B>> => {
  const first = taking("Css.log", ["number"], a);
  const second = base === undefined ? undefined : taking("Css.log", ["number"], base);

  return value(
    "number",
    call("log", second === undefined ? [first.tree] : [first.tree, second.tree]),
    second === undefined ? [first] : [first, second],
  );
};

/**
 * The length of the diagonal of its values, each of one kind: `hypot(a, b)`.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const hypot = <const A extends In[Measure], const B extends Fellows<A>>(
  a: A & Printed<"Css.hypot", A>,
  b: B & Printed<"Css.hypot", B> & Zero<"Css.hypot", A, B>,
): Value<MathKind<A, A | B>, MathReads<A | B>> => {
  const first = taking("Css.hypot", measures, a);
  const second = fellow("Css.hypot", first, b);

  const kind = mathKind([first, second]);

  return value(kind, call("hypot", [first.tree, second.tree]), [first, second], {
    held: [heldOf("calc()", kind)],
    terms: [first, second],
  });
};

/**
 * Two lengths, across and then down: a place for `transformOrigin` and `maskPosition`, a shift
 * for `translate`, a size for `maskSize`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const xy = <X extends In["length"], Y extends In["length"]>(
  x: X & Printed<"Css.xy", X>,
  y: Y & Printed<"Css.xy", Y>,
): Value<"pair", ReadsOf<X | Y>> & Axes<X, Y> => {
  const across = taking("Css.xy", ["length"], x);
  const down = taking("Css.xy", ["length"], y);

  // SAFETY: the axes are in the type alone, where a check under the pointer reads a nudge.
  return value("pair", [...wholeOf(across), " ", ...wholeOf(down)], [across, down]) as Value<
    "pair",
    ReadsOf<X | Y>
  > &
    Axes<X, Y>;
};

/**
 * The two lengths `Css.xy` was given, as its type holds them: a move under the pointer is read by
 * them (a lift of at most 8px or 0.5rem).
 *
 * @since 0.1.0
 * @category models
 */
export interface Axes<out X, out Y> {
  readonly "~Axes": readonly [X, Y];
}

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
 * The alpha a color was given, as its type holds it: a focus ring's color and a surface's are
 * opaque.
 *
 * @since 0.1.0
 * @category models
 */
export interface Alpha<out A> {
  readonly "~Alpha": A;
}

// A mix toward `transparent` lets what is under it show by a share the types do not read: an
// alpha of some number (round c3: an icon's fill of `Css.mix(ink, 0, "transparent")` drew nothing
// at rest).
type Clears<C> = "transparent" extends C ? Alpha<number> : unknown;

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
  ...edges: S & { readonly [I in keyof S]: Printed<"Css.inset", S[I]> }
): Value<"rect", ReadsOf<S[number]>> => {
  const [top, right, bottom, left] = edges;
  const written = [top, right, bottom, left];
  const count = written.reduce((last, side, index) => (side === undefined ? last : index + 1), 1);

  const sides = written.slice(0, count).map((side) => taking("Css.inset", ["length"], side ?? top));

  return value(
    "rect",
    [
      "inset(",
      ...sides.flatMap((side, index) => [...(index === 0 ? [] : [" "]), ...wholeOf(side)]),
      ")",
    ],
    sides,
  );
};

/** A stop of a gradient: a color, or a color and where along the line it is. */
/**
 * A stop of a gradient: a color, a color at a place, or a color from one place to another
 * (`red 10% 30%`).
 *
 * @since 0.1.0
 * @category models
 */
export type Stop =
  | In["color"]
  | readonly [In["color"], In["length"]]
  | readonly [In["color"], In["length"], In["length"]];

type StopReads<S> = S extends readonly [infer C, ...infer Ls]
  ? ReadsOf<C | Ls[number]>
  : ReadsOf<S>;

const sides = [
  ...(["top", "right", "bottom", "left"] as const),
  // A corner: the line ends there, at the angle the box's shape gives.
  ...(["top left", "top right", "bottom left", "bottom right"] as const),
  // And the corner with its sides the other way about: every engine reads both.
  ...(["left top", "right top", "left bottom", "right bottom"] as const),
];

/**
 * Where a gradient along a line ends: a side or a corner of the box, or the angle of the line.
 * With `in`, the color space its colors are mixed in: `{ to: "right", in: "oklch" }`.
 *
 * @since 0.1.0
 * @category models
 */
export type Toward =
  | (typeof sides)[number]
  | In["angle"]
  | { readonly to: (typeof sides)[number] | In["angle"]; readonly in: Interpolation };

type TowardReads<T> = T extends { readonly to: infer To } ? ReadsOf<To> : ReadsOf<T>;

const isSide = (to: (typeof sides)[number] | In["angle"]): to is (typeof sides)[number] =>
  sides.some((side) => side === to);

const isWithin = (
  to: Toward,
): to is { readonly to: (typeof sides)[number] | In["angle"]; readonly in: Interpolation } =>
  Predicate.isObject(to) && Predicate.hasProperty(to, "to") && Predicate.hasProperty(to, "in");

// `to right in oklch`: where the line ends, and the space of its colors after it.
const towardOf = (where: string, given: Toward): Pick<Read, "tree" | "reads"> => {
  const to = isWithin(given) ? given.to : given;
  const line = isSide(to) ? { tree: [`to ${to}`], reads: [] } : taking(where, ["angle"], to);

  return isWithin(given)
    ? { tree: [...line.tree, ` ${interpolated(where, given.in)}`], reads: line.reads }
    : line;
};

const isPlaced = (
  stop: Stop,
): stop is
  | readonly [In["color"], In["length"]]
  | readonly [In["color"], In["length"], In["length"]] => Array.isArray(stop);

const stopsOf = (where: string, along: ReadonlyArray<Stop>) =>
  along.map((stop) => {
    const [first, ...places] = isPlaced(stop) ? stop : [stop];

    if (places.length > 2) {
      throw new InvalidValue({
        where,
        value: `a stop of ${places.length} places`,
        takes: "A stop is a color, with one place or two after it.",
      });
    }

    const color = taking(where, ["color"], first);
    const placed = places.map((place) => taking(where, ["length"], place));

    return {
      tree: [...color.tree, ...placed.flatMap((place) => [" ", ...wholeOf(place)])],
      reads: [...color.reads, ...placed.flatMap((place) => place.reads)],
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
  const To extends Toward,
  const S extends readonly [Stop, ...ReadonlyArray<Stop>],
>(
  to: To & PrintedIn<"Css.linearGradient", To>,
  ...along: S & { readonly [I in keyof S]: PrintedIn<"Css.linearGradient", S[I]> }
): Value<"image", TowardReads<To> | StopReads<S[number]> | TintRead> => {
  const toward = towardOf("Css.linearGradient", to);

  const stops = stopsOf("Css.linearGradient", along);

  return value(
    "image",
    ["linear-gradient(", ...toward.tree, ...stops.flatMap((stop) => [",", ...stop.tree]), ")"],
    [toward, ...stops],
    { tinted: true },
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
  const S extends readonly [Stop, ...ReadonlyArray<Stop>],
>(
  at: readonly [x: X, y: Y] & PrintedIn<"Css.radialGradient", X | Y>,
  ...along: S & { readonly [I in keyof S]: PrintedIn<"Css.radialGradient", S[I]> }
): Value<"image", ReadsOf<X | Y> | StopReads<S[number]> | TintRead> => {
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
    { tinted: true },
  );
};

const insets = [
  ...(["safe-area-inset-top", "safe-area-inset-right"] as const),
  ...(["safe-area-inset-bottom", "safe-area-inset-left"] as const),
  // What an on-screen keyboard covers, where a page asks to lay out under it.
  ...(["keyboard-inset-top", "keyboard-inset-right", "keyboard-inset-bottom"] as const),
  ...(["keyboard-inset-left", "keyboard-inset-width", "keyboard-inset-height"] as const),
  // The title bar of an installed app whose window controls overlay the page.
  ...([
    "titlebar-area-x",
    "titlebar-area-y",
    "titlebar-area-width",
    "titlebar-area-height",
  ] as const),
];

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
  otherwise?: L & Printed<"Css.env", L>,
): Value<"length", MathReads<L>> => {
  if (!insets.includes(name)) {
    throw new InvalidValue({
      where: "Css.env",
      value: shown(name),
      takes: `It takes one of ${insets.join(", ")}.`,
    });
  }

  const fallback = taking("Css.env", ["length"], otherwise ?? "0px");

  return value("length", [`env(${name},`, ...wholeOf(fallback), ")"], [fallback], {
    terms: [fallback],
  });
};

const segments = ["width", "height", "top", "right", "bottom", "left"] as const;

// A place among the segments: a whole number, 0 or more.
type Place<N extends number> = N extends Checked
  ? Gate<N, "0", "", true, "a segment is counted in whole numbers from 0">
  : number extends N
    ? Wrong<Computed>
    : `${N}` extends `-${string}` | `${string}.${string}` | `${string}e${string}`
      ? Wrong<"a segment is counted in whole numbers from 0">
      : unknown;

/**
 * A size or an edge of one segment of a viewport a fold or a hinge splits, by the segment's
 * place across and down, each from 0: `env(viewport-segment-width 0 0, 100vw)`. Chromium alone
 * reads the name; `otherwise` is what the other engines read.
 *
 * @since 0.1.0
 * @category constructors
 */
export const viewportSegment = <
  const X extends number,
  const Y extends number,
  const L extends In["length"] = "0px",
>(
  measure: (typeof segments)[number],
  across: X & Place<X>,
  down: Y & Place<Y>,
  otherwise?: L & Printed<"Css.viewportSegment", L>,
): Value<"length", MathReads<L>> => {
  if (!segments.includes(measure)) {
    throw new InvalidValue({
      where: "Css.viewportSegment",
      value: shown(measure),
      takes: `It takes one of ${segments.join(", ")}.`,
    });
  }

  for (const place of [across, down]) {
    if (!Number.isInteger(place) || place < 0 || place >= 1e21) {
      throw new InvalidValue({
        where: "Css.viewportSegment",
        value: shown(place),
        takes: "A segment is counted in whole numbers from 0.",
      });
    }
  }

  const fallback = taking("Css.viewportSegment", ["length"], otherwise ?? "0px");

  return value(
    "length",
    [`env(viewport-segment-${measure} ${across} ${down},`, ...wholeOf(fallback), ")"],
    [fallback],
    { terms: [fallback] },
  );
};

const scrollers = ["nearest", "root", "self"] as const;

// The axes of a timeline. `x` and `y` are its physical spellings, which every engine reads as it
// reads `inline` and `block`: refused with the word to write.
const axes = ["block", "inline"] as const;

const flowAxes = new Map([
  ["x", "inline"],
  ["y", "block"],
]);

const axisOf = (where: string, axis: (typeof axes)[number]): (typeof axes)[number] => {
  const flow = flowAxes.get(axis);

  if (flow !== undefined) {
    throw new InvalidValue({
      where,
      value: shown(axis),
      takes: `It is a physical keyword: write "${flow}", which means the same in a horizontal writing mode from left to right and follows the flow in every other.`,
    });
  }

  return among(where, axis, axes);
};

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
  if (!scrollers.includes(scroller)) {
    throw new InvalidValue({
      where: "Css.scroll",
      value: shown(scroller),
      takes: `It takes one of ${scrollers.join(", ")}, then one of ${axes.join(", ")}.`,
    });
  }

  axisOf("Css.scroll", axis);

  // The defaults are what `scroll()` means, and what `@supports` is asked.
  const named = [scroller === "nearest" ? "" : scroller, axis === "block" ? "" : axis];

  return value("timeline", [`scroll(${named.filter((name) => name !== "").join(" ")})`]);
};

/**
 * The curve of a corner, for `cornerShape`: 1 is a circle's, 2 a squircle's, 0 a bevel's, and
 * below 0 a curve into the box: -1 is a scoop. `"infinity"` is the square corner and
 * `"-infinity"` the notch, as CSS writes them: JavaScript's `Infinity` is a number of the type
 * `number`, which no check of the types reads.
 *
 * @since 0.1.0
 * @category constructors
 */
export const superellipse = <const N extends number | "infinity" | "-infinity">(
  curve: N & Curve<N>,
): Value<"corner", never> => {
  heldTo("Css.superellipse", "superellipse()");

  const text =
    curve === "infinity" || curve === "-infinity"
      ? curve
      : Predicate.isNumber(curve) && Number.isFinite(curve)
        ? finite("Css.superellipse", curve)
        : undefined;

  if (text === undefined) {
    throw new InvalidValue({
      where: "Css.superellipse",
      value: shown(curve),
      takes: 'It takes a finite number, "infinity" or "-infinity".',
    });
  }

  return value("corner", [`superellipse(${text})`], [], { held: ["superellipse()"] });
};

// A curve: any number written out, or one `Css.number` checked. Its sentence names NaN, which
// is a number no other check takes.
type Curve<N> = N extends Checked
  ? unknown
  : N extends number
    ? number extends N
      ? Wrong<"a curve is a number written out, or checked by Css.number: a number widened to number, NaN among them, is read by no check">
      : unknown
    : unknown;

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
  B extends In["length"] = In["length"],
  D extends In["length"] = In["length"],
> {
  readonly blur?: B;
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
    readonly blur?: D;
    readonly color: C;
  };
}

/**
 * The functions a filter applies, as its type carries them: `"dropShadow"` and `"blur"` change
 * no color text is drawn in, and `"amount"` and `"hueRotate"` do, which `filter` takes only on a
 * `Surface.decor` or an inactive look.
 *
 * @since 0.1.0
 * @category models
 */
export interface Steps<out S extends string> {
  readonly "~Steps": S;
}

type StepsOf<B, N, A, C> =
  | ([B] extends [never] ? never : "blur")
  | ([N] extends [never] ? never : "amount")
  | ([A] extends [never] ? never : "hueRotate")
  | ([C] extends [never] ? never : "dropShadow");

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
  // A blur is inferred apart from the other lengths: it is held to 0 or more. A drop shadow's
  // blur is apart from the filter's own, so the steps the value carries are told apart.
  B extends In["length"] = never,
  D extends In["length"] = never,
>(
  steps: FilterSteps<L, N, A, C, B, D> &
    First<
      PrintedIn<"Css.filter", L | N | A | C | B | D>,
      Said<"Css.filter", Off<L, Flat> | Off<B | D, FlatOver>>
    >,
): Value<"filter", ReadsOf<L | N | A | C | B | D> | ([C] extends [never] ? never : TintRead)> &
  Steps<StepsOf<B, N, A, C>> => {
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
        : [["blur(", ...taken("length", steps.blur, { min: 0, percent: false }), ")"]];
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
          ...taken("length", layer.x ?? 0, { percent: false }),
          " ",
          ...taken("length", layer.y ?? 0, { percent: false }),
          " ",
          ...taken("length", layer.blur ?? 0, { min: 0, percent: false }),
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

  // SAFETY: the steps a filter applies are a phantom of its type, which no code reads; the run
  // reads the functions in its text (`narrowed` in internal/look.ts).
  return value(
    "filter",
    written.flatMap((step, index) => [...(index === 0 ? [] : [" "]), ...step]),
    read_,
    { tinted: steps.dropShadow !== undefined },
  ) as never;
};

// A text shadow's offset or blur beyond the glyphs' own reach: it is painted with its line, over
// the text of the lines before it, in a color the contrast check does not read there (round c3 P3:
// a white shadow 1.2em up left one color where the line above was, in Chromium, Firefox and
// WebKit). An offset is at most 2px or 0.15em, as a decoration's thickness, and a blur 8px or
// 0.5em. `never` where it is within them.
type Near<V, Px extends string, Em extends string, What extends string> = V extends unknown
  ? [V] extends [never]
    ? never
    : V extends 0 | "0" | undefined
      ? never
      : (V extends `-${infer A}` ? A : V) extends infer W
        ? W extends `${infer N}px`
          ? Plain<N> extends true
            ? CompareNumber<N, Px> extends 1
              ? `takes ${What} of at most ${Px}px or ${Em}em: a shadow farther from its glyphs covers the line before`
              : never
            : `takes ${What} of at most ${Px}px or ${Em}em: a shadow farther from its glyphs covers the line before`
          : W extends `${infer N}em`
            ? Plain<N> extends true
              ? CompareNumber<N, Em> extends 1
                ? `takes ${What} of at most ${Px}px or ${Em}em: a shadow farther from its glyphs covers the line before`
                : never
              : `takes ${What} of at most ${Px}px or ${Em}em: a shadow farther from its glyphs covers the line before`
            : `takes ${What} of at most ${Px}px or ${Em}em, written as a literal: a shadow farther from its glyphs covers the line before`
        : never
  : never;

// A layer whose color is `Forced.as`: forced colors are answered at a field, never inside a
// shadow (round c3: the types took it, and the run refused it naming an internal key).
type ForcedLayer<L> = L extends { readonly color: { readonly "~ForcedAs": unknown } }
  ? Wrong<"Forced.as answers forced colors at a field or a branch, never inside another value: Chromium draws a mix of system colors as Canvas">
  : unknown;

// The same bound when the module runs: a literal in px or em within it, or 0.
const nearEnough = (length: In["length"] | undefined, px: number, em: number): boolean => {
  if (length === undefined || length === 0) return true;

  const found = Predicate.isString(length) ? /^-?(\d*\.?\d+)(px|em)$/.exec(length) : null;

  return found !== null && Number(found[1]) <= (found[2] === "px" ? px : em);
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
  ...given: Ls &
    TextShadowLayers<Ls> & {
      readonly [I in keyof Ls]: First<
        PrintedIn<"Css.textShadow", Ls[I]>,
        First<
          ForcedLayer<Ls[I]>,
          Said<
            "Css.textShadow",
            | Off<Ls[I][Extract<keyof Ls[I], "x" | "y">], Flat>
            | Off<Ls[I][Extract<keyof Ls[I], "blur">], FlatOver>
            | Near<Ls[I][Extract<keyof Ls[I], "x" | "y">], "2", "0.15", "an offset">
            | Near<Ls[I][Extract<keyof Ls[I], "blur">], "8", "0.5", "a blur">
          >
        >
      >;
    }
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
      taking(
        "Css.textShadow",
        ["length"],
        length ?? 0,
        index === 2 ? { min: 0, percent: false } : { percent: false },
      ),
    );

    for (const [what, length, px, em] of [
      ["an offset", layer.x, 2, 0.15],
      ["an offset", layer.y, 2, 0.15],
      ["a blur", layer.blur, 8, 0.5],
    ] as const) {
      if (!nearEnough(length, px, em)) {
        throw new InvalidValue({
          where: "Css.textShadow",
          value: shown(length),
          takes: `A text's shadow takes ${what} of at most ${px}px or ${em}em, written as a literal: a shadow farther from its glyphs is painted over the line before, in a color the contrast check does not read there.`,
        });
      }
    }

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

/** What is written in a list: an item, or keyframes for the list of an element's animations. */
export type Listed = Item | Frames<string>;

// What a value written in a list or a sequence reads. The key that takes it holds each value to
// what it takes, when the look is made.
const readsOf = (
  where: string,
  items: ReadonlyArray<Single>,
  // Keyframes are a value of a list, for the one key that takes them, and of no sequence.
  frames = false,
): ReadonlyArray<Pick<Read, "reads">> => {
  if (items.length === 0) {
    throw new InvalidValue({ where, value: "no value", takes: "It takes one value or more." });
  }

  return items.map((item) => {
    if (isComposed(item)) return { reads: item.reads };

    if (
      !Predicate.isString(item) &&
      !Predicate.isNumber(item) &&
      !(frames && framesOf(item) !== undefined)
    ) {
      throw new InvalidValue({
        where,
        value: shown(item),
        takes: `It takes values: text, numbers${frames ? ", keyframes" : ""} and what the constructors of Css make.`,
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
 * Look.make({ maskRepeat: Css.list("no-repeat", "repeat-x") })   // no-repeat,repeat-x
 * ```
 *
 * A list knows how many values it holds. The lists a browser reads side by side are held to
 * one count by the look that sets them: those of an element's animations, which
 * `Motion.animations` writes, of its transitions (`transitionProperty`, written with
 * `Css.props`), of its background's layers (`backgroundImage`) and of its mask's (`maskImage`).
 * One value where the others are lists is the value of every one of them, as CSS reads it.
 *
 * ```ts
 * Look.make({
 *   maskImage: Css.list(Css.linearGradient("bottom", "#000000", "transparent"), Css.url("/edge.svg")),
 *   maskSize: Css.list("cover", "8px"),
 *   maskRepeat: "no-repeat",
 * })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const list = <const Is extends readonly [Listed, ...ReadonlyArray<Listed>]>(
  ...items: {
    readonly [I in keyof Is]: IsUnion<Is[I]> extends true
      ? Wrong<"a value of a list is one of several: a value is one literal">
      : Is[I] & Printed<"Css.list", Is[I]>;
  }
): List<Is[number], ReadsOf<Is[number]>, Is["length"]> => {
  // SAFETY: each value is the one written, or a sentence no value has.
  const written = items as ReadonlyArray<Single>;

  const made = value<"list", ReadsOf<Is[number]>>("list", [], readsOf("Css.list", written, true), {
    items: written,
  });

  // SAFETY: List is opaque as Value is; the key that takes the list reads its values again.
  return made as typeof made & List<Is[number], ReadsOf<Is[number]>, Is["length"]>;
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
  ...parts: {
    readonly [I in keyof Ps]: IsUnion<Ps[I]> extends true
      ? Wrong<"a value of a sequence is one of several: a value is one literal">
      : Ps[I] & Printed<"Css.seq", Ps[I]>;
  }
): Seq<Ps, ReadsOf<Ps[number]>> => {
  // SAFETY: each value is the one written, or a sentence no value has.
  const written = parts as ReadonlyArray<Single>;

  const made = value<"seq", ReadsOf<Ps[number]>>("seq", [], readsOf("Css.seq", written), {
    items: written,
  });

  // SAFETY: as `list`.
  return made as typeof made & Seq<Ps, ReadsOf<Ps[number]>>;
};

/**
 * A number computed in a style module, checked when the module runs to the ends given: from
 * `min`, to `max`, whole where `whole` is `true`. Its type holds those ends, so a constructor
 * that holds a number to a range takes it where the ends are within that range. A number
 * widened to `number` with no check is refused: no check of the types reads it.
 *
 * ```ts
 * const wash = (share: number) =>
 *   Css.mix(palette.fg, Css.number(share, { min: 0, max: 100 }), "transparent")
 * ```
 *
 * It throws `InvalidValue` for a number outside its ends, one that is no whole number where
 * `whole` asks for one, and one that is not finite.
 *
 * @since 0.1.0
 * @category constructors
 */
export const number = <
  const Lo extends number = never,
  const Hi extends number = never,
  const W extends boolean = false,
>(
  given: number,
  ends: {
    readonly min?: Lo & WrittenNumber<Lo>;
    readonly max?: Hi & WrittenNumber<Hi>;
    readonly whole?: W;
  },
): number & Checked<EndOf<Lo>, EndOf<Hi>, W> => {
  const { min, max, whole } = ends;

  const holds =
    Number.isFinite(given) &&
    (min === undefined || given >= min) &&
    (max === undefined || given <= max) &&
    (whole !== true || Number.isInteger(given));

  if (!holds) {
    throw new InvalidValue({
      where: "Css.number",
      value: shown(given),
      takes: `It takes a finite number${min === undefined ? "" : ` of ${min} or more`}${max === undefined ? "" : `${min === undefined ? "" : ","} ${max} or less`}${whole === true ? ", a whole number" : ""}.`,
    });
  }

  // SAFETY: the ends are in the number's type alone, where a constructor reads them.
  return given as number & Checked<EndOf<Lo>, EndOf<Hi>, W>;
};

/**
 * What `Css.number` checked of a number: its ends, each a decimal with a sign or `""` for none,
 * and whether it is whole.
 *
 * @since 0.1.0
 * @category models
 */
export type { Checked };

type EndOf<N extends number> = [N] extends [never] ? "" : `${N}`;

// An end of `Css.number`, written as JavaScript prints it: the types compare the two as text.
type WrittenNumber<N extends number> = number extends N
  ? Wrong<"an end of Css.number is written out">
  : `${N}` extends `${string}e${string}` | "Infinity" | "-Infinity" | "NaN"
    ? Wrong<"an end of Css.number is a number with no exponent">
    : unknown;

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
// --- Names ----------------------------------------------------------------------------------------

/**
 * A name an author gives: a counter, a grid line or area, a container, a view transition. Any
 * text of one character or more that is no keyword of CSS, written as CSS writes an identifier:
 * `Css.ident("été")` is `été`, `Css.ident("1a")` is `\31 a`.
 *
 * ```ts
 * Look.make({ containerName: Css.ident("card"), counterIncrement: Css.ident("step") })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const ident = <const N extends string>(name: N & Named<N>): Ident<N> => {
  const made: Value<"ident", never> = value("ident", [identOf("Css.ident", name)]);

  // SAFETY: the name is in the value's type alone, where a key that keeps words reads it.
  return made as Ident<N>;
};

/**
 * A name `Css.ident` made, with the name in its type: a key whose grammar keeps a word for
 * itself (`span` of a grid line, `and` of a container's name) refuses it as a name.
 *
 * @since 0.1.0
 * @category models
 */
export interface Ident<out N extends string = string> extends Value<"ident", never> {
  readonly "~Name": N;
}

/**
 * A name CSS writes with two dashes: an anchor, a scroll or view timeline, a font palette.
 * `Css.dashed("tip")` is `--tip`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const dashed = <const N extends string>(
  name: N &
    (N extends `--${string}`
      ? Wrong<"the two dashes are Css.dashed's: give the name after them">
      : Named<N>),
): Value<"dashed", never> => {
  if (Predicate.isString(name) && name.startsWith("--")) {
    throw new InvalidValue({
      where: "Css.dashed",
      value: shown(name),
      takes: "It takes the name after the two dashes, which it writes.",
    });
  }

  return value("dashed", [`--${identOf("Css.dashed", name)}`]);
};

/**
 * An anchor, for `anchorName` on the element others are placed by, for `positionAnchor` on an
 * element placed by it, for `anchorScope`, and for `Css.anchor` and `Css.anchorSize`.
 *
 * ```ts
 * const tip = Css.anchorName("tip")
 *
 * export const button = Look.make({ anchorName: tip })
 * export const bubble = Look.make({ position: "absolute", positionAnchor: tip, positionArea: "block-start" })
 * ```
 *
 * The name in the stylesheet is a hash of the one given, `--a` and six characters: no other
 * stylesheet names it, and two anchors of one name are one anchor.
 *
 * @since 0.1.0
 * @category constructors
 */
export const anchorName = <const N extends string>(name: N & Named<N>): Value<"anchor", never> =>
  value("anchor", [anchorText(identOf("Css.anchorName", name))]);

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
export const url = <const H extends string>(
  href: H &
    WrittenOut<H, "an address"> &
    (H extends "" ? Wrong<"an address is not empty"> : unknown),
): Value<"url", never> => {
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
export const ratio = <const W extends number, const H extends number>(
  width: W & NotBelowZero<W, "a ratio's width is 0 or more">,
  height: H & NotBelowZero<H, "a ratio's height is 0 or more">,
): Value<"ratio", never> =>
  value("ratio", [
    `${inRange("Css.ratio", width, { min: 0 })}/${inRange("Css.ratio", height, { min: 0 })}`,
  ]);

// --- Colors ---------------------------------------------------------------------------------------

type Hue = number | In["angle"];

// The degrees of an angle written as a literal: `-120deg`, `0.5turn`, `1rad`, `100grad`.
const degreesIn = new Map([
  ["deg", 1],
  ["grad", 0.9],
  ["rad", 180 / Math.PI],
  ["turn", 360],
]);

// A hue a number or an angle literal is written in degrees in [0, 360): the engines read one
// outside it alike, but the evaluator of the check of contrast need take no other (round a11y
// examples: an angle was written as given, `-120deg`, where a number was turned). A hue a token
// or a calculation gives is written as it is, and turned where the check reads it.
const hueOf = (where: string, hue: Hue): Read => {
  const turned = (degrees: number): number => ((degrees % 360) + 360) % 360;

  const six = (degrees: number): number => Number(degrees.toFixed(6));

  // A number in the range is written as given; one outside it is turned, and rounded as an angle
  // is (480.7 % 360 is 120.69999999999999).
  if (Predicate.isNumber(hue)) {
    return taking(where, ["number", "angle"], hue >= 0 && hue < 360 ? hue : six(turned(hue)));
  }

  // Read as given first, so an angle is held to its spelling before it is turned: a number as
  // JavaScript prints it (round clash1: ".5turn" and "01deg" were turned and taken, where
  // `rotate` refuses them).
  const given = taking(where, ["number", "angle"], hue);

  const angle = Predicate.isString(hue) ? /^(-?[\d.]+)(deg|grad|rad|turn)$/.exec(hue) : null;

  const per = angle === null ? undefined : degreesIn.get(angle[2] ?? "");

  // Rounded to six decimals, so a hue of radians writes no digits of the float's error: before it
  // is turned, so 359.9999999 is 0, and after, as the remainder has digits of its own
  // (`2.5rad`: 143.239449 % 360 is 143.23944900000004).
  return angle === null || per === undefined
    ? given
    : taking(where, ["number", "angle"], six(turned(six(Number(angle[1]) * per))));
};

// What a channel of a color function is held to: a hue, or a number in a range.
const channelRanges = {
  percent: { min: 0, max: 100 },
  unit: { min: 0, max: 1 },
  positive: { min: 0 },
  byte: { min: 0, max: 255 },
  any: {},
} as const satisfies Readonly<Record<string, Range>>;

type Channel = keyof typeof channelRanges | "hue";

// A channel written as a literal, held in the types to what the run holds it to.
type Held<Where extends string, T extends Channel, N> = T extends "hue"
  ? Printed<Where, N>
  : T extends "percent"
    ? UpToHundred<N, "this channel is a number from 0 to 100">
    : T extends "unit"
      ? UpToOne<N, "this channel is a number from 0 to 1">
      : T extends "positive"
        ? NotBelowZero<N, "this channel is 0 or more">
        : T extends "byte"
          ? UpToByte<N, "this channel is a number from 0 to 255">
          : unknown;

const colored =
  <const Where extends string, const Cs extends readonly [Channel, Channel, Channel]>(
    where: Where,
    name: string,
    held: Cs,
    unit: readonly [string, string, string] = ["", "", ""],
  ) =>
  <
    const F extends number | Hue,
    const S extends number,
    const T extends number | Hue,
    A extends In["number"] = 1,
  >(
    first: F & Held<Where, Cs[0], F>,
    second: S & Held<Where, Cs[1], S>,
    third: T & Held<Where, Cs[2], T>,
    alpha?: A,
  ): Value<"color", ReadsOf<A | F | T>> &
    Alpha<A> &
    ColorArguments<readonly [Where, F, S, T, A]> => {
    const given: ReadonlyArray<number | Hue> = [first, second, third];

    // A hue a token or a calculation gives is a part of the color, so what it reads is the
    // color's to read too; a calculation stands as `calc()` among the channels (round a11y
    // examples: `Css.hsl(Css.times("90deg", 5), …)` wrote `hsl(90deg*5 …)`, which no engine reads).
    const hues: Array<Read> = [];

    const channels = given.map((channel, index) => {
      const tag = held[index] ?? "any";

      if (tag === "hue") {
        const hue = hueOf(where, channel);

        hues.push(hue);

        return wholeOf(hue);
      }

      if (!Predicate.isNumber(channel)) {
        throw new InvalidValue({
          where,
          value: shown(channel),
          takes: "This channel is a number.",
        });
      }

      return [`${inRange(where, channel, channelRanges[tag])}${unit[index] ?? ""}`];
    });

    const a =
      alpha === undefined ? undefined : taking(where, ["number"], alpha, { min: 0, max: 1 });

    const made =
      a === undefined
        ? value<"color", ReadsOf<A | F | T>>("color", call(name, channels, " "), hues)
        : value<"color", ReadsOf<A | F | T>>(
            "color",
            [`${name}(`, ...joined(channels, " "), "/", ...wholeOf(a), ")"],
            [...hues, a],
          );

    // SAFETY: the alpha is a phantom of the type: a check of what hides an element reads the
    // value's tree when the module runs.
    return made as typeof made & Alpha<A> & ColorArguments<readonly [Where, F, S, T, A]>;
  };

/**
 * A color by its channels, each from 0 to 255, and its alpha from 0 to 1.
 *
 * @since 0.1.0
 * @category constructors
 */
export const rgb = colored("Css.rgb", "rgb", ["byte", "byte", "byte"]);

/**
 * A color by its lightness (0 to 1), chroma (0 or more) and hue, and its alpha from 0 to 1:
 * `oklch(l c h / alpha)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const oklch = colored("Css.oklch", "oklch", ["unit", "positive", "hue"]);

/**
 * A color by its hue (degrees, or an angle), saturation and lightness (each 0 to 100, percent):
 * `hsl(h s% l% / alpha)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const hsl = colored("Css.hsl", "hsl", ["hue", "percent", "percent"], ["", "%", "%"]);

/**
 * A color by its hue, whiteness and blackness (each 0 to 100, percent): `hwb(h w% b% / alpha)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const hwb = colored("Css.hwb", "hwb", ["hue", "percent", "percent"], ["", "%", "%"]);

/**
 * A color in CIE Lab: lightness 0 to 100, and its two axes. `lab(l a b / alpha)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const lab = colored("Css.lab", "lab", ["percent", "any", "any"]);

/**
 * A color in CIE LCH: lightness 0 to 100, chroma 0 or more, and hue. `lch(l c h / alpha)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const lch = colored("Css.lch", "lch", ["percent", "positive", "hue"]);

/**
 * A color in OKLab: lightness 0 to 1, and its two axes. `oklab(l a b / alpha)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const oklab = colored("Css.oklab", "oklab", ["unit", "any", "any"]);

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
export const inSpace = <const A extends In["number"] = 1>(
  space: (typeof colorSpaces)[number],
  channels: readonly [number, number, number],
  alpha?: A,
): Value<"color", ReadsOf<A>> & Alpha<A> => {
  // A fourth channel would be read as nothing: the alpha is the argument after.
  if (!Array.isArray(channels) || channels.length !== 3) {
    throw new InvalidValue({
      where: "Css.inSpace",
      value: `${Array.isArray(channels) ? channels.length : "no"} channels`,
      takes: "It takes three channels, and the alpha after them.",
    });
  }

  const text = `color(${among("Css.inSpace", space, colorSpaces)} ${channels.map((channel) => finite("Css.inSpace", channel)).join(" ")}`;

  const a =
    alpha === undefined ? undefined : taking("Css.inSpace", ["number"], alpha, { min: 0, max: 1 });

  const made =
    a === undefined
      ? value<"color", ReadsOf<A>>("color", [text + ")"])
      : value<"color", ReadsOf<A>>("color", [text + "/", ...wholeOf(a), ")"], [a]);

  // SAFETY: Alpha records the supplied channel for type checks only.
  return made as typeof made & Alpha<A>;
};

// A relative color in a polar space reads its origin's hue, which engines give a grey apart.
const relatives = {
  rgb: ["r", "g", "b"],
  lab: ["l", "a", "b"],
  oklab: ["l", "a", "b"],
} as const;

/** The color functions a relative color is written in: rectangular ones. */
export type RelativeSpace = keyof typeof relatives;

const isRelative = (space: string): space is RelativeSpace => Object.hasOwn(relatives, space);

/**
 * What a relative color changes: a function for each channel of the space, and for `alpha`.
 * Each is given the channel of the color it starts from, as a number to compute with.
 */
export type Channels<
  S extends RelativeSpace,
  R extends string = string,
  A extends In["number"] = In["number"],
> = {
  readonly [C in (typeof relatives)[S][number] | "alpha"]?: (
    channel: Value<"number", never>,
  ) => (C extends "alpha" ? A : In["number"]) & (Value<"number", R> | number);
};

type RelativeAlpha<C, A> = [A] extends [never]
  ? C extends Alpha<infer Own>
    ? Alpha<Own>
    : C extends "transparent"
      ? Alpha<0>
      : unknown
  : Alpha<A>;

/**
 * A color made from another, channel by channel: `oklab(from <color> calc(l * 0.9) a b)`. A
 * channel left out is the color's own. The space is rgb, lab or oklab.
 *
 * ```ts
 * Css.from(color.accent, "oklab", { l: (l) => Css.times(l, 0.9), alpha: () => 0.5 })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const from = <
  C extends In["color"],
  const S extends RelativeSpace,
  const A extends In["number"] = never,
>(
  color: C & Printed<"Css.from", C>,
  space: S,
  channels: Channels<S, string, A>,
): Value<"color", ReadsOf<C>> & RelativeAlpha<C, A> => {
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

  const made = value<"color", ReadsOf<C>>(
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

  // SAFETY: Without an alpha callback CSS preserves the origin's alpha.
  return made as typeof made & RelativeAlpha<C, A>;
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
  const B extends Fellows<A>,
  const C extends Fellows<A>,
>(
  least_: A & Printed<"Css.clamp", A>,
  preferred: B & Printed<"Css.clamp", B> & Zero<"Css.clamp", A, B>,
  most: C & Printed<"Css.clamp", C> & Zero<"Css.clamp", A, C>,
): Value<MathKind<A, A | B | C>, LeastReads<A | B | C>> & Least<A> & Most<C> => {
  const first = taking("Css.clamp", measures, least_);
  const all = [first, fellow("Css.clamp", first, preferred), fellow("Css.clamp", first, most)];

  // SAFETY: the bounds are in the type alone, where `Contrast.large` and a branch by the window
  // read them.
  return value(
    mathKind(all),
    call(
      "clamp",
      all.map((part) => part.tree),
    ),
    all,
    // `max(least, min(value, most))`: each of the three can be the one chosen.
    {
      held: [heldOf("calc()", mathKind(all))],
      terms: all,
      zoom: leastZoom(all),
    },
  ) as Value<MathKind<A, A | B | C>, LeastReads<A | B | C>> & Least<A> & Most<C>;
};

/**
 * The least bound `Css.clamp` and `Css.fluid` were given, as their type holds it: a text size of
 * one is large where its least is (`Contrast.large`).
 *
 * @since 0.1.0
 * @category models
 */
export interface Least<out L> {
  readonly "~Least": L;
}

/**
 * The largest bound `Css.clamp` and `Css.fluid` were given, as their type holds it: a text size
 * of one branched by the window is held within 2.5 times of the others by both its bounds.
 *
 * @since 0.1.0
 * @category models
 */
export interface Most<out M> {
  readonly "~Most": M;
}

// The bounds of `Css.fluid`: a length literal of a unit page zoom scales.
type FluidUnit = "px" | "rem" | "em" | "pt";

type FluidBound = `${number}${FluidUnit}`;

// The unit of a bound, and the sentence where the two bounds are of different units.
type UnitOf<B> = B extends `${string}rem`
  ? "rem"
  : B extends `${string}em`
    ? "em"
    : B extends `${string}px`
      ? "px"
      : B extends `${string}pt`
        ? "pt"
        : never;

type SameUnit<A, B> = [UnitOf<A>] extends [UnitOf<B>]
  ? [UnitOf<B>] extends [UnitOf<A>]
    ? unknown
    : Wrong<"Css.fluid takes its two bounds in one unit, as 1.5rem and 3.5rem">
  : Wrong<"Css.fluid takes its two bounds in one unit, as 1.5rem and 3.5rem">;

// The number of a bound, without its unit.
type Amount<B> = B extends `${infer N}rem`
  ? N
  : B extends `${infer N}em`
    ? N
    : B extends `${infer N}px`
      ? N
      : B extends `${infer N}pt`
        ? N
        : never;

type FluidHeld =
  "Css.fluid takes a largest bound of at most 2.5 times its least, and no less than it, and a least above 0, so zoom to 500% doubles the size at any width (WCAG 2.2 1.4.4). A wider range is two sizes under a width condition";

// What the run holds the bounds to, read from their literals (round c2: a ratio over 2.5, a max
// below the min and a min of 0 were taken by the types and refused when the module ran).
type FluidRatio<Min, Max> = [Amount<Min>, Amount<Max>] extends [
  infer M extends string,
  infer X extends string,
]
  ? Plain<M> extends true
    ? Plain<X> extends true
      ? CompareNumber<M, "0"> extends 1
        ? CompareNumber<X, M> extends -1
          ? Wrong<FluidHeld>
          : CompareNumber<Sum<X, X>, Sum<Sum<Sum<M, M>, Sum<M, M>>, M>> extends 1
            ? Wrong<FluidHeld>
            : unknown
        : Wrong<FluidHeld>
      : Wrong<FluidHeld>
    : Wrong<FluidHeld>
  : Wrong<FluidHeld>;

const fluidBound = /^(\d*\.?\d+)(px|rem|em|pt)$/;

/**
 * A text size that follows the window or a container between two bounds zoom scales:
 * `clamp(min, preferred, max)`, with `max` at most 2.5 times `min`. At a zoom of 500% the size is
 * then at least 5 times `min`, which is twice `max` and so twice the size at any width (WCAG 2.2
 * 1.4.4). `preferred` may be any length: `Css.plus("1rem", "3vw")`, a container's. It is the one
 * form a text size takes a length of the viewport or a container in (S10). The two bounds are
 * literals of one unit; their ratio is held when the module runs.
 *
 * ```ts
 * Look.make({ fontSize: Css.fluid("1.5rem", Css.plus("1rem", "3vw"), "3.5rem") })
 * ```
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const fluid = <
  const Min extends FluidBound,
  const P extends In["length"],
  const Max extends FluidBound,
>(
  min: Min & SameUnit<Min, Max>,
  preferred: P & Printed<"Css.fluid", P>,
  max: Max & FluidRatio<Min, Max>,
): Value<"length", Exclude<MathReads<P>, ZoomRead> | ZoomRead<"scaled">> &
  Least<Min> &
  Most<Max> => {
  const where = "Css.fluid";
  const least = Predicate.isString(min) ? fluidBound.exec(min) : null;
  const most = Predicate.isString(max) ? fluidBound.exec(max) : null;

  if (least === null || most === null || least[2] !== most[2]) {
    throw new InvalidValue({
      where,
      value: `${shown(min)} and ${shown(max)}`,
      takes:
        "It takes two bounds of one unit that zoom scales, px, rem, em or pt, as 1.5rem and 3.5rem.",
    });
  }

  const [low, high] = [Number(least[1]), Number(most[1])];

  if (!(low > 0) || high < low || high > 2.5 * low + 1e-9) {
    throw new InvalidValue({
      where,
      value: `${shown(min)} and ${shown(max)}`,
      takes:
        "Its largest bound is at most 2.5 times its least, and no less than it, so zoom to 500% doubles the size at any width (WCAG 2.2 1.4.4). A wider range is two sizes under a width condition.",
    });
  }

  const all = [
    taking(where, ["length"], min),
    taking(where, ["length"], preferred),
    taking(where, ["length"], max),
  ];

  // SAFETY: the least bound is in the type alone, where `Contrast.large` reads it.
  return value(
    "length",
    call(
      "clamp",
      all.map((part) => part.tree),
    ),
    all,
    // Scaled alone: the bounds scale, and the term between them is held to within 2.5 of each.
    { held: [heldOf("calc()", "length")], terms: all, zoom: ["scaled"] },
  ) as Value<"length", Exclude<MathReads<P>, ZoomRead> | ZoomRead<"scaled">> &
    Least<Min> &
    Most<Max>;
};

const single =
  <const Where extends string>(where: Where, name: string) =>
  <const A extends In[Measure]>(a: A & Printed<Where, A>): Value<MathKind<A, A>, MathReads<A>> => {
    const first = taking(where, measures, a);

    const kind = mathKind([first]);

    return value(kind, call(name, [first.tree]), [first], {
      held: [heldOf("calc()", kind)],
      terms: [first],
    });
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
  <const A extends In[Measure], const B extends Fellows<A>>(
    a: A & Printed<Where, A>,
    by: B & Printed<Where, B> & Zero<Where, A, B>,
  ): Value<MathKind<A, A | B>, MathReads<A | B>> => {
    const first = taking(where, measures, a);
    const second = fellow(where, first, by);

    const kind = mathKind([first, second]);

    return value(kind, call(name, [first.tree, second.tree]), [first, second], {
      held: [heldOf("calc()", kind)],
      terms: [first, second],
    });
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
 * A track of a grid that fits its content up to a limit: `fit-content(limit)`, for
 * `gridTemplateColumns` and the other keys of tracks, and inside `Css.tracks`. A track and no
 * length: the engines read it in a grid's tracks alone, and drop `width: fit-content(20rem)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const fitContent = <L extends In["length"]>(
  limit: L & Taken<"Css.fitContent", L, Over>,
): Value<"tracks", ReadsOf<L>> => {
  const most = taking("Css.fitContent", ["length"], limit, { min: 0 });

  // Held by the keys of tracks the step tried it in (test/engines.test.ts).
  return value("tracks", call("fit-content", [wholeOf(most)]), [most], {
    held: ["fit-content()"],
  });
};

// The sides of an anchor, each read on the axis of the inset that reads it.
const anchorSides = [
  ...(["inside", "outside", "start", "end"] as const),
  ...(["self-start", "self-end", "center"] as const),
];

// The physical sides and sizes of an anchor, with the flow-relative ones a look writes, as it
// writes `insetBlockStart` and not `top`: `anchor(start)` in `insetBlockStart` is the anchor's
// top in a horizontal writing mode.
const physicalSides = { top: "start", left: "start", bottom: "end", right: "end" } as const;

const physicalSizes = { width: "inline", height: "block" } as const;

type PhysicalSide = keyof typeof physicalSides;

type PhysicalSize = keyof typeof physicalSizes;

// The sentence for a physical side or size, or what is printed of any other.
type Flowing<Where extends string, S, Physical extends string, Flow extends string> = [S] extends [
  Physical,
]
  ? Wrong<`${Where}: "${S & string}" is physical. Write ${Flow}, which follows the flow, as an inset does`>
  : Printed<Where, S>;

const flowing = (
  where: string,
  given: string | Value<"percentage", string>,
  flows: Readonly<Record<string, string>>,
): void => {
  if (Predicate.isString(given) && Object.hasOwn(flows, given)) {
    throw new InvalidValue({
      where,
      value: shown(given),
      takes: `It is physical: write "${flows[given] ?? ""}", which follows the flow, as an inset does.`,
    });
  }
};

/** What `Css.anchor` and `Css.anchorSize` read besides: the anchor, and a length where there is none. */
export interface AnchorOptions<L extends In["length"] = In["length"]> {
  /** The anchor, made by `Css.anchorName`. Left out, it is the element's `positionAnchor`. */
  readonly of?: In["anchor"];
  readonly otherwise?: L;
}

const anchored = (where: string, options: AnchorOptions | undefined) => {
  const of = options?.of === undefined ? undefined : taking(where, ["anchor"], options.of);

  const otherwise =
    options?.otherwise === undefined ? undefined : taking(where, ["length"], options.otherwise);

  return { of, otherwise, reads: otherwise === undefined ? [] : [otherwise] };
};

/**
 * Where a side of an anchor is, for an inset of a positioned element: `anchor(--tip end, 0px)`.
 * A side is flow-relative: `"start"` in `insetBlockStart` is the anchor's top in a horizontal
 * writing mode, and `"top"` is refused, as the key `top` is.
 *
 * ```ts
 * Look.make({ insetBlockStart: Css.anchor("end", { of: Css.anchorName("tip") }) })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const anchor = <
  const S extends (typeof anchorSides)[number] | PhysicalSide | In["percentage"],
  L extends In["length"] = never,
>(
  side: S &
    Flowing<
      "Css.anchor",
      S,
      PhysicalSide,
      '"start" for the side the inset is on and "end" for the other'
    >,
  options?: AnchorOptions<L> & PrintedIn<"Css.anchor", L>,
): Value<"length", ReadsOf<L> | AnchorRead<"side">> => {
  flowing("Css.anchor", side, physicalSides);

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

const anchorSizes = ["block", "inline", "self-block", "self-inline"] as const;

/**
 * A size of an anchor, for a size, an inset or a margin of a positioned element:
 * `anchor-size(--tip inline, 0px)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const anchorSize = <
  const S extends (typeof anchorSizes)[number] | PhysicalSize,
  L extends In["length"] = never,
>(
  size: S & Flowing<"Css.anchorSize", S, PhysicalSize, '"inline" or "block"'>,
  options?: AnchorOptions<L> & PrintedIn<"Css.anchorSize", L>,
): Value<"length", ReadsOf<L> | AnchorRead<"size">> => {
  flowing("Css.anchorSize", size, physicalSizes);

  const { of, otherwise, reads } = anchored("Css.anchorSize", options);

  return value(
    "length",
    [
      "anchor-size(",
      ...(of === undefined ? [] : [...of.tree, " "]),
      among<string>("Css.anchorSize", size, anchorSizes),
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
  x: (Across | X | readonly [side: "left" | "right", offset: X]) & PrintedIn<"Css.position", X>,
  y: (Down | Y | readonly [side: "top" | "bottom", offset: Y]) & PrintedIn<"Css.position", Y>,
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
  <const To extends Toward, const S extends readonly [Stop, ...ReadonlyArray<Stop>]>(
    to: To & PrintedIn<Where, To>,
    ...along: S & { readonly [I in keyof S]: PrintedIn<Where, S[I]> }
  ): Value<"image", TowardReads<To> | StopReads<S[number]> | TintRead> => {
    const toward = towardOf(where, to);
    const stops = stopsOf(where, along);

    return value(
      "image",
      [`${name}(`, ...toward.tree, ...stops.flatMap((stop) => [",", ...stop.tree]), ")"],
      [toward, ...stops],
      { tinted: true },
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
  /** The color space the gradient's colors are mixed in. Left out, the browser's own. */
  readonly in?: Interpolation;
}

const radial =
  <const Where extends string>(where: Where, name: string) =>
  <
    const O extends RadialOptions | Stop,
    const S extends readonly [Stop, ...ReadonlyArray<Stop>] = readonly [Stop],
  >(
    given: O & OptionsFirst<Where, O, "figure" | "extent" | "at" | "in">,
    ...along: S & { readonly [I in keyof S]: PrintedIn<Where, S[I]> }
  ): Value<"image", ReadsOf<FieldOf<O, "at">> | StopReads<S[number]> | TintRead> => {
    const options = gradientOptions<RadialOptions>(where, given);

    fieldsOf(
      where,
      Object.keys(options),
      ["figure", "extent", "at", "in"],
      "A radial gradient has figure, extent, at and in.",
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

    const within = options.in === undefined ? "" : interpolated(where, options.in);
    const before = head !== "" || at !== undefined;

    return value(
      "image",
      [
        `${name}(${head}`,
        ...(at === undefined ? [] : [`${head === "" ? "" : " "}at `, ...at.tree]),
        within === "" ? "" : `${before ? " " : ""}${within}`,
        ...stops.flatMap((stop, index) => [
          index === 0 && !before && within === "" ? "" : ",",
          ...stop.tree,
        ]),
        ")",
      ],
      [...(at === undefined ? [] : [at]), ...stops],
      { tinted: true },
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
  /** The color space the gradient's colors are mixed in. Left out, the browser's own. */
  readonly in?: Interpolation;
}

// The options of a gradient, first: a stop given in their place is told so. The options are
// inferred whole, so that a stop is no options object whose `at` is a list's method.
type OptionsFirst<Where extends string, O, Fields extends string> = O extends
  | string
  | ReadonlyArray<unknown>
  | Value<Kind, string>
  ? Wrong<`${Where} takes its options first and the stops after them: {} where it has none`>
  : [Exclude<keyof O, Fields>] extends [never]
    ? unknown
    : Wrong<`${Where}: "${Exclude<keyof O, Fields> & string}" is no option of it`>;

type FieldOf<O, F extends string> = O extends { readonly [K in F]: infer V } ? V : never;

// The options object, or `InvalidValue` for a stop given in its place.
const gradientOptions = <O extends object>(where: string, options: O | Stop | AngleStop): O => {
  if (
    Predicate.isString(options) ||
    Array.isArray(options) ||
    Predicate.hasProperty(options, "tree")
  ) {
    throw new InvalidValue({
      where,
      value: "a stop",
      takes: "It takes its options first and the stops after them: {} where it has none.",
    });
  }

  // SAFETY: what is no text and no list is the options object the types give.
  return options as O;
};

const conic =
  <const Where extends string>(where: Where, name: string) =>
  <
    const O extends ConicOptions | AngleStop,
    const S extends readonly [AngleStop, AngleStop, ...ReadonlyArray<AngleStop>] = readonly [
      AngleStop,
      AngleStop,
    ],
  >(
    given: O & OptionsFirst<Where, O, "from" | "at" | "in"> & PrintedIn<Where, FieldOf<O, "from">>,
    ...along: S & { readonly [I in keyof S]: PrintedIn<Where, S[I]> }
  ): Value<
    "image",
    ReadsOf<FieldOf<O, "from"> | FieldOf<O, "at">> | StopReads<S[number]> | TintRead
  > => {
    const options = gradientOptions<ConicOptions>(where, given);

    fieldsOf(
      where,
      Object.keys(options),
      ["from", "at", "in"],
      "A conic gradient has from, at and in.",
    );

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

    const placed: Tree = [
      ...(turn === undefined ? [] : ["from ", ...wholeOf(turn)]),
      ...(at === undefined ? [] : [`${turn === undefined ? "" : " "}at `, ...at.tree]),
    ];

    const head: Tree =
      options.in === undefined
        ? placed
        : [...placed, `${placed.length === 0 ? "" : " "}${interpolated(where, options.in)}`];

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
      { tinted: true },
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
 * An option may name the type of its file, which a browser that cannot draw the type skips:
 * `[Css.url("a.avif"), "1x", "image/avif"]` is `url("a.avif") 1x type("image/avif")`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const imageSet = <const Os extends readonly [ImageOption, ...ReadonlyArray<ImageOption>]>(
  ...options: Os & { readonly [I in keyof Os]: Os[I] & Typed<Os[I]> }
): Value<"image", ReadsOf<Os[number][0]>> => {
  const all = options.map((option: ImageOption) => {
    const [image, density, type] = option;
    const drawn = taking("Css.imageSet", ["image", "url"], image);
    const at = taking("Css.imageSet", ["resolution"], density);

    return {
      tree: [
        ...drawn.tree,
        " ",
        ...at.tree,
        ...(type === undefined ? [] : [` type(${mime(type)})`]),
      ],
      reads: drawn.reads,
    };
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

/**
 * One image of `Css.imageSet`: the image, the density it is for, and the type of its file.
 *
 * @since 0.1.0
 * @category models
 */
export type ImageOption =
  | readonly [image: In["image"] | In["url"], density: In["resolution"]]
  | readonly [
      image: In["image"] | In["url"],
      density: In["resolution"],
      type: `${string}/${string}`,
    ];

// The type of a file, written out: a type and a subtype of lower-case letters, digits and `.+-`,
// the type led by a letter and the subtype by a letter or a digit, as the run's pattern has it.
type Typed<O> = O extends readonly [unknown, unknown, infer T extends string]
  ? string extends T
    ? Wrong<"the type of a file is written out: a text widened to string is read by no check">
    : T extends `${Lower}${infer Type}/${Lower | Digit}${infer Sub}`
      ? [Spelt<Type, MimeCharacter>, Spelt<Sub, MimeCharacter>] extends [true, true]
        ? unknown
        : Wrong<"the type of a file is a type and a subtype, in lower case: image/avif">
      : Wrong<"the type of a file is a type and a subtype, in lower case: image/avif">
  : unknown;

type MimeCharacter = Lower | Digit | "." | "+" | "-";

// The type of a file, quoted, or `InvalidValue`.
const mime = (type: string): string => {
  if (!Predicate.isString(type) || !/^[a-z][\da-z.+-]*\/[\da-z][\da-z.+-]*$/.test(type)) {
    throw new InvalidValue({
      where: "Css.imageSet",
      value: shown(type),
      takes: "The type of a file is a type and a subtype, in lower case: image/avif.",
    });
  }

  return quoted(type);
};

// The shares written as text, summed: each from 0% to 100%, as JavaScript prints its number, and
// all of them 100% or less. A share that is a value of a token is known to no build.
type Shares<Ls, Sum_ extends string = "0"> = Ls extends readonly [infer H, ...infer T]
  ? H extends readonly [unknown, `${infer N}%`]
    ? string extends N
      ? Wrong<"a share is written out: a text widened to string is read by no check">
      : N extends `-${string}`
        ? Wrong<`a share is 0% or more: "${N}%" is below`>
        : Plain<N> extends true
          ? Shares<T, Sum<Sum_, N>>
          : Wrong<`"${N}%" is no share as JavaScript prints its number`>
    : Shares<T, Sum_>
  : CompareNumber<Sum_, "100"> extends 1
    ? Wrong<`the shares come to ${Sum_}%: they come to 100% or less`>
    : unknown;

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
  ...layers: Ls & Shares<Ls>
): Value<"image", string> => {
  heldTo("Css.crossFade", "cross-fade()");

  const all = layers.map((layer) => {
    const drawn = taking("Css.crossFade", ["image", "url"], isShared(layer) ? layer[0] : layer);
    const share = isShared(layer) ? taking("Css.crossFade", ["percentage"], layer[1]) : undefined;

    return {
      tree: [...drawn.tree, ...(share === undefined ? [] : [" ", ...share.tree])],
      reads: drawn.reads,
    };
  });

  // A share is from 0% to 100%: a browser drops the image of one outside them.
  for (const layer of layers) {
    if (isShared(layer) && Predicate.isString(layer[1]) && layer[1].startsWith("-")) {
      throw new InvalidValue({
        where: "Css.crossFade",
        value: shown(layer[1]),
        takes: "A share is 0% or more.",
      });
    }
  }

  // The shares written as text are of one whole: a browser drops more than 100% of them. A
  // share that is a token or a calculation is known to no build.
  const shared = layers.reduce(
    (sum, layer) =>
      isShared(layer) && Predicate.isString(layer[1]) ? sum + Number.parseFloat(layer[1]) : sum,
    0,
  );

  if (shared > 100) {
    throw new InvalidValue({
      where: "Css.crossFade",
      value: `shares of ${shared}%`,
      takes: "The shares come to 100% or less.",
    });
  }

  return value(
    "image",
    call(
      "cross-fade",
      all.map((layer) => layer.tree),
    ),
    all,
    { held: ["cross-fade()"] },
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
export const linear = <
  const Ps extends readonly [
    number | readonly [number, In["percentage"]],
    number | readonly [number, In["percentage"]],
    ...ReadonlyArray<number | readonly [number, In["percentage"]]>,
  ],
>(
  ...points: Ps & { readonly [I in keyof Ps]: PrintedIn<"Css.linear", Ps[I]> }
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
export const steps = <const N extends number, const J extends (typeof jumps)[number] = "end">(
  count: N &
    Counted<N, "a count of steps is a whole number, 1 or more"> &
    (J extends "jump-none"
      ? N extends 1
        ? Wrong<"jump-none takes 2 steps or more">
        : unknown
      : unknown),
  jump?: J,
): Value<"easing", never> => {
  const jumped: (typeof jumps)[number] = jump ?? "end";

  // `jump-none` holds both ends, so it takes two steps or more.
  if (!(Number.isInteger(count) && count >= (jumped === "jump-none" ? 2 : 1))) {
    throw new InvalidValue({
      where: "Css.steps",
      value: shown(count),
      takes: "It takes a whole number of steps, 1 or more, and 2 or more with jump-none.",
    });
  }

  return value("easing", [`steps(${count},${among("Css.steps", jumped, jumps)})`]);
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

// What a step's lengths are held to beyond their kind: a perspective, `translateZ` and the third
// length of `translate3d` are no percentage, and a perspective is not below 0.
type StepOff<S> = S extends { readonly perspective: infer P }
  ? Off<P, FlatOver>
  : S extends { readonly translateZ: infer Z }
    ? Off<Z, Flat>
    : S extends { readonly translate3d: readonly [unknown, unknown, infer Z] }
      ? Off<Z, Flat>
      : never;

// The run's `StepOff`, by the function and the place of a value in it.
const stepRange = (name: keyof TransformSteps, index: number): Range | undefined =>
  name === "perspective"
    ? { min: 0, percent: false }
    : name === "translateZ" || (name === "translate3d" && index === 2)
      ? { percent: false }
      : undefined;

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
  ...steps_: Ss & {
    readonly [I in keyof Ss]: First<
      PrintedIn<"Css.transform", Ss[I]>,
      Said<"Css.transform", StepOff<Ss[I]>>
    >;
  }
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
      taking("Css.transform", [kinds[index] ?? "number"], arg, stepRange(name, index)),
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
  angle: A & Printed<"Css.turned", A>,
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
export const lines = <const Ns extends readonly [string, ...ReadonlyArray<string>]>(
  ...names: {
    readonly [I in keyof Ns]: Ns[I] extends "span"
      ? Wrong<'"span" is a keyword of a grid\'s lines, and no name of one'>
      : Ns[I] & Named<Ns[I]>;
  }
): Value<"tracks", never> => {
  // SAFETY: each name is the text written, or a sentence no value has.
  const all = names as ReadonlyArray<string>;

  if (all.length === 0) {
    throw new InvalidValue({
      where: "Css.lines",
      value: "no name",
      takes: "It takes a name or more.",
    });
  }

  for (const name of all) {
    // `[span]` is dropped: where a line is named, `span` counts lines.
    if (name === "span") {
      throw new InvalidValue({
        where: "Css.lines",
        value: shown(name),
        takes: "It takes the names of lines, and span is a keyword of a grid's lines.",
      });
    }
  }

  return value("tracks", [`[${all.map((name) => identOf("Css.lines", name)).join(" ")}]`]);
};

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
export const areas = <
  const Rs extends readonly [ReadonlyArray<string>, ...ReadonlyArray<ReadonlyArray<string>>],
>(
  ...rows: Rs & Areas<Rs>
): Value<"areas", never> => {
  const [first = []] = rows;

  if (first.length === 0 || rows.some((row) => row.length !== first.length)) {
    throw new InvalidValue({
      where: "Css.areas",
      value: `rows of ${rows.map((row) => row.length).join(", ")} cells`,
      takes: "Every row has the same number of cells, one or more.",
    });
  }

  // An area is a rectangle: a name whose cells are any other figure is a template a browser
  // drops.
  for (const name of new Set(rows.flat().filter((cell) => cell !== "."))) {
    const cells = rows.flatMap((row, y) =>
      row.flatMap((cell, x) => (cell === name ? [{ x, y }] : [])),
    );

    const xs = cells.map((cell) => cell.x);
    const ys = cells.map((cell) => cell.y);
    const across = Math.max(...xs) - Math.min(...xs) + 1;
    const down = Math.max(...ys) - Math.min(...ys) + 1;

    if (across * down !== cells.length) {
      throw new InvalidValue({
        where: "Css.areas",
        value: `the area ${shown(name)}`,
        takes: "The cells of an area are one rectangle.",
      });
    }
  }

  return value("areas", [
    rows
      .map((row) =>
        quoted(row.map((cell) => (cell === "." ? cell : cellOf("Css.areas", cell))).join(" ")),
      )
      .join(" "),
  ]);
};

// What the types say of the rows of `Css.areas`, as the run says it: each cell a name or `.`,
// every row as long as the first, and each area one rectangle.
type Areas<Rs extends ReadonlyArray<ReadonlyArray<string>>> = string extends Rs[number][number]
  ? Wrong<"a name of an area is written out: a text widened to string is read by no check">
  : Rs[0]["length"] extends 0
    ? Wrong<"every row has the same number of cells, one or more">
    : IsUnion<Rs[number]["length"]> extends true
      ? Wrong<"every row has the same number of cells, one or more">
      : [Unnamed<Exclude<Rs[number][number], ".">>] extends [never]
        ? [NoRectangle<Rs, Exclude<Rs[number][number], ".">>] extends [never]
          ? unknown
          : Wrong<`the cells of the area "${NoRectangle<Rs, Exclude<Rs[number][number], ".">> & string}" are no rectangle`>
        : Wrong<`"${Unnamed<Exclude<Rs[number][number], ".">> & string}" is no name of an area: letters, digits, - and _, no digit first, and no keyword of CSS`>;

type Unnamed<C> = C extends string ? (Cell<C> extends Wrong<string> ? C : never) : never;

// A row as a text: `x` for a cell of `N`, `.` for another.
type Mask<Row, N> = Row extends readonly [infer H, ...infer T]
  ? `${H extends N ? "x" : "."}${Mask<T, N>}`
  : "";

// The rows a text: `x` for a row with a cell of `N`.
type Rows<Rs, N> = Rs extends readonly [infer H, ...infer T]
  ? `${Mask<H, N> extends `${string}x${string}` ? "x" : "."}${Rows<T, N>}`
  : "";

// Whether the `x` of a text are apart: `x.x`.
type Apart<M> = M extends `${string}x.${string}x${string}` ? true : false;

// The names whose cells are no rectangle: in rows apart, apart in a row, or in other columns in
// two rows.
type NoRectangle<Rs, Names> = Names extends string
  ? Apart<Rows<Rs, Names>> extends true
    ? Names
    : Extract<RowMasks<Rs, Names>, `${string}x${string}`> extends infer M
      ? IsUnion<M> extends true
        ? Names
        : Apart<M> extends true
          ? Names
          : never
      : never
  : never;

type RowMasks<Rs, N> = Rs extends readonly [infer H, ...infer T]
  ? Mask<H, N> | RowMasks<T, N>
  : never;

// --- Outlines of shape() ----------------------------------------------------------------------------------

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
  radius?: R & Taken<"Css.circle", R, Over>,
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
  across: X & Taken<"Css.ellipse", X, Over>,
  down: Y & Taken<"Css.ellipse", Y, Over>,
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
  ...points: Ps & { readonly [I in keyof Ps]: PrintedIn<"Css.polygon", Ps[I]> }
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

// An edge is a length, or a word of `words`: `rect()` takes `auto` for an edge of the box. Where
// the last two are a size (`xywh()`), neither is below 0: a browser drops `xywh(0 0 -1px 1px)`.
const boxed =
  <const Where extends string, const E extends string, const Sized extends boolean>(
    where: Where,
    name: string,
    words: ReadonlyArray<E>,
    sized: Sized,
  ) =>
  <
    const S extends readonly [
      In["length"] | E,
      In["length"] | E,
      In["length"] | E,
      In["length"] | E,
    ],
  >(
    ...edges: S & {
      readonly [I in keyof S]: Taken<
        Where,
        S[I],
        Sized extends true ? (I extends "2" | "3" ? Over : Bounds) : Bounds
      >;
    }
  ): Value<"rect", ReadsOf<S[number]>> => {
    const all = edges.map((edge, index) =>
      read(
        where,
        sized && index >= 2
          ? { kinds: ["length"], words, range: { min: 0 } }
          : { kinds: ["length"], words },
        edge,
      ),
    );

    if (all.length !== 4) {
      throw new InvalidValue({ where, value: `${all.length} values`, takes: "It takes four." });
    }

    return value("rect", [`${name}(`, ...joined(all.map(wholeOf), " "), ")"], all);
  };

/**
 * A rectangle by where its four edges are, each from the top or the left of the box:
 * `rect(top right bottom left)`. An edge that is `auto` is the box's own edge on that side.
 *
 * @since 0.1.0
 * @category constructors
 */
export const rect = boxed("Css.rect", "rect", ["auto"], false);

/**
 * A rectangle by its corner and its size: `xywh(x y width height)`. The size is 0 or more.
 *
 * @since 0.1.0
 * @category constructors
 */
export const xywh = boxed("Css.xywh", "xywh", [], true);

/**
 * A shape by an SVG path: `path("M0 0 L10 10 Z")`. The path is quoted and escaped.
 *
 * @since 0.1.0
 * @category constructors
 */
export const path = <const D extends string>(
  data: D &
    WrittenOut<D, "the data of a path"> &
    (string extends D
      ? unknown
      : PathData<D> extends infer Read
        ? Read extends true
          ? unknown
          : Read extends "long"
            ? Wrong<"the data of a path is at most 32768 characters: the types read no more">
            : Read extends "large"
              ? Wrong<"a number of a path is below 1e308, in at most 308 digits before its point and with an exponent of at most 308: Firefox reads a number as a double and drops a path with a larger one">
              : Wrong<"this is no data of a path: it starts with a move, M or m, and each command has its numbers in full, apart by spaces or one comma">
        : never),
): Value<"path", never> => {
  if (!Predicate.isString(data)) {
    throw new InvalidValue({
      where: "Css.path",
      value: shown(data),
      takes: "It takes the data of an SVG path, which starts with a move: M or m.",
    });
  }

  const problem = pathProblem(data);

  if (problem !== undefined) {
    throw new InvalidValue({
      where: "Css.path",
      value: shown(data),
      takes: `It takes the data of an SVG path. ${problem}`,
    });
  }

  return value("path", [`path(${quoted(data)})`], [], { held: ["path()"] });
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
  angle: A & Printed<"Css.ray", A>,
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
  value("timeline", [`view(${axisOf("Css.view", axis) === "block" ? "" : axis})`]);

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
  offset?: L & Printed<"Css.range", L>,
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
export const attr = <const N extends string>(name: N & AttrName<N>, otherwise?: string): Attr =>
  // SAFETY: the brand is in the value's type alone, where `Css.content` asks for an alt.
  value("string", [
    `attr(${attrName("Css.attr", name)}${otherwise === undefined ? "" : `,${quoted(otherwise)}`})`,
  ]) as Attr;

/**
 * The text of an attribute `Css.attr` made: a screen reader reads it as it reads text, so content
 * of it says what it reads in its place.
 *
 * @since 0.1.0
 * @category models
 */
export interface Attr extends Value<"string", never> {
  readonly "~Attr": true;
}

// The name of an attribute, as the types and the run take it.
// A letter first, then letters, digits and hyphens: what the run's pattern takes.
type AttrName<N extends string> = WrittenOut<N, "the name of an attribute"> &
  (Overlong<N> extends true
    ? Wrong<"the name of an attribute is at most 256 characters">
    : N extends `${Lower}${infer Rest}`
      ? Spelt<Rest, Lower | Digit | "-"> extends true
        ? unknown
        : Wrong<"the name of an attribute is lower-case letters, digits and hyphens, a letter first">
      : Wrong<"the name of an attribute is lower-case letters, digits and hyphens, a letter first">);

const attrName = (where: string, name: string): string => {
  if (!Predicate.isString(name) || !/^[a-z][\da-z-]*$/.test(name)) {
    throw new InvalidValue({
      where,
      value: shown(name),
      takes: "It takes the name of an attribute, in lower-case letters, digits and hyphens.",
    });
  }

  return name;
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
  options: {
    readonly style?: In["ident"] | In["symbols"] | In["counterStyle"];
    readonly between?: string;
  } = {},
): Value<"string", never> => {
  const of = taking("Css.counter", ["ident"], name);

  // An option is a value or is left out: `undefined` is a second spelling of the second.
  for (const option of ["style", "between"] as const) {
    if (Object.hasOwn(options, option) && options[option] === undefined) {
      throw new InvalidValue({
        where: `Css.counter: ${option}`,
        value: "undefined",
        takes: "An option is a value, or is left out.",
      });
    }
  }

  // What a cast lets through is refused, as the types refuse it.
  if (options.between !== undefined && !Predicate.isString(options.between)) {
    throw new InvalidValue({
      where: "Css.counter",
      value: shown(options.between),
      takes: 'What is between the counters is text: { between: "." }.',
    });
  }

  const style =
    options.style === undefined
      ? undefined
      : taking("Css.counter", ["ident", "symbols", "counterStyle"], options.style);

  return value("string", [
    options.between === undefined ? "counter(" : "counters(",
    ...of.tree,
    ...(options.between === undefined ? [] : [`,${quoted(options.between)}`]),
    ...(style === undefined ? [] : [",", ...style.tree]),
    ")",
  ]);
};

/**
 * A counter that counts down, for `counterReset`: `reversed(step)`. Firefox alone reads it, and
 * the build's `engines` holds it there.
 *
 * @since 0.1.0
 * @category constructors
 */
export const reversed = (name: In["ident"]): Value<"reversed", never> =>
  value("reversed", ["reversed(", ...taking("Css.reversed", ["ident"], name).tree, ")"]);

// A slant written out, held to what the run holds it to: -90deg to 90deg.
// A slant: degrees as JavaScript prints a number, from -90 to 90. A turn or a radian is the same
// angle written a second way, and Chromium alone keeps `oblique 1turn`, which is 360deg: an
// angle no engine keeps written in degrees.
type Slanted<A extends string> = [Printed<"Css.oblique", A>] extends [Wrong<string>]
  ? Wrong<"a slant is an angle in degrees from -90deg to 90deg, as JavaScript prints its number">
  : A extends `${infer D}deg`
    ? [OutOfRangeText<D, "-90", "90">] extends [never]
      ? unknown
      : Wrong<"a slant is an angle in degrees from -90deg to 90deg, as JavaScript prints its number">
    : Wrong<"a slant is an angle in degrees from -90deg to 90deg, as JavaScript prints its number">;

const symbolTypes = ["cyclic", "numeric", "alphabetic", "symbolic", "fixed"] as const;

/**
 * A counter style written in place, for `listStyleType` and `Css.counter`:
 * `symbols(cyclic "*" "†")`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const symbols = <const T extends (typeof symbolTypes)[number]>(
  type: T,
  first: string,
  ...rest: T extends "numeric" | "alphabetic"
    ? readonly [string, ...ReadonlyArray<string>]
    : ReadonlyArray<string>
): Value<"symbols", never> => {
  // A number is written in a base, and a base has two digits or more: a browser drops the one.
  if ((type === "numeric" || type === "alphabetic") && rest.length === 0) {
    throw new InvalidValue({
      where: "Css.symbols",
      value: "one symbol",
      takes: `A ${type} system takes two symbols or more.`,
    });
  }

  return value("symbols", [
    `symbols(${among("Css.symbols", type, symbolTypes)} ${[first, ...rest].map((mark) => quoted(mark)).join(" ")})`,
  ]);
};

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
 * The characters of text a screen reader reads as nothing, as it reads a space, or passes over
 * beside a number: text of these alone is no generated text that says something.
 *
 * @since 0.1.0
 * @category models
 */
export type Quiet = " " | "." | "," | ":" | "(" | ")";

/**
 * Whether text is read as nothing: empty, or of `Quiet` characters alone.
 *
 * @since 0.1.0
 * @category models
 */
export type Unspoken<T extends string> = T extends ""
  ? true
  : T extends `${Quiet}${infer Rest}`
    ? Unspoken<Rest>
    : false;

// A piece of content a screen reader reads: text that says something, the text of an attribute,
// an image, a resource. A counter and a quotation mark are read as a list's number and a mark are.
type Spoken<P> = P extends { readonly "~Text": infer T extends string }
  ? Unspoken<T> extends true
    ? never
    : true
  : P extends Attr
    ? true
    : P extends Value<"image" | "url", string>
      ? true
      : never;

const spoken = (part: Read): boolean => {
  const [only] = part.tree;

  return (
    part.kind === "image" ||
    part.kind === "url" ||
    (part.kind === "string" &&
      part.tree.length === 1 &&
      Predicate.isString(only) &&
      ((only.startsWith('"') && !isUnspoken(only)) || only.startsWith("attr(")))
  );
};

/**
 * Generated content that draws glyphs: text, the text of an attribute, a counter or a quotation
 * mark. A `Surface.decor` holds none, in it or on it.
 *
 * @since 0.1.0
 * @category models
 */
export interface Glyphs {
  readonly "~strict-css/Css/glyphs": true;
}

// `Glyphs` where a piece of content draws glyphs, and `unknown` where none does: an image, a
// resource, empty text and a quotation mark left out draw none.
type GlyphsOf<P> = [Glyphed<P>] extends [never] ? unknown : Glyphs;

type Glyphed<P> = P extends { readonly "~Text": infer T extends string }
  ? T extends ""
    ? never
    : true
  : P extends Value<"image" | "url", string>
    ? never
    : P extends "no-open-quote" | "no-close-quote"
      ? never
      : true;

// What `Css.content` is told where a piece is read and no text is given in its place.
type Alt<P, O> = [Spoken<P>] extends [never]
  ? unknown
  : O extends { readonly alt: string }
    ? unknown
    : Wrong<'generated text is read by screen readers: give the text they read, Css.content(parts, { alt }), "" for none'>;

/**
 * Generated content of several pieces, for `content`, and the text a screen reader reads in its
 * place: `"(" counter(step) ")" / "step"`. A screen reader reads generated text, an image and a
 * resource (WCAG 2.2 1.1.1), so content that has one says what it reads in their place: `alt`,
 * `""` for nothing. The text of an attribute is read as text is. A counter, a quotation mark and
 * text of spaces and `. , : ( )` alone need none. Outside `::marker` the key `content` takes text
 * read as nothing, `"none"` and `"normal"`, and every other piece through this.
 *
 * ```ts
 * Css.content([Css.str("("), Css.counter(Css.ident("step")), Css.str(")")], { alt: "" })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const content = <
  const Ps extends readonly [ContentPart, ...ReadonlyArray<ContentPart>],
  const O extends { readonly alt?: string } = {},
>(
  parts: Ps & Alt<Ps[number], O>,
  options?: O,
): Value<"content", ReadsOf<Ps[number]>> & GlyphsOf<Ps[number]> => {
  const all = parts.map((part) =>
    read("Css.content", { kinds: ["string", "image", "url"], words: contentWords }, part),
  );

  // Text, an image and a resource are read by a screen reader: what it reads in their place is
  // said, `""` for nothing.
  if (options?.alt === undefined && all.some((part) => spoken(part))) {
    throw new InvalidValue({
      where: "Css.content",
      value: "content with text, an image or a resource and no alt",
      takes:
        'Generated text is read by screen readers: give the text they read, Css.content(parts, { alt }), "" for none.',
    });
  }

  if (all.length === 0) {
    throw new InvalidValue({
      where: "Css.content",
      value: "content with no piece",
      takes: 'Content has a piece: for none, the key takes "none".',
    });
  }

  // SAFETY: `Glyphs` is in the value's type alone, as `Str`'s text is, where a decor reads it.
  return value(
    "content",
    [
      ...joined(
        all.map((part) => part.tree),
        " ",
      ),
      ...(options?.alt === undefined ? [] : [`/${quoted(options.alt)}`]),
    ],
    all,
  ) as Value<"content", ReadsOf<Ps[number]>> & GlyphsOf<Ps[number]>;
};

/**
 * A character a quotation mark is written with that a screen reader does not read as a word: a
 * mark of quotation in any script, a space and `Quiet` punctuation.
 *
 * @since 0.1.0
 * @category models
 */
export type QuoteMark =
  | Quiet
  | "\u00a0"
  | "\u202f"
  | '"'
  | "'"
  | "«"
  | "»"
  | "‹"
  | "›"
  | "“"
  | "”"
  | "„"
  | "‟"
  | "‘"
  | "’"
  | "‚"
  | "‛"
  | "「"
  | "」"
  | "『"
  | "』";

// Whether text is quotation marks alone, which `open-quote` draws and a screen reader reads as
// punctuation, as `quoteMarks` reads it when the module runs.
type Marks<T extends string> = T extends ""
  ? true
  : T extends `${QuoteMark}${infer Rest}`
    ? Marks<Rest>
    : false;

type MarkPair<P> = P extends readonly [infer O extends string, infer C extends string]
  ? Marks<O> extends true
    ? Marks<C> extends true
      ? unknown
      : Wrong<`Css.quotes: "${C}" says something, which a screen reader reads at each quotation with nothing in its place: a quotation mark is punctuation, as "»"`>
    : Wrong<`Css.quotes: "${O}" says something, which a screen reader reads at each quotation with nothing in its place: a quotation mark is punctuation, as "«"`>
  : unknown;

// The characters of `QuoteMark`.
const quoteMarks = /^[ .,:()\u00a0\u202f"'«»‹›“”„‟‘’‚‛「」『』]*$/u;

/**
 * The quotation marks of an element, a pair for each depth: `Css.quotes(["«", "»"], ["‹", "›"])`.
 * A mark is `QuoteMark` characters alone: `open-quote` draws it as generated text, which a screen
 * reader reads with nothing in its place.
 *
 * @since 0.1.0
 * @category constructors
 */
export const quotes = <
  const F extends readonly [open: string, close: string],
  const D extends ReadonlyArray<readonly [open: string, close: string]> = readonly [],
>(
  first: F & MarkPair<F>,
  ...deeper: D & { readonly [I in keyof D]: MarkPair<D[I]> }
): Value<"quotes", never> =>
  value("quotes", [
    // SAFETY: each pair is the one written, or a sentence no pair has; each is read again.
    [first, ...(deeper as ReadonlyArray<unknown>)]
      .map((pair) => {
        if (
          !Array.isArray(pair) ||
          pair.length !== 2 ||
          !pair.every((mark) => Predicate.isString(mark))
        ) {
          throw new InvalidValue({
            where: "Css.quotes",
            value: shown(pair),
            takes: "A depth is two marks: the one that opens and the one that closes.",
          });
        }

        const spoken = pair.find((mark) => !quoteMarks.test(mark));

        if (spoken !== undefined) {
          throw new InvalidValue({
            where: "Css.quotes",
            value: shown(spoken),
            takes:
              'It says something, which a screen reader reads at each quotation with nothing in its place: a quotation mark is punctuation, as "«" and "»".',
          });
        }

        return pair.map((mark) => quoted(mark)).join(" ");
      })
      .join(" "),
  ]);

// Degrees as JavaScript prints a number: no exponent, no leading or trailing zero.
const slant = /^(-?(?:0|[1-9]\d*)(?:\.\d*[1-9])?)deg$/;

/**
 * A slanted face by its angle in degrees, for `fontStyle`: `oblique 14deg`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const oblique = <const A extends Dim<"deg">>(
  angle: A & Slanted<A>,
): Value<"slant", never> => {
  const degrees = Predicate.isString(angle) ? slant.exec(angle)?.[1] : undefined;

  if (degrees === undefined || !(Math.abs(Number(degrees)) <= 90)) {
    throw new InvalidValue({
      where: "Css.oblique",
      value: shown(angle),
      takes: "It takes an angle in degrees from -90deg to 90deg, as JavaScript prints its number.",
    });
  }

  return value("slant", ["oblique ", ...taking("Css.oblique", ["angle"], angle).tree]);
};

// The characters of ASCII a tag is written in: from the space to the tilde.
type Ascii =
  | (" " | "!" | '"' | "#" | "$" | "%" | "&" | "'" | "(" | ")" | "*" | "+" | "," | "-" | ".")
  | ("/" | Digit | ":" | ";" | "<" | "=" | ">" | "?" | "@" | "[" | "\\" | "]" | "^" | "_")
  | ("`" | "{" | "|" | "}" | "~" | Uppercase<Lower> | Lower);

type Lower =
  | ("a" | "b" | "c" | "d" | "e" | "f" | "g" | "h" | "i" | "j" | "k" | "l" | "m")
  | ("n" | "o" | "p" | "q" | "r" | "s" | "t" | "u" | "v" | "w" | "x" | "y" | "z");

type FourLetters<T extends string> = T extends `${infer A}${infer B}${infer C}${infer D}`
  ? [A, B, C, D] extends [Ascii, Ascii, Ascii, Ascii]
    ? unknown
    : Wrong<"a tag is four characters of ASCII">
  : Wrong<"a tag is four characters of ASCII">;

// A feature's setting: a whole number, 0 or more.
type Setting<N extends number> = N extends Checked
  ? Gate<N, "0", "", true, "a feature is set to a whole number, 0 or more">
  : number extends N
    ? Wrong<Computed>
    : `${N}` extends `-${string}` | `${string}.${string}` | `${string}e${string}`
      ? Wrong<"a feature is set to a whole number, 0 or more">
      : unknown;

// A place on an axis: any number but one widened, and one a stylesheet has.
type Finite<N extends number> = N extends Checked
  ? unknown
  : number extends N
    ? Wrong<Computed>
    : `${N}` extends "Infinity" | "-Infinity" | "NaN"
      ? Wrong<"a place on an axis is a finite number">
      : unknown;

const tagged = (where: string, tag: string): void => {
  if (!Predicate.isString(tag) || !/^[ -~]{4}$/.test(tag)) {
    throw new InvalidValue({
      where,
      value: shown(tag),
      takes: "A tag is four characters of ASCII.",
    });
  }
};

/**
 * A feature of a font by its four-letter tag, for `fontFeatureSettings`: `Css.feature("liga", 0)`
 * is `"liga" 0`. The setting is a whole number: 0 is off, 1 is on, and a larger one picks among
 * alternates.
 *
 * @since 0.1.0
 * @category constructors
 */
export const feature = <const T extends string, const S extends number = 1>(
  tag: T & WrittenOut<T, "a tag"> & FourLetters<T>,
  setting?: S & Setting<S>,
): Value<"feature", never> => {
  tagged("Css.feature", tag);

  // No engine reads a setting that is no whole number, or one below 0.
  if (setting !== undefined && !(Number.isInteger(setting) && setting >= 0 && setting < 1e21)) {
    throw new InvalidValue({
      where: "Css.feature",
      value: shown(setting),
      takes: "A feature is set to a whole number, 0 or more: 0 is off and 1 is on.",
    });
  }

  return value("feature", [`${quoted(tag)}${setting === undefined ? "" : ` ${setting}`}`]);
};

/**
 * An axis of a variable font by its four-letter tag, with the place on it, for
 * `fontVariationSettings`: `Css.axis("wght", 625)` is `"wght" 625`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const axis = <const T extends string, const P extends number>(
  tag: T & WrittenOut<T, "a tag"> & FourLetters<T>,
  place: P & Finite<P>,
): Value<"axis", never> => {
  tagged("Css.axis", tag);

  return value("axis", [`${quoted(tag)} ${finite("Css.axis", place)}`]);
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
 * An image a cursor is drawn from: the image alone, or with the point of it that is the
 * pointer's, across and down from its corner.
 *
 * @since 0.1.0
 * @category models
 */
export type CursorImage =
  | In["url"]
  | In["image"]
  | readonly [image: In["url"] | In["image"], x: number, y: number];

/**
 * A cursor drawn from images, each tried where the one before it cannot be drawn, and the
 * cursor shown where none can: `url("hand.svg"), url("hand.png") 4 4, pointer`.
 *
 * ```ts
 * Look.make({
 *   cursor: Css.cursor([Css.url("/hand.svg"), [Css.url("/hand.png"), 4, 4]], "pointer"),
 * })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const cursor = (
  images: readonly [CursorImage, ...ReadonlyArray<CursorImage>],
  otherwise: (typeof cursors)[number],
): Value<"cursor", never> => {
  if (!Array.isArray(images) || images.length === 0) {
    throw new InvalidValue({
      where: "Css.cursor",
      value: shown(images),
      takes: "It takes a list of one image or more, and then a cursor's keyword.",
    });
  }

  return value("cursor", [
    ...images.flatMap((image: CursorImage): Tree => {
      // SAFETY: an image with its point is the list of three written above; the image and the
      // two numbers are each read below.
      const [drawn, ...point] = (Array.isArray(image) ? image : [image]) as readonly [
        In["url"] | In["image"],
        ...ReadonlyArray<number>,
      ];

      if (point.length !== 0 && point.length !== 2) {
        throw new InvalidValue({
          where: "Css.cursor",
          value: shown(image),
          takes: "An image has no point, or one: [image, x, y].",
        });
      }

      return [
        ...taking("Css.cursor", ["url", "image"], drawn).tree,
        ...(point.length === 0
          ? []
          : [` ${point.map((part) => finite("Css.cursor", part)).join(" ")}`]),
        ",",
      ];
    }),
    among("Css.cursor", otherwise, cursors),
  ]);
};

// --- Values of a value's surroundings --------------------------------------------------------------

/**
 * A color with another alpha: `alpha(from <color> / 0.5)`, in the color's own space. The alpha
 * is a number from 0 to 1, or a function of the color's own alpha, given as a number to compute
 * with: `Css.alpha(palette.ink, (a) => Css.times(a, 0.5))`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const alpha = <C extends In["color"], const A extends In["number"]>(
  color: C & Printed<"Css.alpha", C>,
  alpha:
    | (A & UpToOne<A, "an alpha is a number from 0 to 1">)
    | ((own: Value<"number", never>) => A),
): Value<"color", ReadsOf<C | A>> & Alpha<A> => {
  const origin = taking("Css.alpha", ["color"], color);

  const given = Predicate.isFunction(alpha)
    ? taking("Css.alpha", ["number"], alpha(value("number", ["alpha"])))
    : taking("Css.alpha", ["number"], alpha, { min: 0, max: 1 });

  const made = value<"color", ReadsOf<C | A>>(
    "color",
    ["alpha(from ", ...origin.tree, "/", ...wholeOf(given), ")"],
    [origin, given],
  );

  // SAFETY: as in `factors`: the alpha is a phantom of the type.
  return made as typeof made & Alpha<A>;
};

/**
 * White or black, whichever contrasts more with a color: `contrast-color(<color>)`, for text
 * over a background of that color.
 *
 * @since 0.1.0
 * @category constructors
 */
export const contrastColor = <C extends In["color"]>(
  color: C & Printed<"Css.contrastColor", C>,
): Value<"color", ReadsOf<C>> => {
  const of = taking("Css.contrastColor", ["color"], color);

  return value("color", ["contrast-color(", ...of.tree, ")"], [of]);
};

/**
 * An image of one color, for a key that takes an image: `image(<color>)`, a layer of a
 * background or a mask of no size of its own.
 *
 * @since 0.1.0
 * @category constructors
 */
export const image = <C extends In["color"]>(
  color: C & Printed<"Css.image", C>,
): Value<"image", ReadsOf<C> | TintRead> => {
  const of = taking("Css.image", ["color"], color);

  return value("image", ["image(", ...of.tree, ")"], [of], { tinted: true });
};

/**
 * How far a value is from `start` to `end`, as a number: `progress(value, start, end)`, 0 at the
 * start and 1 at the end, held between them. The three are of one kind, the first's.
 *
 * ```ts
 * Look.make({ opacity: Css.progress("100vw", "20rem", "60rem") })
 * ```
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const progress = <
  const A extends In[Measure],
  const B extends Fellows<A>,
  const C extends Fellows<A>,
>(
  at: A & Printed<"Css.progress", A>,
  start: B & Printed<"Css.progress", B> & Zero<"Css.progress", A, B>,
  end: C & Printed<"Css.progress", C> & Zero<"Css.progress", A, C>,
): Value<"number", ReadsOf<A | B | C> | FixedIn<A | B | C>> => {
  const first = taking("Css.progress", measures, at);
  const all = [first, fellow("Css.progress", first, start), fellow("Css.progress", first, end)];

  return value(
    "number",
    call(
      "progress",
      all.map((part) => part.tree),
    ),
    all,
    // The engines read it in fewer keys of lengths and of percentages than of numbers. A share of
    // a length of the viewport or a container is a factor zoom does not double where it scales a
    // text (round c2 N34, N35).
    {
      zoom: all.some((part) => zoomOf(part).includes("fixed")) ? ["fixed"] : [],
      held: [
        all.some((part) => part.percent === true)
          ? "progress() of percentages"
          : first.kind === "length"
            ? "progress() of lengths"
            : "progress()",
      ],
    },
  );
};

/**
 * The element's place among its parent's children, from 1: `sibling-index()`. A whole number,
 * to compute with: `Css.times("40ms", Css.siblingIndex)` staggers the children's delays.
 *
 * @since 0.1.0
 * @category constructors
 */
export const siblingIndex: Value<"number", never> = value("number", ["sibling-index()"], [], {
  held: ["sibling-index()"],
});

/**
 * How many children the element's parent has, the element among them: `sibling-count()`. A
 * whole number, to compute with.
 *
 * @since 0.1.0
 * @category constructors
 */
export const siblingCount: Value<"number", never> = value("number", ["sibling-count()"], [], {
  held: ["sibling-count()"],
});

/**
 * A number the browser picks between two, for each element: `random(least, most)`, and with a
 * step, `random(least, most, step)`, one of the values a whole number of steps above the least.
 * The three are of one kind, the first's. Chromium and WebKit read it.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const random = <
  const A extends In[Measure],
  const B extends Fellows<A>,
  const S extends Fellows<A> = never,
>(
  least_: A & Printed<"Css.random", A>,
  most: B & Printed<"Css.random", B> & Zero<"Css.random", A, B>,
  step?: S & Printed<"Css.random", S> & Zero<"Css.random", A, S>,
): Value<MathKind<A, A | B | S>, LeastReads<A | B> | StepReads<S>> => {
  heldTo("Css.random", "random()");

  const first = taking("Css.random", measures, least_);

  const all = [
    first,
    fellow("Css.random", first, most),
    ...(step === undefined ? [] : [fellow("Css.random", first, step)]),
  ];

  const kind = mathKind(all);

  return value(
    kind,
    call(
      "random",
      all.map((part) => part.tree),
    ),
    all,
    // The step is no term. The value can be the least end, as `min()` can.
    { held: [heldOf("random()", kind)], terms: all.slice(0, 2), zoom: leastZoom(all.slice(0, 2)) },
  );
};

// The kinds a value of `Css.randomItem` and `Css.when` is of: one written as text, or the kind
// of a composed value. A list and a sequence are the key's to read.
const textKinds: ReadonlyArray<Kind> = ["number", "color", "time", "angle", "length"];

const kindTaken = (where: string, given: Written): Read => {
  const kind = isComposed(given) ? kindOf(given) : undefined;

  if (kind === "list" || kind === "seq") {
    throw new InvalidValue({
      where,
      value: `a ${kind}`,
      takes: "It takes one value: a list or a sequence is the key's to read.",
    });
  }

  return taking(where, kind === undefined ? textKinds : [kind], given);
};

/** What `Css.randomItem` and `Css.when` choose among: one value of a kind, as text or composed. */
type Single_ = In[Exclude<Kind, "list" | "seq">];

/**
 * One of several values the browser picks for each element: `random-item(auto, a, b)`. Each is
 * of one kind, the first's. WebKit alone reads it.
 *
 * @since 0.1.0
 * @category constructors
 */
export const randomItem = <
  const A extends Single_,
  const Bs extends readonly [In[KindOf<A>], ...ReadonlyArray<In[KindOf<A>]>],
>(
  first: A & Printed<"Css.randomItem", A>,
  ...rest: Bs & { readonly [I in keyof Bs]: Printed<"Css.randomItem", Bs[I]> }
): Value<ChoiceKind<A, A | Bs[number]>, MathReads<A | Bs[number]>> & Choices<A | Bs[number]> => {
  heldTo("Css.randomItem", "random-item()");

  const head = kindTaken("Css.randomItem", first);

  if (rest.length === 0) {
    throw new InvalidValue({
      where: "Css.randomItem",
      value: "one value",
      takes: "It takes two values or more to pick from.",
    });
  }

  const all = [
    head,
    ...rest.map((one) => taking("Css.randomItem", head.kind === undefined ? [] : [head.kind], one)),
  ];

  const made = value<ChoiceKind<A, A | Bs[number]>, MathReads<A | Bs[number]>>(
    choiceKind(all),
    call("random-item", [["auto"], ...all.map((part) => wholeOf(part))]),
    all,
    // Each value is held to the key that takes the pick, as one value of it is.
    { held: ["random-item()"], choices: [first, ...rest], terms: all },
  );

  // SAFETY: the choices are opaque as Value is: the key that takes the value reads them again.
  return made as typeof made & Choices<A | Bs[number]>;
};

/**
 * A mix of two values of one kind: `share` percent of `a` in `b`, as `Css.mix` mixes two colors:
 * `calc-mix(a 30%, b)`. WebKit alone reads it.
 *
 * @since 0.1.0
 * @category arithmetic
 */
export const calcMix = <
  const A extends In[Measure],
  const N extends number,
  const B extends Fellows<A>,
>(
  a: A & Printed<"Css.calcMix", A>,
  share: N & Share<N>,
  b: B & Printed<"Css.calcMix", B> & Zero<"Css.calcMix", A, B>,
): Value<MathKind<A, A | B>, MathReads<A | B>> => {
  heldTo("Css.calcMix", "calc-mix()");

  const first = taking("Css.calcMix", measures, a);
  const second = fellow("Css.calcMix", first, b);

  const kind = mathKind([first, second]);

  return value(
    kind,
    ["calc-mix(", ...first.tree, ` ${shareOf("Css.calcMix", share)}%,`, ...second.tree, ")"],
    [first, second],
    { held: [heldOf("calc-mix()", kind)], terms: [first, second] },
  );
};

// A share from 0 to 100 as CSS text, or `InvalidValue`.
const shareOf = (where: string, share: number): string => {
  if (!(share >= 0 && share <= 100)) {
    throw new InvalidValue({
      where,
      value: shown(share),
      takes: "The share is a number from 0 to 100.",
    });
  }

  return finite(where, share);
};

/**
 * An image a paint worklet draws, by the name it was registered under: `paint(checker)`. The
 * page registers the worklet with `CSS.paintWorklet.addModule`. Chromium alone reads it.
 *
 * @since 0.1.0
 * @category constructors
 */
export const paint = <const N extends string>(name: N & Named<N>): Value<"image", never> => {
  heldTo("Css.paint", "paint()");

  return value("image", [`paint(${identOf("Css.paint", name)})`], [], { held: ["paint()"] });
};

/**
 * An image with a filter applied to it, as `filter` applies one to an element:
 * `filter(url("a.png"), blur(2px))`. WebKit alone reads it.
 *
 * @since 0.1.0
 * @category constructors
 */
export const filterImage = <I extends In["image"] | In["url"], F extends In["filter"]>(
  image: I,
  applied: F,
): Value<"image", ReadsOf<I | F>> => {
  heldTo("Css.filterImage", "filter()");

  const drawn = taking("Css.filterImage", ["image", "url"], image);
  const steps = taking("Css.filterImage", ["filter"], applied);

  return value("image", ["filter(", ...drawn.tree, ",", ...steps.tree, ")"], [drawn, steps], {
    held: ["filter()"],
  });
};

const crossOrigins = ["anonymous", "use-credentials"] as const;

const referrerPolicies = [
  "no-referrer",
  "no-referrer-when-downgrade",
  "same-origin",
  "origin",
  "strict-origin",
  "origin-when-cross-origin",
  "strict-origin-when-cross-origin",
  "unsafe-url",
] as const;

/**
 * How the browser asks for the file of `Css.urlWith`: with credentials or none, with which
 * referrer, and checked against a hash of its content.
 *
 * @since 0.1.0
 * @category models
 */
export interface Request {
  readonly crossOrigin?: (typeof crossOrigins)[number];
  readonly referrerPolicy?: (typeof referrerPolicies)[number];
  /** A hash of the file, `sha384-` and its base64: Chromium alone reads it. */
  readonly integrity?: `sha${"256" | "384" | "512"}-${string}`;
}

/**
 * An image by its address, asked for as `request` says: `url("a.png" cross-origin(anonymous))`.
 * It is an image: an engine reads the request where an image is fetched, and drops it, or the
 * declaration, under a filter, a clip, a marker or a paint. Chromium and WebKit read it, and
 * Chromium alone reads `integrity`.
 *
 * ```ts
 * Look.make({ backgroundImage: Css.urlWith("https://cdn.test/a.png", { crossOrigin: "anonymous" }) })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const urlWith = <const H extends string, const Q extends Request>(
  href: H &
    WrittenOut<H, "an address"> &
    (H extends "" ? Wrong<"an address is not empty"> : unknown),
  request: Q & Requested<Q>,
): Value<"image", never> => {
  if (!Predicate.isString(href) || href === "") {
    throw new InvalidValue({
      where: "Css.urlWith",
      value: shown(href),
      takes: "It takes an address.",
    });
  }

  fieldsOf(
    "Css.urlWith",
    Object.keys(request),
    ["crossOrigin", "referrerPolicy", "integrity"],
    "A request has crossOrigin, referrerPolicy and integrity.",
  );

  const { crossOrigin, referrerPolicy, integrity } = request;

  const modifiers = [
    ...(crossOrigin === undefined
      ? []
      : [
          heldTo("Css.urlWith", "cross-origin()"),
          `cross-origin(${among("Css.urlWith", crossOrigin, crossOrigins)})`,
        ]),
    ...(integrity === undefined
      ? []
      : [heldTo("Css.urlWith", "integrity()"), `integrity(${hashOf(integrity)})`]),
    ...(referrerPolicy === undefined
      ? []
      : [
          heldTo("Css.urlWith", "referrer-policy()"),
          `referrer-policy(${among("Css.urlWith", referrerPolicy, referrerPolicies)})`,
        ]),
  ].filter(Predicate.isString);

  if (modifiers.length === 0) {
    throw new InvalidValue({
      where: "Css.urlWith",
      value: "a request of nothing",
      takes: "It takes crossOrigin, referrerPolicy or integrity: an address alone is Css.url.",
    });
  }

  return value("image", [`url(${quoted(href)} ${modifiers.join(" ")})`], [], {
    held: [
      ...(crossOrigin === undefined ? [] : ["cross-origin()" as const]),
      ...(integrity === undefined ? [] : ["integrity()" as const]),
      ...(referrerPolicy === undefined ? [] : ["referrer-policy()" as const]),
    ],
  });
};

// A request of something, and a hash in base64 where it has one: what the run's pattern takes.
type Requested<Q> = [keyof Q] extends [never]
  ? Wrong<"a request has crossOrigin, referrerPolicy or integrity: an address alone is Css.url">
  : [Exclude<keyof Q, keyof Request>] extends [never]
    ? RequestedHash<Q>
    : Wrong<"a request has crossOrigin, referrerPolicy and integrity, and nothing else">;

type RequestedHash<Q> = Q extends { readonly integrity: infer I extends string }
  ? string extends I
    ? Wrong<"the integrity is written out: a text widened to string is read by no check">
    : I extends `sha${"256" | "384" | "512"}-${infer Hash}`
      ? Base64<Hash>
      : Wrong<"the integrity is sha256-, sha384- or sha512- and the hash in base64">
  : unknown;

// A hash in base64: one character or more of its 64, then at most two `=`.
type Base64<H extends string> = H extends "" | `=${string}`
  ? Wrong<"the integrity is sha256-, sha384- or sha512- and the hash in base64">
  : Overlong<H> extends true
    ? Wrong<"the integrity is at most 256 characters">
    : Spelt<
          H extends `${infer Body}==` ? Body : H extends `${infer Body}=` ? Body : H,
          Lower | Uppercase<Lower> | Digit | "+" | "/"
        > extends true
      ? unknown
      : Wrong<"the integrity is sha256-, sha384- or sha512- and the hash in base64">;

// A hash of a file as `integrity()` reads it, quoted, or `InvalidValue`.
const hashOf = (hash: string): string => {
  if (!Predicate.isString(hash) || !/^sha(?:256|384|512)-[\d+/A-Za-z]+={0,2}$/.test(hash)) {
    throw new InvalidValue({
      where: "Css.urlWith",
      value: shown(hash),
      takes: "The integrity is sha256-, sha384- or sha512- and the hash in base64.",
    });
  }

  return quoted(hash);
};

const attrKinds = ["length", "number", "color", "angle", "time", "percentage"] as const;

const attrTypes = {
  length: "<length-percentage>",
  number: "<number>",
  color: "<color>",
  angle: "<angle>",
  time: "<time>",
  percentage: "<percentage>",
} as const;

/**
 * The value of an attribute of the element, read as a value of a kind: `attr(data-size
 * type(<length-percentage>), 1rem)`. An attribute that is no value of the kind reads as
 * `otherwise`, or makes the declaration the one the property inherits or starts at.
 *
 * ```ts
 * Look.make({ inlineSize: Css.attrAs("data-size", "length", "10rem") })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const attrAs = <
  const N extends string,
  const K extends keyof typeof attrTypes,
  const O extends In[K] = never,
>(
  name: N & AttrName<N>,
  kind: K,
  otherwise?: O & Printed<"Css.attrAs", O>,
): Value<K, MathReads<O> | ZoomRead<"fixed">> & Choices<O> => {
  const named = attrName("Css.attrAs", name);
  const type = among("Css.attrAs", kind, attrKinds);

  const fallback = otherwise === undefined ? undefined : taking("Css.attrAs", [type], otherwise);

  const made = value<K, MathReads<O> | ZoomRead<"fixed">>(
    type,
    [
      `attr(${named} type(${attrTypes[type]})`,
      ...(fallback === undefined ? [] : [",", ...wholeOf(fallback)]),
      ")",
    ],
    fallback === undefined ? [] : [fallback],
    // The fallback is held to the key that takes the value, as one value of it is, and the value
    // to the engines that read the type in the key (`keyedEngines` of internal/functions.ts).
    {
      choices: otherwise === undefined ? [] : [otherwise],
      held: [attrHeld(type)],
      terms: fallback === undefined ? [] : [fallback],
      // The attribute is the page's, and may be a length of the viewport: read as one zoom leaves
      // as it is (round c2 N24: data-size="1vw" drew 12.8 device px at 100% and at 500%).
      zoom: ["fixed"],
    },
  );

  // SAFETY: as `randomItem`.
  return made as typeof made & Choices<O>;
};

/**
 * A token's value on the element's parent, and not on the element itself: `inherit(--token,
 * otherwise)`, where the element sets the token for its children. `otherwise` is read where the
 * parent has none. WebKit alone reads it.
 *
 * @since 0.1.0
 * @category constructors
 */
export const inherit = <
  K extends Exclude<Kind, "list" | "seq">,
  R extends string,
  const O extends In[K] = never,
>(
  token: Value<K, R> & { readonly "~token": string },
  otherwise?: O & Printed<"Css.inherit", O>,
): Value<K, R | MathReads<O>> & Choices<O> => {
  heldTo("Css.inherit", "inherit()");

  const composed = isComposed(token) ? token : undefined;
  const [ref] = composed?.tree ?? [];

  if (
    composed === undefined ||
    composed.tree.length !== 1 ||
    ref === undefined ||
    Predicate.isString(ref) ||
    !Ref.$is("Var")(ref)
  ) {
    throw new InvalidValue({
      where: "Css.inherit",
      value: shown(token),
      takes: "It takes a token of Token.vars or Token.local.",
    });
  }

  const kind = kindOf(composed);

  const fallback = otherwise === undefined ? undefined : taking("Css.inherit", [kind], otherwise);

  const made = value<K, R | MathReads<O>>(
    kind,
    [
      "inherit(",
      Ref.Var({ id: ref.id, bare: true }),
      ...(fallback === undefined ? [] : [",", ...wholeOf(fallback)]),
      ")",
    ],
    [composed, ...(fallback === undefined ? [] : [fallback])],
    // The fallback is held to the key that takes the value, as one value of it is.
    {
      held: ["inherit()"],
      choices: otherwise === undefined ? [] : [otherwise],
      terms: fallback === undefined ? [] : [fallback],
    },
  );

  // SAFETY: as `randomItem`.
  return made as typeof made & Choices<O>;
};

// A tree that is a bare 0, as a length: `0px`.
const unitOf = (tree: Tree): Tree => (tree.length === 1 && tree[0] === "0" ? ["0px"] : tree);

const sizeBases = ["auto", "min-content", "max-content", "fit-content", "stretch", "any"] as const;

/**
 * What `Css.calcSize` computes from: an intrinsic size, `any`, a length, or another size it made.
 *
 * @since 0.1.0
 * @category models
 */
export type SizeBasis = (typeof sizeBases)[number] | In["length"] | In["size"] | In["autoSize"];

// What `compute` is given: the size of the basis, or for `any` nothing, since `any` has no size.
type SizeOf<B> = B extends "any"
  ? Wrong<"calc-size(any, …) has no size to compute with: compute from a length alone">
  : Value<"length", never>;

/**
 * A size computed from an intrinsic one: `calc-size(auto, size * 2)`. `compute` is given the
 * size of `basis` as a length to compute with, and its length is the size. The basis is an
 * intrinsic size, `any` (a size of no basis: `compute` reads no size), a length or percentage,
 * or another size this made. A size of `auto`, and one computed from one, is taken where the key
 * takes `auto` (`inlineSize`, `minBlockSize`, `flexBasis`), and the other sizes by every size
 * and least and most size. It is how a size transitions to and from `auto`:
 * `Css.calcSize("auto", (size) => size)`. Chromium and WebKit read it, so a size that opens to
 * it opens to `auto` where neither does:
 *
 * ```ts
 * const grown = Css.calcSize("auto", (size) => size)
 *
 * Look.make({
 *   blockSize: {
 *     rest: "auto",
 *     [Cond.supports("blockSize", grown, { as: "grown" })]: { rest: 0, [open]: grown },
 *   },
 * })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const calcSize = <const B extends SizeBasis, const L extends In["length"]>(
  basis: B & Printed<"Css.calcSize", B>,
  compute: ((size: SizeOf<B>) => L) & Printed<"Css.calcSize", L>,
): Value<B extends "auto" | Value<"autoSize", string> ? "autoSize" : "size", ReadsOf<L | B>> => {
  heldTo("Css.calcSize", "calc-size()");

  const base = read(
    "Css.calcSize",
    { kinds: ["length", "size", "autoSize"], words: sizeBases },
    basis,
  );

  const none = base.tree.length === 1 && base.tree[0] === "any";
  // SAFETY: the size is a length; under `any` the types give no size, and the run refuses a
  // computation that reads it.
  const size = value<"length", never>("length", ["size"]) as SizeOf<B>;
  const made = taking("Css.calcSize", ["length"], compute(size));

  if (none && made.tree.includes("size")) {
    throw new InvalidValue({
      where: "Css.calcSize",
      value: "a size of any",
      takes: "calc-size(any, …) has no size to compute with: compute from a length alone.",
    });
  }

  const auto = base.kind === "autoSize" || (base.kind === undefined && base.tree[0] === "auto");

  return value(
    auto ? "autoSize" : "size",
    // The calculation is a sum of `calc-size()`'s own, written with no `calc()` of its own. A
    // length of 0 is written with its unit: no engine reads `calc-size(0, size)` or
    // `calc-size(auto, 0)`, where a bare 0 is a number.
    ["calc-size(", ...unitOf(wholeOf(base)), ",", ...unitOf(made.tree), ")"],
    [base, made],
    { held: ["calc-size()"] },
  );
};

const paletteWords = ["normal", "light", "dark"] as const;

/** A palette of `Css.paletteMix`: one `FontPalette.make` made, a keyword, or another mix. */
export type MixedPalette = In["palette"] | (typeof paletteWords)[number];

/**
 * `share` percent of palette `a` in palette `b`, each color mixed in `space`, as `Css.mix` mixes
 * two colors: `palette-mix(in oklab, light 30%, dark)`. Chromium and WebKit read it.
 *
 * @since 0.1.0
 * @category constructors
 */
export const paletteMix = <A extends MixedPalette, const N extends number, B extends MixedPalette>(
  a: A,
  share: N & Share<N>,
  b: B,
  space: Interpolation = "oklab",
): Value<"palette", ReadsOf<A | B>> => {
  heldTo("Css.paletteMix", "palette-mix()");

  const first = read("Css.paletteMix", { kinds: ["palette"], words: paletteWords }, a);
  const second = read("Css.paletteMix", { kinds: ["palette"], words: paletteWords }, b);
  const within = interpolated("Css.paletteMix", space);

  return value(
    "palette",
    [
      `palette-mix(${within},`,
      ...first.tree,
      ` ${shareOf("Css.paletteMix", share)}%,`,
      ...second.tree,
      ")",
    ],
    [first, second],
    { held: ["palette-mix()"] },
  );
};

const rangeLimits = ["standard", "no-limit", "constrained"] as const;

/** A limit of `Css.dynamicRangeLimitMix`: a keyword of `dynamicRangeLimit`, or another mix. */
export type RangeLimit = In["rangeLimit"] | (typeof rangeLimits)[number];

/**
 * A limit of how bright a high dynamic range is drawn between two: `share` percent of `a` and
 * the rest of `b`, `dynamic-range-limit-mix(standard 30%, no-limit 70%)`. Chromium alone reads
 * it.
 *
 * @since 0.1.0
 * @category constructors
 */
export const dynamicRangeLimitMix = <const N extends number>(
  a: RangeLimit,
  share: N & Share<N>,
  b: RangeLimit,
): Value<"rangeLimit", never> => {
  heldTo("Css.dynamicRangeLimitMix", "dynamic-range-limit-mix()");

  const where = "Css.dynamicRangeLimitMix";
  const first = read(where, { kinds: ["rangeLimit"], words: rangeLimits }, a);
  const second = read(where, { kinds: ["rangeLimit"], words: rangeLimits }, b);
  const own = shareOf(where, share);
  // The rest of 100, as a number of at most the share's decimals: `100 - 33.3` is 66.7.
  const decimals = own.split(".")[1]?.length ?? 0;
  const rest = finite(where, Number((100 - share).toFixed(decimals)));

  return value(
    "rangeLimit",
    ["dynamic-range-limit-mix(", ...first.tree, ` ${own}%,`, ...second.tree, ` ${rest}%)`],
    [first, second],
    { held: ["dynamic-range-limit-mix()"] },
  );
};

// --- Outlines of shape() ----------------------------------------------------------------------------------

/** A point of `Css.shape`: across and down from the box's corner. */
export type OutlinePoint = readonly [x: In["length"], y: In["length"]];

/** Where a command of `Css.shape` ends: at a point, or by an offset from where it starts. */
export type OutlineEnd =
  | { readonly to: OutlinePoint; readonly by?: never }
  | { readonly by: OutlinePoint; readonly to?: never };

/**
 * One command of `Css.shape`, as SVG's path has them: a move, a line, a line across or down, a
 * curve by one control point or two, a smooth curve that mirrors the control point before it, an
 * arc of an ellipse, and `"close"`, a line back to the start of the outline.
 *
 * @since 0.1.0
 * @category models
 */
export type OutlineCommand =
  | { readonly move: OutlineEnd }
  | { readonly line: OutlineEnd }
  | {
      readonly hline:
        | { readonly to: In["length"]; readonly by?: never }
        | { readonly by: In["length"]; readonly to?: never };
    }
  | {
      readonly vline:
        | { readonly to: In["length"]; readonly by?: never }
        | { readonly by: In["length"]; readonly to?: never };
    }
  | {
      readonly curve: OutlineEnd & {
        readonly with: OutlinePoint | readonly [first: OutlinePoint, second: OutlinePoint];
      };
    }
  | { readonly smooth: OutlineEnd & { readonly with?: OutlinePoint } }
  | {
      readonly arc: OutlineEnd & {
        /** The ellipse's radius, or its radius across and down. */
        readonly of: In["length"] | readonly [x: In["length"], y: In["length"]];
        readonly sweep?: "cw" | "ccw";
        readonly size?: "large" | "small";
        readonly rotate?: In["angle"];
      };
    }
  | "close";

// What the values inside a shape's commands read.
type ReadsIn<T> =
  T extends Value<Kind, infer R>
    ? R
    : T extends string | number
      ? never
      : T extends ReadonlyArray<infer I>
        ? ReadsIn<I>
        : T extends object
          ? { readonly [K in keyof T]-?: ReadsIn<T[K]> }[keyof T]
          : never;

const isPairOf = (
  given: In["length"] | readonly [In["length"], In["length"]],
): given is readonly [In["length"], In["length"]] => Array.isArray(given);

const commandKeys = ["move", "line", "hline", "vline", "curve", "smooth", "arc"] as const;

// A command is one key: an object of two is taken by each member of the union it is one of.
type OneCommand<C> = C extends string
  ? unknown
  : IsUnion<keyof C> extends true
    ? Wrong<"a command is one of move, line, hline, vline, curve, smooth and arc: one key">
    : unknown;

/**
 * An outline of lines, curves and arcs, for `clipPath`, `offsetPath` and `shapeOutside`:
 * `shape(from 0 0, line to 100% 0, …, close)`. Its points are lengths, so it scales with the
 * box where `Css.path` does not.
 *
 * ```ts
 * Css.shape(["0", "0"], [{ line: { to: ["100%", "0"] } }, { line: { to: ["50%", "100%"] } }, "close"])
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const shape = <
  const P extends OutlinePoint,
  const Cs extends readonly [OutlineCommand, ...ReadonlyArray<OutlineCommand>],
>(
  start: P & PrintedIn<"Css.shape", P>,
  commands: Cs & { readonly [I in keyof Cs]: OneCommand<Cs[I]> & PrintedIn<"Css.shape", Cs[I]> },
  fillRule?: "nonzero" | "evenodd",
): Value<"clip", ReadsIn<P | Cs>> => {
  const reads: Array<Read> = [];
  const where = "Css.shape";

  const length = (given: In["length"]): Tree => {
    const made = taking(where, ["length"], given);

    reads.push(made);

    // The whole tree: a token is a name the stylesheet's writer chooses, no text of the value.
    return wholeOf(made);
  };

  const point = (given: OutlinePoint): Tree => {
    if (!Array.isArray(given) || given.length !== 2) {
      throw new InvalidValue({ where, value: shown(given), takes: "A point is [x, y]." });
    }

    return [...length(given[0]), " ", ...length(given[1])];
  };

  const end = (given: OutlineEnd): Tree => {
    fieldsOf(
      where,
      Object.keys(given),
      ["to", "by", "with", "of", "sweep", "size", "rotate"],
      "A command has to or by, and with, of, sweep, size and rotate where it takes them.",
    );

    if ((given.to === undefined) === (given.by === undefined)) {
      throw new InvalidValue({
        where,
        value: shown(given),
        takes: "A command ends at a point, { to }, or by an offset, { by }: one of the two.",
      });
    }

    return given.to === undefined ? ["by ", ...point(given.by)] : ["to ", ...point(given.to)];
  };

  const along = (
    axis: "hline" | "vline",
    given:
      | { readonly to: In["length"]; readonly by?: never }
      | { readonly by: In["length"]; readonly to?: never },
  ): Tree => {
    if ((given.to === undefined) === (given.by === undefined)) {
      throw new InvalidValue({
        where,
        value: shown(given),
        takes: `A ${axis} ends at a length, { to }, or by one, { by }: one of the two.`,
      });
    }

    return given.to === undefined
      ? [`${axis} by `, ...length(given.by)]
      : [`${axis} to `, ...length(given.to)];
  };

  const curve = (given: Extract<OutlineCommand, { readonly curve: unknown }>["curve"]): Tree => {
    const control: ReadonlyArray<unknown> = Array.isArray(given.with) ? given.with : [];
    // SAFETY: two points are a list of two lists, one point a list of two lengths.
    const points = (Array.isArray(control[0]) ? control : [control]) as ReadonlyArray<OutlinePoint>;

    // A curve has one control point or two: `with a / b / c` is read by no engine.
    if (control.length === 0 || points.length > 2) {
      throw new InvalidValue({
        where,
        value: shown(given.with),
        takes: "A curve has one control point, [x, y], or two, [[x, y], [x, y]].",
      });
    }

    return ["curve ", ...end(given), " with ", ...joined(points.map(point), " / ")];
  };

  const arc = (given: Extract<OutlineCommand, { readonly arc: unknown }>["arc"]): Tree => {
    const { of, sweep, size, rotate } = given;
    const radii = isPairOf(of) ? [...length(of[0]), " ", ...length(of[1])] : length(of);
    const angle = rotate === undefined ? undefined : taking(where, ["angle"], rotate);

    if (angle !== undefined) reads.push(angle);

    return [
      "arc ",
      ...end(given),
      " of ",
      ...radii,
      ...(sweep === undefined ? [] : [` ${among(where, sweep, ["cw", "ccw"])}`]),
      ...(size === undefined ? [] : [` ${among(where, size, ["large", "small"])}`]),
      ...(angle === undefined ? [] : [" rotate ", ...wholeOf(angle)]),
    ];
  };

  const command = (given: OutlineCommand): Tree => {
    if (given === "close") return ["close"];

    const keys = Predicate.isObject(given) ? Object.keys(given) : [];
    const [key] = keys;

    if (keys.length !== 1 || !commandKeys.some((known) => known === key)) {
      throw new InvalidValue({
        where,
        value: shown(given),
        takes: `A command is "close", or one of ${commandKeys.join(", ")}.`,
      });
    }

    if ("move" in given) return ["move ", ...end(given.move)];

    if ("line" in given) return ["line ", ...end(given.line)];

    if ("hline" in given) return along("hline", given.hline);

    if ("vline" in given) return along("vline", given.vline);

    if ("curve" in given) return curve(given.curve);

    if ("smooth" in given) {
      const control = given.smooth.with;

      return [
        "smooth ",
        ...end(given.smooth),
        ...(control === undefined ? [] : [" with ", ...point(control)]),
      ];
    }

    return arc(given.arc);
  };

  if (!Array.isArray(commands) || commands.length === 0) {
    throw new InvalidValue({
      where,
      value: shown(commands),
      takes: "It takes a list of one command or more after the point it starts at.",
    });
  }

  const head: Tree = [
    `shape(${fillRule === undefined ? "" : `${among(where, fillRule, ["nonzero", "evenodd"])} `}from `,
    ...point(start),
  ];

  return value(
    "clip",
    [...head, ...commands.flatMap((one) => [",", ...command(one)]), ")"],
    reads,
    {
      // A fill rule is read in fewer keys: Firefox drops it in `offset-path`, where it says
      // nothing of a path.
      held: [fillRule === undefined ? "shape()" : "shape() with a fill rule"],
    },
  );
};

// --- Conditions inside a value ------------------------------------------------------------------

/** A test of `Css.when`: a condition of `Cond` of the page, or `Cond.ownToken`. */
export type WhenTest = `@${string}` | `!@${string}` | OwnToken;

// A condition `Css.when` tests: of the page, and no type of media, or the element's own token.
type Tested<C> = C extends OwnToken
  ? unknown
  : PageOf<C> extends true
    ? [Extract<Literals<C>, "@print" | "@screen" | "!@print" | "!@screen">] extends [never]
      ? Known<C>
      : Wrong<"if() asks of a feature of the page: a type of media is asked by a look's branch">
    : Wrong<"if() tests a condition of the page, what the browser reads, or the element's own token (Cond.ownToken): a state of the element is a branch of the look">;

/**
 * The tests of `if()` a value of `Css.when` asks, each as the conjunction it is asked under: a
 * branch of a look, or of another `Css.when`, it is set in holds each to what it holds there.
 *
 * @since 0.1.0
 * @category models
 */
export interface Asks<out T extends string> {
  readonly "~Tests": T;
}

// What a value asks under the branches of `Css.when`: each test, a test of a value in a branch
// under that branch's, and the tests of `otherwise`.
type AskedBy<Bs extends ReadonlyArray<unknown>, O> =
  | (Bs[number] extends infer B
      ? B extends readonly [infer C extends string, infer V]
        ? C | (V extends Asks<infer U> ? `${C}&${U}` : never)
        : never
      : never)
  | (O extends Asks<infer U> ? U : never);

/**
 * What a test `U` a value asks decides where the literals `L` around it hold: a sentence where it
 * never holds there or holds wherever they do, and `never` where it decides something.
 *
 * @since 0.1.0
 * @category models
 */
export type Undecided<L extends string, U> = U extends string
  ? [Exclude<Literals<U>, L>] extends [never]
    ? Wrong<`"${U}" holds wherever the branch around it does: the value where it does not is never the one`>
    : Consistent<L | Literals<U>> extends Wrong<infer S>
      ? Wrong<`"${U}" never holds where the branch around it does: ${S}`>
      : true extends OwnApart<Bare<L | Literals<U>>, Bare<L | Literals<U>>>
        ? Wrong<`"${U}" never holds where the branch around it does: the element's own token has two values, and an element one`>
        : never
  : never;

// A literal as text: a query of the element's own token is text with a brand.
type Bare<L> = L extends OwnToken<infer S> ? S : L;

// Whether two literals ask the element's own token for two values.
type OwnApart<A, L> = A extends `style(${infer N}=${string})`
  ? IsUnion<Extract<L, `style(${N}=${string})`>>
  : never;

// A value of a branch of `Css.when`, held to the branch's test `C`.
type Decides<C, V> =
  V extends Asks<infer U>
    ? [Undecided<Literals<C> & string, U>] extends [never]
      ? unknown
      : Undecided<Literals<C> & string, U>
    : unknown;

// The values of the branches: of the kind of `otherwise`, or anything where it is of none, which
// `otherwise` is then refused for with a sentence.
type Among<O> = [KindOf<O>] extends [never] ? unknown : In[KindOf<O>];

// A test asked by two branches: the second is never taken.
type AskedTwice<Bs> = Bs extends readonly [readonly [infer C, unknown], ...infer Rest]
  ? C extends {
      readonly [I in keyof Rest]: Rest[I] extends readonly [infer D, unknown] ? D : never;
    }[number]
    ? C
    : AskedTwice<Rest>
  : never;

/**
 * A value by a condition, inside the declaration: `if(media(width>=48rem): 2rem; else: 1rem)`.
 * Each branch is a condition and a value; the first whose condition holds is the value, and
 * `otherwise` where none does. A condition is one of `Cond` of the page (a query of the media,
 * `Cond.supports`) or the element's own token, `Cond.ownToken`: what the element computes, and
 * not a rule around it. The values are of one kind, `otherwise`'s. Chromium and WebKit read it.
 *
 * ```ts
 * Look.make({ paddingInlineStart: Css.when([[Cond.minWidth("48rem"), "2rem"]], "1rem") })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
// A color chosen by the system's color scheme: `Css.lightDark` is the color by scheme, as in a
// branch of a look.
// And a color under forced colors is the user's own, as in a branch of a look; a value of another
// kind with a color is none there or under the system's color scheme.
type WhenSchemed<C, V> = [
  Extract<Literals<C>, "@dark" | "!@dark" | "@forced-colors" | "!@forced-colors">,
] extends [never]
  ? unknown
  : V extends In["color"]
    ? [Extract<Literals<C>, "@dark" | "!@dark">] extends [never]
      ? Wrong<"a color under Cond.forcedColors is written by Forced.as(value, name), with one of the 13 system colors the user's palette sets, or left to the browser">
      : Wrong<"a color by color scheme is Css.lightDark(light, dark), which follows colorScheme as a region of the page sets it. Cond.dark follows the system's setting alone">
    : WhenTinted<V> extends true
      ? Wrong<"a value with a color is none under forced colors or the system's color scheme: under forced colors write a value with no color, and by scheme Css.lightDark(light, dark) inside it">
      : unknown;

// As `Look.Tinted`: a value of another kind that carries a color.
type WhenTinted<V> =
  V extends Value<"color", string>
    ? false
    : V extends Value<"shadow" | "textShadow", string>
      ? true
      : V extends Value<Kind, infer R>
        ? TintRead extends R
          ? true
          : false
        : false;

export const when = <
  const O,
  const Bs extends readonly [
    readonly [WhenTest, Among<O>],
    ...ReadonlyArray<readonly [WhenTest, Among<O>]>,
  ],
>(
  branches: Bs & {
    readonly [I in keyof Bs]: readonly [
      Bs[I][0] & Tested<Bs[I][0]>,
      Bs[I][1] &
        Printed<"Css.when", Bs[I][1]> &
        Decides<Bs[I][0], Bs[I][1]> &
        WhenSchemed<Bs[I][0], Bs[I][1]>,
    ];
  } & ([AskedTwice<Bs>] extends [never]
      ? unknown
      : Wrong<`the test "${AskedTwice<Bs> & string}" is asked by two branches: the first that holds is the value, so the second is never taken`>),
  otherwise: O &
    Printed<"Css.when", O> &
    ([O] extends [Single_]
      ? [KindOf<O>] extends [never]
        ? Wrong<"Css.when chooses among values of one kind, as a length or a color: a keyword is the value of a branch of the look">
        : unknown
      : Wrong<"Css.when chooses among values of one kind, as a length or a color: a keyword is the value of a branch of the look">),
): Value<ChoiceKind<O, O | Bs[number][1]>, MathReads<O | Bs[number][1]>> &
  Choices<O | Bs[number][1]> &
  Asks<AskedBy<Bs, O>> => {
  heldTo("Css.when", "if()");

  // SAFETY: the parameter's type is the value, or the sentence for one that is none; it is
  // read again here.
  const fallback = otherwise as Written;
  const last = kindTaken("Css.when", fallback);
  const kinds = last.kind === undefined ? [] : [last.kind];

  if (!Array.isArray(branches) || branches.length === 0) {
    throw new InvalidValue({
      where: "Css.when",
      value: shown(branches),
      takes: "It takes a list of one branch or more: [condition, value].",
    });
  }

  const each = branches.map((branch: readonly [string, Written]) => {
    const [cond, then] = branch;

    if (!Predicate.isString(cond)) {
      throw new InvalidValue({
        where: "Css.when",
        value: shown(cond),
        takes: "A branch's condition is one of Cond.",
      });
    }

    const lits = literals(cond);

    if (
      (last.kind === "color" || isTinted(then)) &&
      lits.some((one) => one === "@dark" || one === "!@dark")
    ) {
      throw new InvalidValue({
        where: "Css.when",
        value: `a color in the branch ${JSON.stringify(cond)}`,
        takes:
          "A color by color scheme is Css.lightDark(light, dark), which follows colorScheme as a region of the page sets it. Cond.dark follows the system's setting alone.",
      });
    }

    if (
      lits.some((literal) => literal === "@forced-colors" || literal === "!@forced-colors") &&
      (isTinted(then) || last.kind === "color")
    ) {
      throw new InvalidValue({
        where: "Css.when",
        value: `a color in the branch ${JSON.stringify(cond)}`,
        takes:
          "A color under Cond.forcedColors is written by Forced.as(value, name), with one of the 13 system colors the user's palette sets, or left to the browser.",
      });
    }

    return { cond, given: then, test: ifTestOf(cond), value: taking("Css.when", kinds, then) };
  });

  // A branch whose test an earlier one asks is never taken, and a value of `Css.when` in a branch
  // is held to the branch's test: a test it asks that never holds there, or holds wherever the
  // branch's does, decides nothing.
  for (const [index, one] of each.entries()) {
    if (each.slice(0, index).some((earlier) => earlier.cond === one.cond)) {
      throw new InvalidValue({
        where: "Css.when",
        value: `the test ${JSON.stringify(one.cond)} twice`,
        takes: "A branch's test is asked once: the first branch that holds is the value.",
      });
    }

    for (const test of isComposed(one.given) ? (one.given.tests ?? []) : []) {
      const said = undecided(literals(one.cond), test);

      if (said !== undefined) {
        throw new InvalidValue({
          where: "Css.when",
          value: `Css.when in the branch ${JSON.stringify(one.cond)}`,
          takes: `A test of if() decides something: ${said}.`,
        });
      }
    }
  }

  // What the value asks, each test under the branch it is asked in.
  const tests = [
    ...each.flatMap((one) => [
      one.cond,
      ...(isComposed(one.given) ? (one.given.tests ?? []) : []).map(
        (test) => `${one.cond}&${test}`,
      ),
    ]),
    ...(isComposed(fallback) ? (fallback.tests ?? []) : []),
  ];

  const made = value<ChoiceKind<O, O | Bs[number][1]>, MathReads<O | Bs[number][1]>>(
    choiceKind([...each.map((one) => one.value), last]),
    [
      "if(",
      ...each.flatMap((one) => [...one.test, ":", ...wholeOf(one.value), ";"]),
      "else:",
      ...wholeOf(last),
      ")",
    ],
    [...each.map((one) => one.value), last],
    // Each branch's value is held to the key that takes the value, as one value of it is.
    {
      held: ["if()"],
      choices: [...each.map((one) => one.given), fallback],
      tests,
      terms: [...each.map((one) => one.value), last],
    },
  );

  // SAFETY: as `randomItem`; the tests are opaque as Value is.
  return made as typeof made & Choices<O | Bs[number][1]> & Asks<AskedBy<Bs, O>>;
};
