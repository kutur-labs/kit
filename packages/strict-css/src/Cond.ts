/**
 * Conditions.
 *
 * A condition is a checked string literal, as every CSS value of the package is: a conjunction of
 * literals joined by `&` (`":hover&@hover"`), and its type is that text. So a condition is a
 * value a look names as a computed key, the way effect names `[TypeId]` and `[Equal.symbol]`:
 *
 * ```ts
 * const focused = Cond.focusVisible
 * const forced = Cond.forcedColors
 *
 * Look.make({
 *   outlineStyle: { rest: "none", [focused]: "solid", [forced]: "solid" },
 *   outlineWidth: { rest: "2px", [forced]: { rest: "1px", [focused]: "2px" } },
 * })
 * ```
 *
 * The branches of a property have no order. Where two hold at once the one that says more wins
 * (its literals contain the other's). Where neither says more the types refuse the property,
 * unless the two exclude each other, a third branch is exactly both, or they give one value.
 *
 * A style module imports this module.
 *
 * @since 0.1.0
 */

import type { Ident, In, Kind, Value } from "./Css.ts";
import type {
  ariaValues,
  fontFormats,
  fontTechs,
  implied,
  opposed,
  shadowNotes,
  shadowStates,
} from "./internal/cond.ts";
import type { CompareNumber, Plain, Product } from "./internal/decimal.ts";
import type { Cell } from "./internal/ident.ts";
import type { Far, Placeless, PlacedApart, Whole as WholeText } from "./internal/places.ts";
import type { Key, PropName, ValueOf } from "./internal/table.ts";
import type { Tree } from "./internal/value.ts";
import type { IsUnion, Name, Overlong, Wrong } from "./internal/wrong.ts";
import type { CheckedValue } from "./Look.ts";
import type { Facts as Facts_ } from "./Part.ts";

import * as Predicate from "effect/Predicate";

import { putSupports, supports as supported } from "./internal/cond.ts";
import { InvalidValue, shown } from "./internal/errors.ts";
import { cellOf } from "./internal/ident.ts";
import { markFrom, MarkTypeId } from "./internal/mark.ts";
import { madeVariable } from "./internal/registry.ts";
import { group, kebab, longhand } from "./internal/table.ts";
import { asWritten, isComposed, kindOf, read, Ref, refers, wholeOf } from "./internal/value.ts";

/**
 * Any condition: the text of a literal, or of several joined by `&`.
 *
 * @since 0.1.0
 * @category models
 */
export type Any = `:${string}` | `@${string}` | `[${string}` | `~${string}` | `!${string}`;

type PseudoAtom =
  | ":hover"
  | ":active"
  | ":focus"
  | ":focus-visible"
  | ":focus-within"
  | ":has(:focus-visible)"
  | ":visited"
  | ":link"
  | ":invalid"
  | ":nth-child(odd)"
  | ":nth-child(even)"
  | ":disabled"
  | ":checked"
  | ":placeholder-shown"
  | ":first-child"
  | ":last-child"
  | ":empty"
  | ":dir(rtl)"
  | ":dir(ltr)"
  | `:lang(${string})`
  | ":target"
  | ":valid"
  | ":user-invalid"
  | ":user-valid"
  | ":required"
  | ":optional"
  | ":read-only"
  | ":enabled"
  | ":indeterminate"
  | ":default"
  | ":in-range"
  | ":out-of-range"
  | ":any-link"
  | ":popover-open"
  | ":open"
  | ":modal"
  | ":fullscreen"
  | ":autofill"
  | ":only-child"
  | ":first-of-type"
  | ":last-of-type"
  | ":only-of-type"
  | ":defined"
  | ":playing"
  | ":paused"
  | ":seeking"
  | ":buffering"
  | ":stalled"
  | ":muted"
  | ":volume-locked"
  | ":picture-in-picture"
  | ":future"
  | ":past"
  | ":current"
  | ":heading"
  | `:heading(${string})`
  | ":interest-source"
  | ":interest-target"
  | ":navigation-source"
  | ":xr-overlay"
  | `:state(${string})`
  | ":target-current"
  | ":target-before"
  | ":target-after"
  | ":active-view-transition"
  | `:active-view-transition-type(${string})`
  | `:nth-${"" | "last-"}${"child" | "of-type"}(${number}n+${number})`
  | `:nth-${"" | "last-"}child(${number}n+${number} of ~${string})`;

type PageAtom =
  | "@reduced-motion"
  | "@forced-colors"
  | "@pointer-coarse"
  | "@hover"
  | "@dark"
  | "@print"
  | "@portrait"
  | "@pointer-fine"
  | "@any-pointer-coarse"
  | "@any-pointer-fine"
  | "@any-hover"
  | "@contrast-more"
  | "@contrast-less"
  | "@contrast-custom"
  | "@reduced-transparency"
  | "@inverted-colors"
  | "@gamut-srgb"
  | "@gamut-p3"
  | "@gamut-rec2020"
  | "@hdr"
  | "@scripting"
  | "@scripting-initial-only"
  | "@screen"
  | `@min-height:${number}${"rem" | "px"}`
  | "@starting-style"
  | `@min-width:${number}${"rem" | "px"}`
  | `@min-resolution:${number}dppx`
  | "@grid"
  | `@min-aspect-ratio:${string}`
  | `@min-color${"" | "-index"}:${string}`
  | `@min-monochrome:${string}`
  // A feature of one value of a few, and a font's technology or format: the value is held by
  // `Unsound`, so that the union a condition is held to has a member for each feature and not
  // for each value.
  | `@${string}=${string}`
  | `@selector(${string})`
  | `@font-${"tech" | "format"}:${string}`
  // The property is held to a key of a look by `Unsound`: written as a key here, the union had
  // a member for every key, and each literal of every branch was held to each.
  | `@supports:${string}:${string}`;

type AttrAtom = "[hidden]" | AriaAtom | `[data-${string}]`;

type AriaAtom = {
  readonly [N in keyof AriaValues]: `[aria-${N}=${AriaValues[N]}]`;
}[keyof AriaValues];

type MarkAtom =
  | `~${"within" | "beside" | "has"}(${string})`
  | `~min-${"inline" | "block"}-size(${string}):${string}`
  | `~min-aspect-ratio(${string}):${string}`
  | `~portrait(${string})`
  | `~${ScrollState}(${string})`
  | `~${ScrollState}(${string}):${string}`
  | `~scope(${string} to ${string})`
  | `~style(${string}:--${string}.${string}=${string})`;

/**
 * The features of a container's scroll state, and the values of each in the flow's terms.
 *
 * @since 0.1.0
 * @category models
 */
export interface ScrollValues {
  readonly stuck: "block-start" | "block-end" | "inline-start" | "inline-end";
  readonly snapped: "block" | "inline";
  readonly scrollable:
    | "block-start"
    | "block-end"
    | "inline-start"
    | "inline-end"
    | "block"
    | "inline";
  readonly scrolled:
    | "block-start"
    | "block-end"
    | "inline-start"
    | "inline-end"
    | "block"
    | "inline";
}

type ScrollState = keyof ScrollValues;

/**
 * A technology of a font an engine may read: what `@supports font-tech()` asks.
 *
 * @since 0.1.0
 * @category models
 */
export type FontTech = (typeof fontTechs)[number];

/**
 * A format of a font file an engine may read: what `@supports font-format()` asks.
 *
 * @since 0.1.0
 * @category models
 */
export type FontFormat = (typeof fontFormats)[number];

type Positive = PseudoAtom | PageAtom | AttrAtom | MarkAtom;

/**
 * One literal of a condition, as this module makes it: the closed set, and its negation. A
 * state is `[data-…]`, and a recipe holds it to its part's facts.
 *
 * @since 0.1.0
 * @category models
 */
export type Atom = Positive | `!${Positive}`;

/**
 * What is wrong with a condition, or `unknown`: each of its literals is one this module makes,
 * and a width or a density in it is one `Cond.minWidth` and `Cond.minResolution` take. A
 * condition is its text, so one typed by hand is held to what the constructors hold theirs to.
 *
 * @since 0.1.0
 * @category models
 */
export type Known<C> = [Exclude<Literals<C>, Atom>] extends [never]
  ? [Unsound<Literals<C>>] extends [never]
    ? unknown
    : Wrong<Unsound<Literals<C>>>
  : Wrong<`"${Exclude<Literals<C>, Atom> & string}" is no condition of Cond`>;

type Measured<L, W extends string> =
  Measure<W> extends Wrong<infer S> ? `"${L & string}": ${S}` : never;

// A literal with a number in it that the pattern of `Atom` takes and a browser does not, or that
// is one number written a second way: "@min-width:-5rem", "@min-width:48.0rem". And a property
// of `@supports` that is no key of a look, a value a feature does not have, a scope with no
// negation. Told apart by the literal's first character first: each literal of every branch of
// every look is held here, and most are states.
type Unsound<L> = L extends `${"" | "!"}:${string}`
  ? UnsoundState<L>
  : L extends `${"" | "!"}@${string}`
    ? UnsoundPage<L>
    : L extends `${"" | "!"}~${string}`
      ? UnsoundMark<L>
      : never;

type UnsoundState<L> = L extends `${"" | "!"}:nth-${string}(${infer A}n+${infer B} of ~${infer N})`
  ? [WholeText<A>, WholeText<B>] extends [true, true]
    ? Name<N, "a mark's name"> extends Wrong<string>
      ? `"${L}": "${N}" is no name of a mark`
      : never
    : `"${L}": a step and an offset are whole numbers, written as Cond.nth writes them: "3n+-1"`
  : L extends `${"" | "!"}:nth-${string}(${infer A}n+${infer B})`
    ? [WholeText<A>, WholeText<B>] extends [true, true]
      ? never
      : `"${L}": a step and an offset are whole numbers, written as Cond.nth writes them: "3n+-1"`
    : L extends `${"" | "!"}:${"state" | "active-view-transition-type"}(${infer N})`
      ? Cell<N> extends Wrong<infer S>
        ? `"${L}": ${S}`
        : never
      : L extends `${"" | "!"}:heading(${infer X})`
        ? LevelText<X> extends true
          ? never
          : `"${L}": the levels of a heading are 1 to 6, each once and in order, as Cond.headingLevel writes them: "1,3"`
        : never;

// The values of each feature of the page of one value of a few.
interface Discrete {
  readonly "overflow-block": "none" | "scroll" | "paged";
  readonly "overflow-inline": "none" | "scroll";
  readonly scan: "interlace" | "progressive";
  readonly update: "none" | "slow" | "fast";
  readonly "video-dynamic-range": "standard" | "high";
  readonly "display-mode": DisplayMode;
  readonly "device-posture": "continuous" | "folded";
}

type DisplayMode = "fullscreen" | "standalone" | "minimal-ui" | "browser" | "picture-in-picture";

type UnsoundPage<L> = L extends `${"" | "!"}@min-${infer F}:${infer V}`
  ? F extends "width" | "height"
    ? Measured<L, V>
    : F extends "resolution"
      ? V extends `${infer D}dppx`
        ? Plain<D> extends true
          ? D extends "0"
            ? `"${L}": a density is above 0`
            : never
          : `"${L}": a density is a plain decimal, written one way: "2dppx", "1.5dppx"`
        : never
      : F extends "aspect-ratio"
        ? Ratio<L, V>
        : Counts<V> extends true
          ? never
          : `"${L}": a number of bits or of colors is a whole number above 0`
  : L extends `${"" | "!"}@supports:${infer K}:${infer N}`
    ? K extends Key
      ? Word<N> extends true
        ? never
        : `"${L}": "${N}" is no name of Cond.supports: letters, digits, _ and -`
      : `"${L}": "${K}" is no key of a look`
    : L extends `${"" | "!"}@selector(${infer X})`
      ? X extends `${string} of ~${string}`
        ? `"${L}": an engine is asked of a pseudo-class with no mark`
        : X extends PseudoAtom
          ? UnsoundState<X>
          : `"${L}": "${X}" is no pseudo-class of Cond`
      : L extends `${"" | "!"}@font-${infer T}:${infer V}`
        ? V extends (T extends "tech" ? FontTech : FontFormat)
          ? never
          : `"${L}": "${V}" is no ${T extends "tech" ? "technology" : "format"} of a font an engine reads`
        : L extends `${"" | "!"}@${infer F}=${infer V}`
          ? F extends keyof Discrete
            ? V extends Discrete[F]
              ? never
              : `"${L}": ${F} is ${Discrete[F]}`
            : F extends `${"horizontal" | "vertical"}-viewport-segments`
              ? Counts<V> extends true
                ? never
                : `"${L}": a number of segments is a whole number above 0`
              : `"${L}": "${F}" is no feature of Cond`
          : never;

type UnsoundMark<L> = L extends `${"" | "!"}~min-${infer F}(${string}):${infer V}`
  ? F extends "aspect-ratio"
    ? Ratio<L, V>
    : Measured<L, V>
  : L extends `${"" | "!"}~${infer F extends ScrollState}(${string}):${infer V}`
    ? V extends ScrollValues[F]
      ? never
      : `"${L}": ${F} is at ${ScrollValues[F]}`
    : L extends `!~scope(${string}`
      ? `"${L}": a scope has no negation: Cond.not(Cond.within(limit)) is outside a mark`
      : L extends `~scope(${infer R} to ${infer M})`
        ? R extends M
          ? `"${L}": a scope's limit is another mark than its root`
          : Name<R, "a mark's name"> extends Wrong<string>
            ? `"${L}": "${R}" is no name of a mark`
            : Name<M, "a mark's name"> extends Wrong<string>
              ? `"${L}": "${M}" is no name of a mark`
              : never
        : L extends `${"" | "!"}~style(${string}:--${string}=${infer V})`
          ? Written<V> extends true
            ? never
            : `"${L}": a token's value in a query is written as text: letters, digits, #, %, +, . and -`
          : never;

// A count: a whole number above 0, written as JavaScript writes it.
type Counts<N extends string> = N extends `-${string}` | "0" ? false : WholeText<N>;

// A ratio of two counts, as `Cond.minAspectRatio` writes it: "16:9".
type Ratio<L extends string, R extends string> = R extends `${infer A}:${infer B}`
  ? [Counts<A>, Counts<B>] extends [true, true]
    ? never
    : `"${L}": a ratio is of two whole numbers above 0: Cond.minAspectRatio(16, 9)`
  : `"${L}": a ratio is of two whole numbers above 0: Cond.minAspectRatio(16, 9)`;

/**
 * The literals of a condition: `Literals<":hover&@hover">` is `":hover" | "@hover"`.
 *
 * @since 0.1.0
 * @category models
 */
export type Literals<C> = C extends `${infer Head}&${infer Tail}` ? Head | Literals<Tail> : C;

/**
 * The facts of a part a condition reads: `"anchor-hidden"`, `"side=top"`.
 *
 * @since 0.1.0
 * @category models
 */
export type Facts<C> = FactOf<Literals<C>>;

type FactOf<L> = L extends `!${infer X}` ? FactOf<X> : L extends `[data-${infer F}]` ? F : never;

/**
 * `true` where every literal is a condition of the page (media, `@supports`): the only kind a
 * token's default takes.
 *
 * @since 0.1.0
 * @category models
 */
export type Page<C> = [Literals<C>] extends [`@${string}` | `!@${string}`]
  ? [Extract<Literals<C>, "@starting-style" | "!@starting-style">] extends [never]
    ? true
    : false
  : false;

// What holds wherever a literal does, besides itself, and the states of which an element has
// one at most: the tables the run reads (internal/cond.ts), as types.
type Implied = typeof implied;

// A transition of a type is a transition, a scroll state at an edge is the state along its axis
// and the state at all, and an element in a scope is inside its root.
type Above<L> = L extends keyof Implied
  ? Implied[L][number]
  : L extends `:active-view-transition-type(${string})`
    ? ":active-view-transition"
    : L extends `~${infer F extends ScrollState}(${infer N}):${infer V}`
      ? V extends `${infer A}-${"start" | "end"}`
        ? F extends "stuck"
          ? `~${F}(${N})`
          : `~${F}(${N}):${A}` | `~${F}(${N})`
        : `~${F}(${N})`
      : L extends `~scope(${infer R} to ${string})`
        ? `~within(${R})`
        : never;

type Pair = (typeof opposed)[number];

type Opposite<L> = L extends unknown
  ? Extract<Pair, readonly [L, unknown]>[1] | Extract<Pair, readonly [unknown, L]>[0]
  : never;

// The name of a literal's pseudo-class, as the table of the states that shadow one names it.
type PseudoName<L> = L extends "[hidden]" ? "hidden" : L extends `:${infer N}` ? N : never;

type Shadowing = typeof shadowStates;

// The states that mean a pseudo-class of a name: none for one the table does not name.
type StatesOf<N> = N extends keyof Shadowing ? Shadowing[N][number] : never;

/**
 * The names of a part's states that shadow a literal: the states that mean its pseudo-class and
 * the one opposed to it, negated or not. `ShadowedBy<":enabled">` is `"enabled" | "disabled"`,
 * and `ShadowedBy<":read-only">` is `"read-only" | "readonly"`. A pseudo-class of interaction
 * (`:active`, `:hover`, `:focus-visible`) is shadowed by none: a part's state of that name means
 * what the part says. The run reads the same tables (`shadowedBy` in internal/cond.ts).
 *
 * @since 0.1.0
 * @category models
 */
export type ShadowedBy<L> = L extends `!${infer X}`
  ? StatesOf<PseudoName<X | Opposite<X>>>
  : StatesOf<PseudoName<L | Opposite<L>>>;

// What never holds where a literal does: its negation, the negation of what it implies, and
// the other of the two halves of a list.
type Without<L> = Negate<L | Above<L>> | Opposite<L | Above<L>>;

/** The negation of one literal. */
export type Negate<L> = L extends `!${infer X}` ? X : L extends string ? `!${L}` : never;

// A state, a feature of the page or a token of a container, and its one value.
type Valued<L> = L extends `[${infer N}=${infer V}]`
  ? readonly [N, V]
  : L extends `@${infer N}=${infer V}`
    ? readonly [`@${N}`, V]
    : L extends `~style(${infer N}=${infer V})`
      ? readonly [`~style(${N}`, V]
      : never;

/**
 * `true` where the two sets of literals never hold at once: one has a literal the other negates,
 * or they have two values of one state.
 *
 * @since 0.1.0
 * @category models
 */
export type Excludes<A, B> = [
  (Without<A> & (B | Above<B>)) | (Without<B> & (A | Above<A>)),
] extends [never]
  ? true extends (
      Valued<A> extends infer X
        ? X extends readonly [infer N, infer V]
          ? Extract<Valued<B>, readonly [N, string]> extends infer Y
            ? Y extends readonly [N, V]
              ? never
              : [Y] extends [never]
                ? never
                : true
            : never
          : never
        : never
    )
    ? true
    : true extends
          | Apart<A, B>
          | Apart<B, A>
          | PlacedApart<A, B>
          | Tongues<A, B>
          | HeadingsApart<A, B>
      ? true
      : false
  : true;

// The language a tag is of: its first subtag, in lower case. An element is in one language, and
// every engine matches a tag of a language only where the element's language is that language:
// `en` and `en-GB` can both hold, `en` and `fr` cannot. `en_US` is read as a dialect of `en`, as
// Firefox reads it.
type Tongue<T extends string> = Lowercase<
  T extends `${infer P}-${string}`
    ? P extends `${infer Q}_${string}`
      ? Q
      : P
    : T extends `${infer Q}_${string}`
      ? Q
      : T
>;

// `true` where two literals are in two languages.
type Tongues<A, B> = A extends `:lang(${infer TA})`
  ? B extends `:lang(${infer TB})`
    ? Tongue<TA> extends Tongue<TB>
      ? never
      : true
    : never
  : never;

// --- Headings, by their levels -------------------------------------------------------------------

// The levels after each: a list of levels is written in order, each once.
interface After {
  readonly "0": "1" | "2" | "3" | "4" | "5" | "6";
  readonly "1": "2" | "3" | "4" | "5" | "6";
  readonly "2": "3" | "4" | "5" | "6";
  readonly "3": "4" | "5" | "6";
  readonly "4": "5" | "6";
  readonly "5": "6";
  readonly "6": never;
}

// `true` where a text is levels of a heading, as `Cond.headingLevel` writes them: "1,3".
type LevelText<
  T extends string,
  Last extends keyof After = "0",
> = T extends `${infer H extends After[Last]},${infer R}`
  ? LevelText<R, H>
  : T extends After[Last]
    ? true
    : false;

type LevelsOf<T extends string> = T extends `${infer H},${infer R}` ? H | LevelsOf<R> : T;

// The levels a literal holds of: every level for `:heading`, the ones it lists for
// `:heading(1,3)`, and none for any other literal.
type Levels<L> = L extends ":heading"
  ? After["0"]
  : L extends `:heading(${infer X})`
    ? LevelsOf<X>
    : never;

// `true` where every level of one heading literal is a level of the other.
type Within<A, B> = [Levels<A>] extends [never]
  ? false
  : [Levels<B>] extends [never]
    ? false
    : [Levels<A>] extends [Levels<B>]
      ? true
      : false;

// `true` where two literals of a heading never hold at once: no level of one is of the other, or
// one is outside levels the other holds within.
type Headings<A, B> = A extends unknown
  ? B extends unknown
    ? A extends `!${infer NA}`
      ? Within<B, NA> extends true
        ? true
        : never
      : [Levels<A>] extends [never]
        ? never
        : [Levels<B>] extends [never]
          ? never
          : [Extract<Levels<A>, Levels<B>>] extends [never]
            ? true
            : never
    : never
  : never;

// A heading's literals apart, asked only where one is a heading's: most branches have none.
type HeadingsApart<A, B> = [Extract<A | B, `${"" | "!"}:heading${string}`>] extends [never]
  ? never
  : Headings<A, B> | Headings<B, A>;

// --- Widths, ordered ----------------------------------------------------------------------------

type Sized<W> = W extends `${infer N}rem`
  ? readonly [N, "rem"]
  : W extends `${infer N}px`
    ? readonly [N, "px"]
    : never;

/**
 * 1 where the first width is the larger, -1 where the second is, 0 where they are one width, and
 * `never` where they are of two units: those are not compared.
 *
 * @since 0.1.0
 * @category models
 */
export type CompareWidth<A, B> =
  Sized<A> extends readonly [infer AN extends string, infer U]
    ? Sized<B> extends readonly [infer BN extends string, U]
      ? CompareNumber<AN, BN>
      : never
    : never;

// `never` (two units) is neither.
type Is<X, N> = [X] extends [never] ? false : X extends N ? true : false;

// One literal holds wherever the other does: the same literal, a larger least width, a smaller
// most width.
type Implies<A, B> = [A] extends [B]
  ? true
  : [B] extends [Above<A>]
    ? true
    : A extends `!${infer NA}`
      ? B extends `!${infer NB}`
        ? [NA] extends [Above<NB>]
          ? true
          : NB extends `:heading${string}`
            ? Within<NB, NA>
            : Sized_<A, B>
        : false
      : A extends `:heading${string}`
        ? Within<A, B>
        : Sized_<A, B>;

// A least size, as what is measured and the size: of the viewport, or of a container. A least
// count of bits or of colors, and a least density, are ordered by their numbers as a width is:
// each is given here as a width in px, which `CompareWidth` reads.
type Least<L> = L extends `@min-width:${infer W}`
  ? readonly ["@min-width", W]
  : L extends `@min-height:${infer W}`
    ? readonly ["@min-height", W]
    : L extends `~min-${infer A extends "inline" | "block"}-size(${infer N}):${infer W}`
      ? readonly [`~min-${A}-size(${N})`, W]
      : L extends `@min-${infer F extends "color" | "color-index" | "monochrome"}:${infer N extends number}`
        ? readonly [`@min-${F}`, `${N}px`]
        : L extends `@min-resolution:${infer N}dppx`
          ? readonly ["@min-resolution", `${N}px`]
          : never;

type RatioOrder<A, B> = A extends `${infer H}:${infer X}:${infer Y}`
  ? H extends "@min-aspect-ratio" | `~min-aspect-ratio(${string})`
    ? B extends `${H}:${infer U}:${infer V}`
      ? Is<CompareNumber<Product<X, V>, Product<U, Y>>, 0 | 1>
      : false
    : false
  : false;

// `true` where both are least sizes of one thing measured and the first is the larger.
type Larger<A, B> = [Least<A>] extends [never]
  ? A extends `${"@" | "~"}min-aspect-ratio${string}`
    ? RatioOrder<A, B>
    : false
  : [Least<B>] extends [never]
    ? false
    : Least<A> extends readonly [infer H, infer WA]
      ? Least<B> extends readonly [H, infer WB]
        ? Is<CompareWidth<WA, WB>, 1>
        : false
      : false;

type Sized_<A, B> = A extends `!${infer NA}`
  ? B extends `!${infer NB}`
    ? Larger<NB, NA>
    : false
  : Larger<A, B>;

/**
 * The literals of `B` that the literals of `A` do not imply. `never` where a condition of `A`
 * says at least what one of `B` says.
 *
 * @since 0.1.0
 * @category models
 */
export type Unmet<A, B> = B extends unknown
  ? true extends (A extends unknown ? Implies<A, B> : never)
    ? never
    : B
  : never;

// At least one size and under another that is smaller.
type Apart<A, B> = A extends unknown
  ? B extends `!${infer NB}`
    ? Larger<A, NB> extends true
      ? true
      : never
    : never
  : never;

type Measure<W extends string> = [Sized<W>] extends [never]
  ? Wrong<"a width is in rem or px">
  : Sized<W> extends readonly [infer N extends string, string]
    ? Plain<N> extends true
      ? N extends "0"
        ? Wrong<"a width is above 0">
        : unknown
      : Wrong<'a width is a plain decimal with its unit, written one way: "48rem", "37.5rem"'>
    : Wrong<"a width is in rem or px">;

/**
 * What is wrong with a conjunction of these literals, or `unknown`.
 *
 * @since 0.1.0
 * @category models
 */
export type Consistent<L> = string extends L
  ? Wrong<"a condition is a literal: this one was widened to string">
  : Excludes<L, L> extends true
    ? Wrong<`this conjunction never holds: ${Shown<L>}`>
    : IsUnion<Extract<L, `~scope(${string}`>> extends true
      ? Wrong<"it is in two scopes: a branch is in one, and Cond.within reads another mark around it">
      : [Far<L>] extends [never]
        ? unknown
        : Wrong<`"${Far<L> & string}": a branch with two places among the children counted one way takes steps and offsets from -999 to 999, the numbers a type compares`>;

type Shown<L> = [Placeless<L>] extends [never]
  ? Shown_<L>
  : `"${Placeless<L> & string}" names no place among the children`;

type Shown_<L> = [Extract<L, Negate<L>>] extends [never]
  ? [Extract<L | Above<L>, Without<L>>] extends [never]
    ? true extends Apart<L, L>
      ? "it is at least one size and under a smaller one"
      : true extends PlacedApart<L, L>
        ? "it has two places among the children that no child is at both of"
        : true extends Tongues<L, L>
          ? "it is in two languages, and an element is in one"
          : true extends HeadingsApart<L, L>
            ? "no heading is at every level it names"
            : "it has two values of one state"
    : "it has two literals of which one never holds where the other does"
  : `it has "${Extract<L, Negate<L>> & string}" and its negation`;

// --- The closed set -----------------------------------------------------------------------------

/**
 * @since 0.1.0
 * @category conditions
 */
export const hover = ":hover" as const;

/**
 * @since 0.1.0
 * @category conditions
 */
export const active = ":active" as const;

/**
 * The element has the focus, however it got it. `focusVisible` holds only where the browser
 * shows a ring, and says more: of the two as branches of one property it is the one drawn.
 *
 * @since 0.1.0
 * @category conditions
 */
export const focus = ":focus" as const;

/**
 * A link the user has been to. A browser draws few properties for it: colors.
 *
 * @since 0.1.0
 * @category conditions
 */
export const visited = ":visited" as const;

/**
 * A link the user has not been to: `:link`. A link is this or `visited`, and never both;
 * `Cond.link` is either.
 *
 * @since 0.1.0
 * @category conditions
 */
export const unvisited = ":link" as const;

/**
 * A form control whose value its constraints refuse.
 *
 * @since 0.1.0
 * @category conditions
 */
export const invalid = ":invalid" as const;

/**
 * The first, third, fifth child of its parent. `odd` and `even` never hold together.
 *
 * @since 0.1.0
 * @category conditions
 */
export const odd = ":nth-child(odd)" as const;

/**
 * The second, fourth, sixth child of its parent.
 *
 * @since 0.1.0
 * @category conditions
 */
export const even = ":nth-child(even)" as const;

/**
 * @since 0.1.0
 * @category conditions
 */
export const focusVisible = ":focus-visible" as const;

/**
 * @since 0.1.0
 * @category conditions
 */
export const focusWithin = ":focus-within" as const;

/**
 * An element inside this one has the keyboard's focus ring: `:has(:focus-visible)`. A thumb that
 * holds a slider's `<input>` draws its ring by it. `focusWithin` also holds after a pointer's
 * press. It says more than `focusWithin`, and is no state a mark is read in: a browser reads no
 * `:has()` inside another.
 *
 * @since 0.1.0
 * @category conditions
 */
export const focusVisibleWithin = ":has(:focus-visible)" as const;

/**
 * @since 0.1.0
 * @category conditions
 */
export const disabled = ":disabled" as const;

/**
 * @since 0.1.0
 * @category conditions
 */
export const checked = ":checked" as const;

/**
 * @since 0.1.0
 * @category conditions
 */
export const placeholderShown = ":placeholder-shown" as const;

/**
 * @since 0.1.0
 * @category conditions
 */
export const first = ":first-child" as const;

/**
 * @since 0.1.0
 * @category conditions
 */
export const last = ":last-child" as const;

/**
 * @since 0.1.0
 * @category conditions
 */
export const empty = ":empty" as const;

/**
 * @since 0.1.0
 * @category conditions
 */
export const hidden = "[hidden]" as const;

/**
 * @since 0.1.0
 * @category conditions
 */
export const rtl = ":dir(rtl)" as const;

/**
 * The element's text runs left to right: `:dir(ltr)`. An element is `rtl` or `ltr`, never both.
 *
 * @since 0.1.0
 * @category conditions
 */
export const ltr = ":dir(ltr)" as const;

// A language as a selector reads it: an identifier of letters, digits, `-` and `_` that starts
// with a letter. Every engine reads any such tag, a tag of BCP 47 (`en-GB`), a private one (`x`),
// a grandfathered one (`i-klingon`) and one in an underscore (`en_US`); a tag matches the
// element's language as the engine compares the two.
type LangTag<T extends string> = string extends T
  ? Wrong<"a language tag is written out: a text widened to string is read by no check">
  : Overlong<T> extends true
    ? Wrong<"a language tag is at most 256 characters">
    : T extends `${infer First}${infer Rest}`
      ? Lowercase<First> extends AsciiLetter
        ? TagRest<Rest> extends true
          ? unknown
          : Wrong<`"${T}" is no language tag: letters, digits, - and _, a letter first`>
        : Wrong<`"${T}" is no language tag: letters, digits, - and _, a letter first`>
      : Wrong<"a language tag is one letter or more">;

type AsciiLetter =
  | ("a" | "b" | "c" | "d" | "e" | "f" | "g" | "h" | "i" | "j" | "k" | "l" | "m")
  | ("n" | "o" | "p" | "q" | "r" | "s" | "t" | "u" | "v" | "w" | "x" | "y" | "z");

type Digit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";

type TagRest<S extends string> = S extends `${infer C}${infer R}`
  ? Lowercase<C> extends AsciiLetter | Digit | "-" | "_"
    ? TagRest<R>
    : false
  : true;

/**
 * The element's content is in a language, or in a dialect of it: `:lang(en)` holds of `en-GB`
 * too. Every engine reads a tag of letters, digits, `-` and `_`; which elements one matches is the
 * engine's: `x` matches in Chromium and WebKit, `en_US` in WebKit alone.
 *
 * @since 0.1.0
 * @category conditions
 */
export const lang = <const T extends string>(tag: T & LangTag<T>): `:lang(${T})` =>
  // SAFETY: `tag` is `T`; the template of an intersection is not narrowed to the template of `T`.
  `:lang(${tag})` as `:lang(${T})`;

/**
 * @since 0.1.0
 * @category conditions
 */
export const reducedMotion = "@reduced-motion" as const;

/**
 * @since 0.1.0
 * @category conditions
 */
export const forcedColors = "@forced-colors" as const;

/**
 * @since 0.1.0
 * @category conditions
 */
export const coarse = "@pointer-coarse" as const;

/**
 * A pointer that can hover.
 *
 * @since 0.1.0
 * @category conditions
 */
export const hoverable = "@hover" as const;

type Width = `${number}rem` | `${number}px`;

// A width as `Measure` holds it, when the module runs: a plain decimal above 0, in rem or px.
const sized = <W extends string>(where: string, width: W): W => {
  if (!/^(?:0|[1-9]\d*)(?:\.\d*[1-9])?(?:rem|px)$/.test(width) || /^0(?:rem|px)$/.test(width)) {
    throw new InvalidValue({
      where,
      value: shown(width),
      takes:
        'A width is a plain decimal above 0 with its unit, rem or px, written one way: "48rem", "37.5rem".',
    });
  }

  return width;
};

/**
 * The element the page's address names: `:target`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const target = ":target" as const;

/**
 * A control whose value passes its constraints: `:valid`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const valid = ":valid" as const;

/**
 * A control its user has left with a value that fails its constraints: `:user-invalid`. `Cond.invalid` holds from the first draw.
 *
 * @since 0.1.0
 * @category conditions
 */
export const userInvalid = ":user-invalid" as const;

/**
 * A control its user has left with a value that passes its constraints: `:user-valid`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const userValid = ":user-valid" as const;

/**
 * A control that must have a value: `:required`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const required = ":required" as const;

/**
 * A control that may be left empty: `:optional`, an `<input>`, `<select>` or `<textarea>` that
 * is not required. `Cond.not(Cond.required)` is also every element that is no such control.
 *
 * @since 0.1.0
 * @category conditions
 */
export const optional = ":optional" as const;

/**
 * An element its user cannot edit: `:read-only`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const readOnly = ":read-only" as const;

/**
 * A control that is not disabled: `:enabled`. An element that is no control is neither.
 *
 * @since 0.1.0
 * @category conditions
 */
export const enabled = ":enabled" as const;

/**
 * A checkbox that is neither checked nor unchecked, and a progress bar with no value: `:indeterminate`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const indeterminate = ":indeterminate" as const;

/**
 * The control a form submits by default, and the option checked when the page loaded: `:default`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const defaultOption = ":default" as const;

/**
 * A control whose value is within its `min` and `max`: `:in-range`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const inRange = ":in-range" as const;

/**
 * A control whose value is outside its `min` and `max`: `:out-of-range`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const outOfRange = ":out-of-range" as const;

/**
 * A link, visited or not: `:any-link`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const link = ":any-link" as const;

/**
 * A popover that is shown: `:popover-open`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const popoverOpen = ":popover-open" as const;

/**
 * A `details`, a `dialog` or a `select` that is open: `:open`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const open = ":open" as const;

/**
 * A dialog opened as a modal: `:modal`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const modal = ":modal" as const;

/**
 * An element shown over the whole screen: `:fullscreen`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const fullscreen = ":fullscreen" as const;

/**
 * A control the browser filled in: `:autofill`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const autofill = ":autofill" as const;

/**
 * The one child of its parent: `:only-child`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const onlyChild = ":only-child" as const;

/**
 * The first child of its parent with its tag: `:first-of-type`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const firstOfType = ":first-of-type" as const;

/**
 * The last child of its parent with its tag: `:last-of-type`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const lastOfType = ":last-of-type" as const;

/**
 * The one child of its parent with its tag: `:only-of-type`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const onlyOfType = ":only-of-type" as const;

/**
 * An element the browser knows: a custom element once it is defined. `:defined`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const defined = ":defined" as const;

/**
 * A video or a sound that is playing: `:playing`. `Cond.not(Cond.playing)` is one that is paused.
 *
 * @since 0.1.0
 * @category conditions
 */
export const playing = ":playing" as const;

/**
 * A video or a sound that is paused: `:paused`. It and `Cond.playing` never hold at once. Every engine reads it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const paused = ":paused" as const;

/**
 * A video or a sound that is seeking a place in its media: `:seeking`. Every engine reads it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const seeking = ":seeking" as const;

/**
 * A video or a sound that cannot go on playing while it loads its media: `:buffering`. Every engine reads it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const buffering = ":buffering" as const;

/**
 * A video or a sound whose media has stopped coming while it loads: `:stalled`. Every engine reads it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const stalled = ":stalled" as const;

/**
 * A video or a sound that is muted: `:muted`. Every engine reads it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const muted = ":muted" as const;

/**
 * A video or a sound whose volume the page cannot change: `:volume-locked`. Every engine reads it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const volumeLocked = ":volume-locked" as const;

/**
 * A video shown in picture-in-picture: `:picture-in-picture`. Every engine reads it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const pictureInPicture = ":picture-in-picture" as const;

/**
 * An element read aloud after the one being read, as a caption of a video: `:future`. Chromium and WebKit read it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const future = ":future" as const;

/**
 * An element read aloud before the one being read, as a caption of a video: `:past`. Chromium and WebKit read it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const past = ":past" as const;

/**
 * The element being read aloud, or the caption being shown: `:current`. It is neither `:future`
 * nor `:past`. Chromium reads it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const current = ":current" as const;

/**
 * A heading, `<h1>` to `<h6>`: `:heading`. `Cond.headingLevel` is a heading of some levels.
 * WebKit reads it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const heading = ":heading" as const;

/**
 * A level of a heading, from 1 to 6.
 *
 * @since 0.1.0
 * @category models
 */
export type HeadingLevel = 1 | 2 | 3 | 4 | 5 | 6;

type LevelsWrong<L extends ReadonlyArray<number>> = L extends readonly []
  ? Wrong<"a heading has a level: give one or more">
  : LevelText<JoinedLevels<L>> extends true
    ? unknown
    : Wrong<"the levels of a heading are from 1 to 6, each once and in order: Cond.headingLevel(1, 3)">;

type JoinedLevels<L extends ReadonlyArray<number>> = L extends readonly [
  infer H extends number,
  ...infer R extends ReadonlyArray<number>,
]
  ? R extends readonly []
    ? `${H}`
    : `${H},${JoinedLevels<R>}`
  : string;

/**
 * A heading of one of these levels: `:heading(1,3)`, an `<h1>` or an `<h3>`. The levels are
 * from 1 to 6, each given once and in order, so one set of levels is written one way. Two
 * headings with no level in common never hold at once, and `Cond.headingLevel(1)` says more than
 * `Cond.headingLevel(1, 2)` and `Cond.heading`. WebKit reads it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const headingLevel = <
  const L extends readonly [HeadingLevel, ...ReadonlyArray<HeadingLevel>],
>(
  ...levels: L & LevelsWrong<L>
): `:heading(${JoinedLevels<L>})` => {
  const ordered = levels.every(
    (level, index) =>
      Number.isInteger(level) &&
      level >= 1 &&
      level <= 6 &&
      (index === 0 || level > (levels[index - 1] ?? 7)),
  );

  if (levels.length === 0 || !ordered) {
    throw new InvalidValue({
      where: "Cond.headingLevel",
      value: shown(levels),
      takes: "It takes levels of a heading from 1 to 6, each once and in order.",
    });
  }

  // SAFETY: the levels are `L`, joined as `JoinedLevels` joins them.
  return `:heading(${levels.join(",")})` as `:heading(${JoinedLevels<L>})`;
};

/**
 * An element that shows interest in another, and does now: a link or a button with
 * `interestfor`, hovered or focused for its delay. Chromium reads it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const interestSource = ":interest-source" as const;

/**
 * The element a link or a button with `interestfor` shows interest in, while it does. Chromium
 * reads it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const interestTarget = ":interest-target" as const;

/**
 * The element that started the navigation in progress, as a link that was followed:
 * `:navigation-source`. Chromium reads it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const navigationSource = ":navigation-source" as const;

/**
 * The element an immersive session shows over its scene: `:xr-overlay`. Chromium reads it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const xrOverlay = ":xr-overlay" as const;

type Whole<N extends number> = number extends N
  ? unknown
  : `${N}` extends `${string}.${string}` | `${string}e${string}`
    ? Wrong<"a step and an offset are whole numbers">
    : unknown;

type NthName = "nth-child" | "nth-last-child" | "nth-of-type" | "nth-last-of-type";

const placed = (name: NthName, step: number, offset: number): void => {
  if (!Number.isInteger(step) || !Number.isInteger(offset)) {
    throw new InvalidValue({
      where: `Cond.${name}`,
      value: shown(Number.isInteger(step) ? offset : step),
      takes: "A step and an offset are whole numbers.",
    });
  }
};

const nthOf =
  <const Name extends NthName>(name: Name) =>
  <const A extends number, const B extends number>(
    step: A & Whole<A>,
    offset: B & Whole<B>,
    // `:nth-of-type` counts among the children of a tag and takes no selector: a mark given
    // here would be dropped, so it is refused where the types do not run.
    ...more: readonly []
  ): `:${Name}(${A}n+${B})` => {
    if (more.length > 0) {
      throw new InvalidValue({
        where: `Cond.${name === "nth-of-type" ? "nthOfType" : "nthLastOfType"}`,
        value: shown(more),
        takes:
          "It takes a step and an offset: a place among the children of a tag is counted among all of them.",
      });
    }

    placed(name, step, offset);

    return `:${name}(${step}n+${offset})`;
  };

/**
 * A place counted among the children, or among those a mark names.
 *
 * @since 0.1.0
 * @category models
 */
export interface Counted<Name extends "nth-child" | "nth-last-child"> {
  <const A extends number, const B extends number>(
    step: A & Whole<A>,
    offset: B & Whole<B>,
  ): `:${Name}(${A}n+${B})`;
  <const A extends number, const B extends number, N extends string, S extends string>(
    step: A & Whole<A>,
    offset: B & Whole<B>,
    of: Mark<N, S>,
  ): `:${Name}(${A}n+${B} of ~${N})`;
}

const countedOf =
  <const Name extends "nth-child" | "nth-last-child">(name: Name): Counted<Name> =>
  (step: number, offset: number, of?: Mark<string, string>) => {
    placed(name, step, offset);

    // SAFETY: the overloads of `Counted` say which literal this is.
    return (
      of === undefined
        ? `:${name}(${step}n+${offset})`
        : `:${name}(${step}n+${offset} of ~${of[MarkTypeId]})`
    ) as never;
  };

/**
 * Every child of its parent whose place is `step * n + offset`, for n from 0 and places from 1:
 * `Cond.nth(3, 1)` is the first, the fourth, the seventh. `Cond.nth(0, 2)` is the second alone,
 * and `Cond.nth(-1, 3)` the first three. Given a mark, the places are counted among the
 * children that have it, and the element holds where it has the mark too:
 * `Cond.nth(2, 1, row)` is `:nth-child(2n+1 of .row)`, the odd rows of the marked ones.
 *
 * @since 0.1.0
 * @category conditions
 */
export const nth: Counted<"nth-child"> = countedOf("nth-child");

/**
 * As `Cond.nth`, counted from the last child: `Cond.nthLast(0, 1)` is the last.
 *
 * @since 0.1.0
 * @category conditions
 */
export const nthLast: Counted<"nth-last-child"> = countedOf("nth-last-child");

/**
 * As `Cond.nth`, counted among the children with the element's tag.
 *
 * @since 0.1.0
 * @category conditions
 */
export const nthOfType = nthOf("nth-of-type");

/**
 * As `Cond.nthOfType`, counted from the last.
 *
 * @since 0.1.0
 * @category conditions
 */
export const nthLastOfType = nthOf("nth-last-of-type");

/**
 * A custom element in a state it set on its `ElementInternals`: `:state(busy)`, where its script
 * ran `internals.states.add("busy")`. A name is letters, digits, `-` and `_`, no digit first and
 * no keyword of CSS, written as given, so the script's text is the stylesheet's. Every engine
 * reads it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const state = <const N extends string>(name: N & Cell<N>): `:state(${N})` =>
  // SAFETY: `name` is `N`; the template of an intersection is not narrowed to the template of `N`.
  `:state(${cellOf("Cond.state", name)})` as `:state(${N})`;

/**
 * The scroll marker of the item a scroller is scrolled to: `:target-current`. A marker is a
 * link of a group of markers (`scrollTargetGroup: "auto"`), or a `::scroll-marker`. Chromium
 * reads it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const targetCurrent = ":target-current" as const;

/**
 * A scroll marker before the current one: `:target-before`. Chromium reads it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const targetBefore = ":target-before" as const;

/**
 * A scroll marker after the current one: `:target-after`. Chromium reads it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const targetAfter = ":target-after" as const;

/**
 * The page is in a view transition: the root matches `:active-view-transition`, and the condition
 * holds of the root and of every element in it. Every engine reads it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const activeViewTransition = ":active-view-transition" as const;

/**
 * The page is in a view transition of this type: one of the `types` of `ViewTransition.make`, or
 * of `document.startViewTransition({ types })`. It holds of the root and of every element in it,
 * so a look drawn on `<html>` reads it under a key of `ViewTransition.pseudoElement`. A name is
 * letters, digits, `-` and `_`, no digit first and no keyword of CSS. Every engine reads it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const activeViewTransitionType = <const T extends string>(
  type: T & Cell<T>,
): `:active-view-transition-type(${T})` =>
  // SAFETY: `type` is `T`; the template of an intersection is not narrowed to the template of `T`.
  `:active-view-transition-type(${cellOf("Cond.activeViewTransitionType", type)})` as `:active-view-transition-type(${T})`;

/**
 * A viewport taller than it is wide: `@media (orientation: portrait)`. Landscape is `Cond.not(Cond.portrait)`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const portrait = "@portrait" as const;

/**
 * The main pointer is exact, as a mouse is: `@media (pointer: fine)`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const fine = "@pointer-fine" as const;

/**
 * Some pointer of the device is a finger: `@media (any-pointer: coarse)`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const anyCoarse = "@any-pointer-coarse" as const;

/**
 * Some pointer of the device is exact, as a mouse is: `@media (any-pointer: fine)`. A device
 * with no pointer is `Cond.and(Cond.not(Cond.anyCoarse), Cond.not(Cond.anyFine))`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const anyFine = "@any-pointer-fine" as const;

/**
 * Some pointer of the device can hover: `@media (any-hover: hover)`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const anyHoverable = "@any-hover" as const;

/**
 * The user asked for more contrast: `@media (prefers-contrast: more)`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const moreContrast = "@contrast-more" as const;

/**
 * The user asked for less contrast: `@media (prefers-contrast: less)`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const lessContrast = "@contrast-less" as const;

/**
 * The user asked for a contrast that is neither more nor less, as forced colors do:
 * `@media (prefers-contrast: custom)`. No preference is none of the three:
 * `Cond.and(Cond.not(Cond.moreContrast), Cond.not(Cond.lessContrast), Cond.not(Cond.customContrast))`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const customContrast = "@contrast-custom" as const;

/**
 * The user asked for less see-through surfaces: `@media (prefers-reduced-transparency: reduce)`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const reducedTransparency = "@reduced-transparency" as const;

/**
 * The system inverts every color: `@media (inverted-colors: inverted)`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const invertedColors = "@inverted-colors" as const;

/**
 * How the page is shown: `"standalone"`, installed in a window of its own; `"fullscreen"`;
 * `"minimal-ui"`; `"browser"`, in a tab; `"picture-in-picture"` (Chromium and Firefox). Two
 * values never hold at once: `@media (display-mode: standalone)`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const displayMode = <const V extends DisplayMode>(value: V): `@display-mode=${V}` =>
  `@display-mode=${value}`;

/**
 * How a foldable device is held: `"folded"`, or `"continuous"`, flat. Chromium and WebKit read
 * it: `@media (device-posture: folded)`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const devicePosture = <const V extends "continuous" | "folded">(
  value: V,
): `@device-posture=${V}` => `@device-posture=${value}`;

/**
 * The screen shows the colors of sRGB: `@media (color-gamut: srgb)`. A screen of a wider gamut
 * shows them too.
 *
 * @since 0.1.0
 * @category conditions
 */
export const srgbGamut = "@gamut-srgb" as const;

/**
 * The screen shows the colors of Display P3: `@media (color-gamut: p3)`. It shows sRGB's too.
 *
 * @since 0.1.0
 * @category conditions
 */
export const wideGamut = "@gamut-p3" as const;

/**
 * The screen shows the colors of Rec. 2020: `@media (color-gamut: rec2020)`. It shows Display
 * P3's and sRGB's too.
 *
 * @since 0.1.0
 * @category conditions
 */
export const rec2020Gamut = "@gamut-rec2020" as const;

/**
 * The screen shows a high dynamic range: `@media (dynamic-range: high)`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const highDynamicRange = "@hdr" as const;

/**
 * Scripts run on the page: `@media (scripting: enabled)`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const scripted = "@scripting" as const;

/**
 * Scripts run while the page loads and not after it, as on a printer:
 * `@media (scripting: initial-only)`. A page with no script at all is
 * `Cond.and(Cond.not(Cond.scripted), Cond.not(Cond.scriptedOnLoad))`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const scriptedOnLoad = "@scripting-initial-only" as const;

/**
 * The page is on a screen: `@media screen`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const screen = "@screen" as const;

/**
 * A viewport at least this tall: `@media (height >= …)`. Shorter is
 * `Cond.not(Cond.minHeight("40rem"))`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const minHeight = <const W extends Width>(height: W & Measure<W>): `@min-height:${W}` =>
  `@min-height:${sized("Cond.minHeight", height)}`;

/**
 * A viewport at least this wide. Narrower is `Cond.not(Cond.minWidth("48rem"))`. Two widths can
 * both hold and neither says more, so a property that names two nests one in the other.
 *
 * @since 0.1.0
 * @category conditions
 */
export const minWidth = <const W extends Width>(width: W & Measure<W>): `@min-width:${W}` =>
  `@min-width:${sized("Cond.minWidth", width)}`;

/**
 * The user asked for a dark page: `@media (prefers-color-scheme: dark)`. Light is
 * `Cond.not(Cond.dark)`. It follows the user's setting, not an element's `colorScheme`; a colour
 * takes `Css.lightDark`, which follows both. In an app of one scheme (the plugin's option
 * `schemes`) the build refuses a branch on it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const dark = "@dark" as const;

/**
 * The page is printed: `@media print`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const print = "@print" as const;

/**
 * The value an element starts a transition from when it is first drawn: `@starting-style`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const starting = "@starting-style" as const;

/**
 * The marked element's inline size is at least this, for an element inside it: a container
 * query. Widths of one mark are ordered as viewport widths are.
 *
 * @since 0.1.0
 * @category marks
 */
export const minInlineSize = <N extends string, S extends string, const W extends Width>(
  mark: Mark<N, S>,
  width: W & Measure<W>,
): `~min-inline-size(${N}):${W}` =>
  `~min-inline-size(${mark[MarkTypeId]}):${sized("Cond.minInlineSize", width)}`;

/**
 * The marked element's block size is at least this, for an element inside it: a container
 * query of a size container (`containerType: "size"` on the marked element). Sizes of one mark
 * are ordered as viewport heights are.
 *
 * @since 0.1.0
 * @category marks
 */
export const minBlockSize = <N extends string, S extends string, const W extends Width>(
  mark: Mark<N, S>,
  size: W & Measure<W>,
): `~min-block-size(${N}):${W}` =>
  `~min-block-size(${mark[MarkTypeId]}):${sized("Cond.minBlockSize", size)}`;

/**
 * The marked element's width to height is at least this ratio of two whole numbers: a
 * container query of a size container. `Cond.minContainerAspectRatio(mark, 16, 9)` is
 * `(aspect-ratio >= 16/9)`.
 *
 * @since 0.1.0
 * @category marks
 */
export const minContainerAspectRatio = <
  N extends string,
  S extends string,
  const W extends number,
  const H extends number,
>(
  mark: Mark<N, S>,
  width: W & Count<W>,
  height: H & Count<H>,
): `~min-aspect-ratio(${N}):${W}:${H}` =>
  // SAFETY: `counts` returns the number it was given, which the type of the parameter holds.
  `~min-aspect-ratio(${mark[MarkTypeId]}):${ratioOf("Cond.minContainerAspectRatio", width, height)}` as `~min-aspect-ratio(${N}):${W}:${H}`;

/**
 * The marked element is taller than it is wide: a container query of a size container. Wider is
 * `Cond.not(Cond.containerPortrait(mark))`.
 *
 * @since 0.1.0
 * @category marks
 */
export const containerPortrait = <N extends string, S extends string>(
  mark: Mark<N, S>,
): `~portrait(${N})` => `~portrait(${mark[MarkTypeId]})`;

/**
 * A state of the marked scroller, or of the element it sticks or snaps in: a container query of
 * `containerType: "scroll-state"`. With no value, at any edge or along any axis; with one, at
 * that edge or along that axis, which says more. Chromium reads it.
 *
 * @since 0.1.0
 * @category models
 */
export interface Scrolling<F extends ScrollState> {
  <N extends string, S extends string>(mark: Mark<N, S>): `~${F}(${N})`;
  <N extends string, S extends string, const V extends ScrollValues[F]>(
    mark: Mark<N, S>,
    value: V,
  ): `~${F}(${N}):${V}`;
}

const scrolling =
  <F extends ScrollState>(feature: F): Scrolling<F> =>
  (mark: Mark<string, string>, value?: string) =>
    // SAFETY: the overloads of `Scrolling` say which literal this is.
    (value === undefined
      ? `~${feature}(${mark[MarkTypeId]})`
      : `~${feature}(${mark[MarkTypeId]}):${value}`) as never;

/**
 * The marked element is stuck by `position: sticky` to an edge of its scroller:
 * `@container scroll-state(stuck: block-start)`.
 *
 * @since 0.1.0
 * @category marks
 */
export const stuck: Scrolling<"stuck"> = scrolling("stuck");

/**
 * The marked element is the one its scroller is snapped to, along an axis.
 *
 * @since 0.1.0
 * @category marks
 */
export const snapped: Scrolling<"snapped"> = scrolling("snapped");

/**
 * The marked scroller can be scrolled toward an edge, or along an axis.
 *
 * @since 0.1.0
 * @category marks
 */
export const scrollable: Scrolling<"scrollable"> = scrolling("scrollable");

/**
 * The marked scroller was last scrolled toward an edge, or along an axis.
 *
 * @since 0.1.0
 * @category marks
 */
export const scrolled: Scrolling<"scrolled"> = scrolling("scrolled");

// A token's value as a query holds it: one of the token's kind, written as text and held as a
// look holds a value of that kind (a hex color has 3, 4, 6 or 8 digits, a number is printed as
// JavaScript prints it). A name of an ident token is the `Css.ident` a theme gives it.
type TokenValue<K extends Kind, V> = V extends { readonly "~Name": infer N extends string }
  ? K extends "ident"
    ? Word<N> extends true
      ? N extends `${Digit}${string}` | `-${Digit}${string}` | "-"
        ? Wrong<"a name in a query is written as it is: a digit, or a dash and a digit, would start it as a number">
        : unknown
      : Wrong<"a name in a query is written as text: letters, digits, _ and -">
    : Wrong<`the token is of the kind "${K}": the value is one of that kind`>
  : [V] extends [In[K]]
    ? CheckedValue<"Cond.token", never, V> extends Wrong<infer Said>
      ? Wrong<Said>
      : Written<`${V & (string | number)}`> extends true
        ? unknown
        : Wrong<"a token's value in a query is written as text: letters, digits, #, %, +, . and -">
    : K extends "ident"
      ? Wrong<'the token is of the kind "ident": the value is the name Css.ident makes, Css.ident("loud")'>
      : Wrong<`the token is of the kind "${K}": the value is one of that kind`>;

// What a query writes of a value: a name is written as it is.
type QueryText<V> = V extends { readonly "~Name": infer N extends string }
  ? N
  : V & (string | number);

// A test of a token of `Token.local` against its default `D`: the token has no value where no
// element sets it, so its default is no value a query of it compares with.
type NotDefault<D, V> = [D] extends [never]
  ? unknown
  : [QueryText<V>] extends [QueryText<D>]
    ? Wrong<"a token of Token.local has no value where no element sets it, so a test of its default never holds: test another value, or give the default to Token.vars">
    : unknown;

/**
 * The marked element's token is this value: `@container mark style(--token: value)`, for an
 * element inside it. A token holds the text its value is written as, so the value is one of the
 * token's kind written as text, as `Token.theme` writes it. Two values of one token never hold at
 * once. Every engine reads it.
 *
 * ```ts
 * const card = Cond.mark("card")
 *
 * Look.make({ color: { rest: "#000", [Cond.token(card, palette.accent, "#0068d6")]: "#fff" } })
 * ```
 *
 * @since 0.1.0
 * @category marks
 */
export const token = <
  N extends string,
  S extends string,
  K extends Kind,
  const T extends string,
  const V extends string | number | Ident,
  const D = never,
>(
  mark: Mark<N, S>,
  variable: Value<K, string> & { readonly "~token": T } & { readonly "~LocalDefault"?: D },
  value: V & TokenValue<K, V> & NotDefault<D, V>,
): `~style(${N}:${T}=${QueryText<V>})` => {
  const query = tokenQuery("Cond.token", variable, value);

  // SAFETY: the literal of the type, from the mark's name, the token's id and the value.
  return `~style(${mark[MarkTypeId]}:--${query.id}=${query.given})` as never;
};

/**
 * The element's own token is this value: `style(--token: value)` inside `if()`, which
 * `Css.when` writes. An element is no container of itself, so no rule asks this: a look's branch
 * refuses it, and `Css.when` takes it beside the conditions of the page. The value is held as
 * `Cond.token` holds it.
 *
 * ```ts
 * Css.when([[Cond.ownToken(palette.tone, Css.ident("loud")), "700"]], "400")
 * ```
 *
 * @since 0.1.0
 * @category conditions
 */
export const ownToken = <
  K extends Kind,
  const T extends string,
  const V extends string | number | Ident,
  const D = never,
>(
  variable: Value<K, string> & { readonly "~token": T } & { readonly "~LocalDefault"?: D },
  value: V & TokenValue<K, V> & NotDefault<D, V>,
): OwnToken<`style(${T}=${QueryText<V>})`> => {
  const query = tokenQuery("Cond.ownToken", variable, value);

  // SAFETY: the literal of the type, from the token's id and the value.
  return `style(--${query.id}=${query.given})` as never;
};

declare const OwnTokenId: unique symbol;

/**
 * A test of the element's own token, `Cond.ownToken` made: its text, and a mark no text has, so
 * a test spelt by hand is no test `Css.when` takes. The token and the value are held to each
 * other where it is made.
 *
 * @since 0.1.0
 * @category models
 */
export type OwnToken<S extends string = `style(${string})`> = S & {
  readonly [OwnTokenId]: true;
};

// What a query compares: a token by its id, and a value as a theme writes it.
interface TokenQuery {
  readonly id: string;
  readonly given: string;
}

// A token and a value a query compares it with, or `InvalidValue`.
const tokenQuery = (
  where: string,
  variable: Value<Kind, string>,
  value: string | number | Ident,
): TokenQuery => {
  const composed = isComposed(variable) ? variable : undefined;
  const tree: Tree = composed?.tree ?? [];
  const [ref] = tree;

  if (
    composed === undefined ||
    tree.length !== 1 ||
    ref === undefined ||
    Predicate.isString(ref) ||
    !Ref.$is("Var")(ref)
  ) {
    throw new InvalidValue({
      where,
      value: shown(variable),
      takes: "It takes a token of Token.vars or Token.local.",
    });
  }

  const text = wholeOf(read(where, { kinds: [kindOf(composed)], words: [] }, value));
  const written = text.filter(Predicate.isString).join("");
  // A name is written as `Css.ident` wrote it; other text as the value was given.
  const given = Predicate.isString(value) || Predicate.isNumber(value) ? `${value}` : written;

  // A name `Css.ident` escaped is written another way than it was given, as the types say.
  if (isComposed(value) && !/^[\w-]+$/.test(given)) {
    throw new InvalidValue({
      where,
      // The name as it was given: CSS writes a digit first as its code point, `\31 x`.
      value: `Css.ident(${JSON.stringify(
        written.replaceAll(/\\([\da-f]{1,6}) ?|\\(.)/gi, (_, code?: string, char?: string) =>
          code === undefined ? (char ?? "") : String.fromCodePoint(Number.parseInt(code, 16)),
        ),
      )})`,
      takes:
        "A name in a query is written as it is, in letters, digits, _ and -: a digit, or a dash and a digit, first would start it as a number.",
    });
  }

  // The stylesheet writes the value as a theme does; a value it would write another way than
  // that is refused, so what the query compares is what a theme sets.
  if (refers(text) || !/^[\w#%+.-]+$/.test(given) || written !== asWritten(given)) {
    throw new InvalidValue({
      where,
      value: shown(value),
      takes:
        "A token's value in a query is one of its kind, written as text as a theme writes it: letters, digits, #, %, +, . and -.",
    });
  }

  // A token of `Token.local` has no value where no element sets it: no query of it holds there,
  // so a test of its default never does.
  const local = madeVariable(ref.id);
  const [rest] = local?.local === true ? local.steps : [];

  if (
    rest !== undefined &&
    !refers(rest.value) &&
    rest.value.filter(Predicate.isString).join("") === given
  ) {
    throw new InvalidValue({
      where,
      value: `the default of ${ref.id}, ${given}`,
      takes:
        "A token of Token.local has no value where no element sets it, so a test of its default never holds: test another value, or give the default to Token.vars.",
    });
  }

  return { id: ref.id, given };
};

/**
 * The styled element is inside the root and not inside a limit inside the root: `@scope (.root)
 * to (.limit)`. A root inside a limit starts a scope of its own, and the root and each limit are
 * outside it. Inside the root with no limit is `Cond.within(root)`.
 *
 * ```ts
 * const card = Cond.mark("card")
 * const slot = Cond.mark("slot")
 *
 * Look.make({ color: { rest: "#000", [Cond.scope(card, slot)]: "#0068d6" } })
 * ```
 *
 * @since 0.1.0
 * @category marks
 */
export function scope<N extends string, S extends string>(
  root: Mark<N, S> & Wrong<"a scope with no limit is Cond.within(root)">,
): never;
export function scope<N extends string, S extends string, M extends string, T extends string>(
  root: Mark<N, S>,
  limit: Mark<M, T> &
    (M extends N ? Wrong<"a scope's limit is another mark than its root"> : unknown),
): `~scope(${N} to ${M})`;
// A scope with no limit is a type error with the condition to write, as the run refuses it.
export function scope(root: Mark<string, string>, limit?: Mark<string, string>): string {
  if (!Predicate.hasProperty(limit, MarkTypeId)) {
    throw new InvalidValue({
      where: "Cond.scope",
      value: shown(limit),
      takes: "It takes a mark as the scope's limit: a scope with no limit is Cond.within(root).",
    });
  }

  return `~scope(${root[MarkTypeId]} to ${limit[MarkTypeId]})`;
}

/**
 * A screen with at least this many device pixels to a CSS pixel.
 *
 * @since 0.1.0
 * @category conditions
 */
export const minResolution = <const D extends `${number}dppx`>(
  density: D & Known<`@min-resolution:${D}`>,
): `@min-resolution:${D}` => `@min-resolution:${density}`;

/**
 * A device whose screen is a grid of characters, as a terminal's: `@media (grid)`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const grid = "@grid" as const;

/**
 * A viewport whose width to height is at least this ratio of two whole numbers:
 * `Cond.minAspectRatio(16, 9)` is `@media (aspect-ratio >= 16/9)`. Narrower is
 * `Cond.not(Cond.minAspectRatio(16, 9))`. Ratios are compared by cross multiplication.
 *
 * @since 0.1.0
 * @category conditions
 */
export const minAspectRatio = <const W extends number, const H extends number>(
  width: W & Count<W>,
  height: H & Count<H>,
): `@min-aspect-ratio:${W}:${H}` =>
  // SAFETY: `counts` returns the number it was given, which the type of the parameter holds.
  `@min-aspect-ratio:${ratioOf("Cond.minAspectRatio", width, height)}` as `@min-aspect-ratio:${W}:${H}`;

const ratioOf = (where: string, width: number, height: number): string =>
  `${counts(where, width)}:${counts(where, height)}`;

type Count<N extends number> = number extends N
  ? Wrong<"a number is written out: one widened to number is read by no check">
  : `${N}` extends `${"-" | "0"}${string}` | `${string}${"." | "e"}${string}`
    ? Wrong<"a count, of bits, colors or segments or of a ratio's two sides, is a whole number above 0">
    : unknown;

const counts = (where: string, count: number): number => {
  if (!Number.isInteger(count) || count < 1) {
    throw new InvalidValue({
      where,
      value: shown(count),
      takes:
        "A count, of bits, colors or segments or of a ratio's two sides, is a whole number above 0.",
    });
  }

  return count;
};

/**
 * A screen with at least this many bits for each component of a color: `@media (color >= 8)`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const minColor = <const N extends number>(bits: N & Count<N>): `@min-color:${N}` =>
  // SAFETY: `counts` returns the number it was given, which the type of the parameter holds.
  `@min-color:${counts("Cond.minColor", bits)}` as `@min-color:${N}`;

/**
 * A screen whose colors are looked up in a table of at least this many entries:
 * `@media (color-index >= 256)`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const minColorIndex = <const N extends number>(
  entries: N & Count<N>,
): `@min-color-index:${N}` =>
  // SAFETY: `counts` returns the number it was given, which the type of the parameter holds.
  `@min-color-index:${counts("Cond.minColorIndex", entries)}` as `@min-color-index:${N}`;

/**
 * A monochrome screen with at least this many bits a pixel: `@media (monochrome >= 1)`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const minMonochrome = <const N extends number>(bits: N & Count<N>): `@min-monochrome:${N}` =>
  // SAFETY: `counts` returns the number it was given, which the type of the parameter holds.
  `@min-monochrome:${counts("Cond.minMonochrome", bits)}` as `@min-monochrome:${N}`;

/**
 * How the page overflows the viewport along the block axis: `"scroll"` on a screen, `"paged"`
 * in print, `"none"` on a board that shows one view. Two values never hold at once.
 *
 * @since 0.1.0
 * @category conditions
 */
export const overflowBlock = <const V extends "none" | "scroll" | "paged">(
  value: V,
): `@overflow-block=${V}` => `@overflow-block=${value}`;

/**
 * How the page overflows the viewport along the inline axis: `"scroll"` or `"none"`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const overflowInline = <const V extends "none" | "scroll">(
  value: V,
): `@overflow-inline=${V}` => `@overflow-inline=${value}`;

/**
 * How a television screen draws its lines: `"interlace"` or `"progressive"`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const scan = <const V extends "interlace" | "progressive">(value: V): `@scan=${V}` =>
  `@scan=${value}`;

/**
 * How often the device can change what it shows: `"fast"` on a screen, `"slow"` on e-ink,
 * `"none"` on paper.
 *
 * @since 0.1.0
 * @category conditions
 */
export const update = <const V extends "none" | "slow" | "fast">(value: V): `@update=${V}` =>
  `@update=${value}`;

/**
 * Whether a video plane can show a high dynamic range: `"high"`, or `"standard"`, which every
 * device has. Firefox reads it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const videoDynamicRange = <const V extends "standard" | "high">(
  value: V,
): `@video-dynamic-range=${V}` => `@video-dynamic-range=${value}`;

/**
 * A viewport split into this many segments along an axis, by the fold of a device:
 * `@media (horizontal-viewport-segments: 2)`. Chromium reads it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const viewportSegments = <const A extends "horizontal" | "vertical", const N extends number>(
  axis: A,
  count: N & Count<N>,
): `@${A}-viewport-segments=${N}` =>
  // SAFETY: `counts` returns the number it was given, which the type of the parameter holds.
  `@${axis}-viewport-segments=${counts("Cond.viewportSegments", count)}` as `@${A}-viewport-segments=${N}`;

// A pseudo-class an engine is asked of: one of the element, with no mark.
type Asked<C> = C extends `!${string}`
  ? Wrong<"an engine is asked of a pseudo-class: negate the condition Cond.supportsSelector gives">
  : C extends `${string}&${string}`
    ? Wrong<"an engine is asked of one pseudo-class">
    : C extends `:${string}`
      ? unknown
      : Wrong<"an engine is asked of a pseudo-class: a state, a query or a mark is none">;

/**
 * The browser reads this pseudo-class: `@supports selector(:target-current)`. A rule of a
 * pseudo-class an engine does not read is dropped there already, so this is for the other
 * branch: `Cond.not(Cond.supportsSelector(Cond.targetCurrent))` is a browser without it.
 *
 * @since 0.1.0
 * @category conditions
 */
export const supportsSelector = <const C extends Any>(
  condition: C & Known<C> & Asked<C> & Known<`@selector(${C})`>,
): `@selector(${C})` => `@selector(${condition})`;

/**
 * The browser reads fonts of this technology: `@supports font-tech(color-COLRv1)`. A face's
 * sources are chosen by `FontFace.source(url, { tech })`; this is for a look that differs with
 * the face a browser can draw.
 *
 * @since 0.1.0
 * @category conditions
 */
export const supportsFontTech = <const T extends FontTech>(tech: T): `@font-tech:${T}` =>
  `@font-tech:${tech}`;

/**
 * The browser reads font files of this format: `@supports font-format(woff2)`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const supportsFontFormat = <const F extends FontFormat>(format: F): `@font-format:${F}` =>
  `@font-format:${format}`;

/**
 * The browser draws this value of a property: `@supports (property: value)`. A value that is no
 * text is named, so two of one property are two conditions.
 *
 * ```ts
 * Cond.supports("cornerShape", "squircle")
 * Cond.supports("animationTimeline", Css.scroll(), { as: "scroll" })
 * ```
 *
 * @since 0.1.0
 * @category conditions
 */
export function supports<const K extends Key, const V extends string | Value<Kind>>(
  property: K,
  // The value is the condition's name. `&` joins literals, so a value that holds one would be
  // read as two conditions; a hex color is no name. It is held to the key here and not by a
  // bound on `V`: the bound of a key that is not yet known is every text of every key, and the
  // condition's type then had a member for each beside each key. A value Css makes is taken by
  // the signature with a name, and refused here with the name it lacks.
  value: V &
    (V extends string
      ? V extends `${string}&${string}` | `#${string}` | `${"" | "-" | "+"}${Digit | "."}${string}`
        ? Wrong<"a value given as text is a keyword: a value Css makes is named with { as }">
        : Word<V> extends false
          ? Wrong<"a value given as text is a keyword: letters, digits, _ and -">
          : [V] extends [ValueOf<K>]
            ? unknown
            : Wrong<`"${K}" does not take "${V}"`>
      : Wrong<"a value Css makes is named with { as }: Cond.supports(key, value, { as: name })">),
): `@supports:${K}:${V & string}`;
export function supports<const K extends Key, const N extends string>(
  property: K,
  value: Value<Kind> & ValueOf<K>,
  options: { readonly as: N & Named<N> },
): `@supports:${K}:${N}`;
export function supports(
  property: string,
  value: Value<Kind> | string,
  options?: { readonly as: string },
): string {
  const spec = longhand(property) ?? group(property);
  const where = `Cond.supports(${property})`;

  if (spec === undefined) {
    throw new InvalidValue({ where, value: shown(property), takes: "It takes a key a look sets." });
  }

  const text = read(
    where,
    { kinds: Predicate.isString(value) ? [] : spec.kinds, words: spec.words },
    value,
  );

  // A query is text of the stylesheet's own: it has no name a build could give again.
  if (refers(text.tree)) {
    throw new InvalidValue({
      where,
      value: "a value that reads a token",
      takes: "It takes a keyword of the property, or a composed value that reads no token.",
    });
  }

  const name = options?.as ?? (Predicate.isString(value) ? value : undefined);

  if (name === undefined || !/^[\w-]+$/.test(name)) {
    throw new InvalidValue({
      where,
      value:
        name === undefined && isComposed(value)
          ? `a ${kindOf(value)} with no name`
          : shown(name ?? value),
      takes: "A value that is no keyword is named: { as: name }, in letters, digits and hyphens.",
    });
  }

  const made = `@supports:${property}:${name}`;
  const declaration = `${kebab(property)}:${wholeOf(text).filter(Predicate.isString).join("")}`;
  const held = supported().get(made);

  if (held !== undefined && held !== declaration) {
    throw new InvalidValue({
      where,
      value: shown(name),
      takes: `The name is taken by ${held}: two values of one property are two names.`,
    });
  }

  putSupports(made, declaration);

  return made;
}

type Named<N> = string extends N
  ? Wrong<"a name is a literal">
  : Word<N> extends true
    ? unknown
    : Wrong<"a name is letters, digits, _ and -">;

type WordCharacter =
  | Digit
  | "_"
  | "-"
  | ("a" | "b" | "c" | "d" | "e" | "f" | "g" | "h" | "i" | "j" | "k" | "l" | "m")
  | ("n" | "o" | "p" | "q" | "r" | "s" | "t" | "u" | "v" | "w" | "x" | "y" | "z");

// Whether a text is a value as a query of a token holds it: what `Word` takes, and `#`, `%`,
// `+` and `.`.
type Written<N> = N extends `${infer C}${infer R}`
  ? Lowercase<C> extends WordCharacter | "#" | "%" | "+" | "."
    ? R extends ""
      ? true
      : Written<R>
    : false
  : false;

// Whether a text is one or more letters of ASCII, digits, `_` and `-`: what names a condition
// of `Cond.supports`.
type Word<N> = N extends `${infer C}${infer R}`
  ? Lowercase<C> extends WordCharacter
    ? R extends ""
      ? true
      : Word<R>
    : false
  : false;

// A mark's name is part of a class's and a container's.
type MarkName<N extends string> = string extends N
  ? Wrong<"a name is a literal">
  : Name<N, "a mark's name">;

// The values of each state, as the run reads them.
type AriaValues = {
  readonly [N in keyof typeof ariaValues]: (typeof ariaValues)[N][number];
};

/**
 * An `aria-*` attribute with a value its name takes.
 *
 * @since 0.1.0
 * @category conditions
 */
export const aria = <const N extends keyof AriaValues, const V extends AriaValues[N]>(
  name: N,
  value: V,
): `[aria-${N}=${V}]` => `[aria-${name}=${value}]`;

// --- Combinators --------------------------------------------------------------------------------

// A literal both sides name is in the conjunction twice.
type Once<A, B> = [Extract<Literals<A>, Literals<B>>] extends [never]
  ? unknown
  : Wrong<`"${Extract<Literals<A>, Literals<B>> & string}" is named twice`>;

/**
 * What `Cond.and(that)` gives a pipe: the condition before it, joined with `that`.
 *
 * @since 0.1.0
 * @category models
 */
export interface With<B extends Any> {
  <const A extends Any>(
    self: A & Known<A | B> & Consistent<Literals<A | B>> & Once<A, B>,
  ): `${A}&${B}`;
}

// The two forms of `and`, as one list of arguments each: the condition a pipe joins to, or two
// conditions and more.
type Sides = readonly [that: Any] | readonly [self: Any, that: Any, ...more: ReadonlyArray<Any>];

// A literal two of the conditions name.
type Twice<Cs> = Cs extends readonly [infer A, ...infer Rest]
  ? Extract<Literals<A>, Literals<Rest[number]>> | Twice<Rest>
  : never;

// Each argument, held to a condition of this module, and all of them to a conjunction that can
// hold and names no literal twice.
type CheckedSides<Cs extends ReadonlyArray<unknown>> = Cs extends readonly [infer B]
  ? readonly [that: B & Known<B>]
  : {
      readonly [I in keyof Cs]: Cs[I] &
        Known<Cs[I]> &
        Consistent<Literals<Cs[number]>> &
        ([Twice<Cs>] extends [never] ? unknown : Wrong<`"${Twice<Cs> & string}" is named twice`>);
    };

type JoinedAll<Cs> = Cs extends readonly [infer A extends Any, ...infer Rest]
  ? Rest extends readonly []
    ? A
    : `${A}&${JoinedAll<Rest>}`
  : never;

type Joined<Cs> = Cs extends readonly [infer B extends Any] ? With<B> : JoinedAll<Cs>;

/**
 * Both at once. A conjunction that never holds is a type error: a literal with its negation, or
 * two values of one state. So is a literal named twice.
 *
 * ```ts
 * Cond.and(Cond.hover, Cond.hoverable)        // ":hover&@hover"
 * Cond.and(forced, focused, hover)            // "@forced-colors&:focus-visible&:hover&@hover"
 * pipe(Cond.active, Cond.and(calm))
 * ```
 *
 * @since 0.1.0
 * @category combinators
 */
export const and: <const Cs extends Sides>(...sides: Cs & CheckedSides<Cs>) => Joined<Cs> =
  // One signature for both forms, and not the two overloads `dual` is typed with. A call of a
  // function with an overload that returns a function is put off while the call around it is
  // inferred, and the check of one side reads the other: in `Cond.and(Cond.and(a, b), c)` the
  // outer `self` was then inferred as `Cond.Any` and the call refused.
  // SAFETY: the forms are told apart by the number of arguments, as `Sides` does.
  ((...sides: ReadonlyArray<string>) =>
    sides.length === 1 ? (self: string) => `${self}&${sides.join("&")}` : sides.join("&")) as never;

/**
 * Not in this condition. It takes one literal: the negation of a conjunction is no conjunction,
 * so negate the member that must not hold.
 *
 * @since 0.1.0
 * @category combinators
 */
export const not = <const A extends Any>(
  self: A &
    Known<A> &
    (A extends `${string}&${string}`
      ? Wrong<"Cond.not takes one literal: negate the member of the conjunction that must not hold">
      : A extends typeof starting
        ? Wrong<"@starting-style has no negation: it is the value a transition starts from">
        : A extends `~scope(${string}`
          ? Wrong<"a scope has no negation: Cond.not(Cond.within(limit)) is outside a mark">
          : unknown),
): Negate<A> =>
  // SAFETY: `Negate` is this expression in the types.
  (self.startsWith("!") ? self.slice(1) : `!${self}`) as never;

// --- Marks --------------------------------------------------------------------------------------

/**
 * An element other looks refer to. A look takes it under the field `mark`.
 *
 * @since 0.1.0
 * @category models
 */
export interface Mark<out N extends string, in out S extends string = never> {
  readonly [MarkTypeId]: N;
  /** The facts of the marked element's part: what `Cond.within(mark, when)` may read of it. */
  readonly "~facts"?: (_: S) => S;
}

/**
 * @since 0.1.0
 * @category models
 */
export declare namespace Mark {
  /** Any mark, whatever its name and the facts it promises. */
  export interface Any {
    readonly [MarkTypeId]: string;
  }
}

/**
 * @since 0.1.0
 * @category guards
 */
export const isMark = (u: unknown): u is Mark<string, string> =>
  Predicate.hasProperty(u, MarkTypeId);

/**
 * Names an element. A second mark of the name, made elsewhere in the app or in a library of it, is refused
 * (`Refusal.Clash`): the two would be one class.
 *
 * @since 0.1.0
 * @category marks
 */
export const mark: {
  <const N extends string>(name: N & MarkName<N>): Mark<N>;
  <const N extends string, S extends string, W extends PropName>(
    name: N & MarkName<N>,
    facts: Facts_<S, W, unknown, unknown>,
  ): Mark<N, S>;
} = markFrom;

// A state read of the marked element is one of its part.
type Has<L, S extends string> = [Exclude<Facts<L>, S>] extends [never]
  ? unknown
  : Wrong<`the marked element has no state "${Exclude<Facts<L>, S>}": give its facts to Cond.mark`>;

type One<L> = L extends `${string}&${string}` ? Wrong<"a mark is read in one literal"> : unknown;

// What is read of the marked element is a state or a pseudo-class of it. A condition of the
// page is the same inside and outside the mark, and a mark is no state of another.
type Local<L> = L extends `${"" | "!"}${"@" | "~"}${string}`
  ? Wrong<"a mark is read by a state or a pseudo-class of the marked element: join a condition of the page with Cond.and">
  : L extends `${"" | "!"}:has(${string}`
    ? Wrong<"a mark is not read by Cond.focusVisibleWithin: a browser reads no :has() inside another">
    : L extends `${"" | "!"}:active-view-transition${string}`
      ? Wrong<"a view transition is the page's, and no state of the marked element: join it with Cond.and">
      : L extends `${string} of ~${string}`
        ? Wrong<"a mark is read in a state of the marked element: a count among marked elements is no state of it">
        : unknown;

// The names of the states among a part's facts: a custom property, a dynamic property and a
// state's value are not one.
type StatesIn<S> = S extends `--${string}` | `~${string}`
  ? never
  : S extends `${infer N}=${string}`
    ? N
    : S;

type StateAccess<N extends string> = N extends `${string}-${string}`
  ? `facts.states["${N}"]`
  : `facts.states.${N}`;

type ShadowNote<N> = N extends keyof typeof shadowNotes ? (typeof shadowNotes)[N] : "";

// A pseudo-class of the marked element that a state its facts promise shadows, as a recipe holds
// a look drawn on the part itself (`Look.Unshadowed`): the part's state is what holds there.
type Unshadowed<L, S extends string> = [Extract<StatesIn<S>, ShadowedBy<L>>] extends [never]
  ? unknown
  : Extract<StatesIn<S>, ShadowedBy<L>> extends infer N extends string
    ? Wrong<`the marked part marks "${N}" itself as ${StateAccess<N>} (data-${N})${ShadowNote<N>}: read that of the mark. A condition of Cond is what CSS knows of any element; a state is what the part writes`>
    : never;

type Around<R extends string> = {
  <N extends string, S extends string>(mark: Mark<N, S>): `~${R}(${N})`;
  <N extends string, S extends string, const L extends Any>(
    mark: Mark<N, S>,
    when: L & Known<L> & One<L> & Has<L, S> & Local<L> & Unshadowed<L, S>,
  ): `~${R}(${N}${L})`;
};

const around =
  <R extends string>(relation: R): Around<R> =>
  (mark: Mark<string, string>, when?: string) =>
    // SAFETY: the overloads of `Around` say which literal this is.
    `~${relation}(${mark[MarkTypeId]}${when ?? ""})` as never;

/**
 * The styled element is inside the marked one, while that one is in `when`.
 *
 * @since 0.1.0
 * @category marks
 */
export const within: Around<"within"> = around("within");

/**
 * The marked element is in the styled one's parent, before or after it, and in `when`.
 *
 * @since 0.1.0
 * @category marks
 */
export const beside: Around<"beside"> = around("beside");

/**
 * The marked element is inside the styled one, and in `when`: `:has()`.
 *
 * @since 0.1.0
 * @category marks
 */
export const has: Around<"has"> = around("has");
