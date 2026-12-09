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

import type { Kind, Value } from "./Css.ts";
import type { implied, opposed } from "./internal/cond.ts";
import type { CompareNumber, Plain } from "./internal/decimal.ts";
import type { Cell } from "./internal/ident.ts";
import type { Far, Placeless, PlacedApart, Whole as WholeText } from "./internal/places.ts";
import type { Key, PropName, ValueOf } from "./internal/table.ts";
import type { Name, Wrong } from "./internal/wrong.ts";
import type { Facts as Facts_ } from "./Part.ts";

import * as Predicate from "effect/Predicate";

import { putSupports, supports as supported } from "./internal/cond.ts";
import { InvalidValue, shown } from "./internal/errors.ts";
import { cellOf } from "./internal/ident.ts";
import { markFrom, MarkTypeId } from "./internal/mark.ts";
import { group, kebab, longhand } from "./internal/table.ts";
import { read, refers, wholeOf } from "./internal/value.ts";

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
  | "@any-hover"
  | "@contrast-more"
  | "@contrast-less"
  | "@reduced-transparency"
  | "@inverted-colors"
  | "@standalone"
  | "@gamut-p3"
  | "@hdr"
  | "@scripting"
  | "@screen"
  | `@min-height:${number}${"rem" | "px"}`
  | "@starting-style"
  | `@min-width:${number}${"rem" | "px"}`
  | `@min-resolution:${number}dppx`
  // The property is held to a key of a look by `Unsound`: written as a key here, the union had
  // a member for every key, and each literal of every branch was held to each.
  | `@supports:${string}:${string}`;

type AttrAtom = "[hidden]" | AriaAtom | `[data-${string}]`;

type AriaAtom = {
  readonly [N in keyof AriaValues]: `[aria-${N}=${AriaValues[N]}]`;
}[keyof AriaValues];

type MarkAtom =
  | `~${"within" | "beside" | "has"}(${string})`
  | `~min-inline-size(${string}):${string}`;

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
// of `@supports` that is no key of a look.
type Unsound<L> = L extends `${"" | "!"}:nth-${string}(${infer A}n+${infer B} of ~${infer N})`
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
      : L extends `${"" | "!"}@min-${"width" | "height"}:${infer W}`
        ? Measured<L, W>
        : L extends `${"" | "!"}~min-inline-size(${string}):${infer W}`
          ? Measured<L, W>
          : L extends `${"" | "!"}@min-resolution:${infer D}dppx`
            ? Plain<D> extends true
              ? D extends "0"
                ? `"${L}": a density is above 0`
                : never
              : `"${L}": a density is a plain decimal, written one way: "2dppx", "1.5dppx"`
            : L extends `${"" | "!"}@supports:${infer K}:${infer N}`
              ? K extends Key
                ? Word<N> extends true
                  ? never
                  : `"${L}": "${N}" is no name of Cond.supports: letters, digits, _ and -`
                : `"${L}": "${K}" is no key of a look`
              : never;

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

// A transition of a type is a transition.
type Above<L> = L extends keyof Implied
  ? Implied[L][number]
  : L extends `:active-view-transition-type(${string})`
    ? ":active-view-transition"
    : never;

type Pair = (typeof opposed)[number];

type Opposite<L> = L extends unknown
  ? Extract<Pair, readonly [L, unknown]>[1] | Extract<Pair, readonly [unknown, L]>[0]
  : never;

// What never holds where a literal does: its negation, the negation of what it implies, and
// the other of the two halves of a list.
type Without<L> = Negate<L | Above<L>> | Opposite<L | Above<L>>;

/** The negation of one literal. */
export type Negate<L> = L extends `!${infer X}` ? X : L extends string ? `!${L}` : never;

type Valued<L> = L extends `[${infer N}=${infer V}]` ? readonly [N, V] : never;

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
    : true extends Apart<A, B> | Apart<B, A> | PlacedApart<A, B> | Tongues<A, B>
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
          : Sized_<A, B>
        : false
      : Sized_<A, B>;

// A least size, as what is measured and the size: of the viewport, or of a container.
type Least<L> = L extends `@min-width:${infer W}`
  ? readonly ["@min-width", W]
  : L extends `@min-height:${infer W}`
    ? readonly ["@min-height", W]
    : L extends `~min-inline-size(${infer N}):${infer W}`
      ? readonly [`~min-inline-size(${N})`, W]
      : never;

// `true` where both are least sizes of one thing measured and the first is the larger.
type Larger<A, B> = [Least<A>] extends [never]
  ? false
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
 * A control that must have a value: `:required`. `Cond.not(Cond.required)` is an optional one.
 *
 * @since 0.1.0
 * @category conditions
 */
export const required = ":required" as const;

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
  ): `:${Name}(${A}n+${B})` => {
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
 * The page is installed and shown in a window of its own: `@media (display-mode: standalone)`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const standalone = "@standalone" as const;

/**
 * The screen shows the colors of Display P3: `@media (color-gamut: p3)`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const wideGamut = "@gamut-p3" as const;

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
 * The page is on a screen: `@media screen`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const screen = "@screen" as const;

/**
 * A viewport at least this tall: `@media (min-height: …)`. Shorter is
 * `Cond.not(Cond.minHeight("40rem"))`.
 *
 * @since 0.1.0
 * @category conditions
 */
export const minHeight = <const W extends Width>(height: W & Measure<W>): `@min-height:${W}` =>
  `@min-height:${height}`;

/**
 * A viewport at least this wide. Narrower is `Cond.not(Cond.minWidth("48rem"))`. Two widths can
 * both hold and neither says more, so a property that names two nests one in the other.
 *
 * @since 0.1.0
 * @category conditions
 */
export const minWidth = <const W extends Width>(width: W & Measure<W>): `@min-width:${W}` =>
  `@min-width:${width}`;

/**
 * The user asked for a dark page: `@media (prefers-color-scheme: dark)`. Light is
 * `Cond.not(Cond.dark)`. It follows the user's setting, not an element's `colorScheme`; a colour
 * takes `Css.lightDark`, which follows both.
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
): `~min-inline-size(${N}):${W}` => `~min-inline-size(${mark[MarkTypeId]}):${width}`;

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
export function supports<const K extends Key, const V extends string>(
  property: K,
  // The value is the condition's name. `&` joins literals, so a value that holds one would be
  // read as two conditions; a hex color is no name. It is held to the key here and not by a
  // bound on `V`: the bound of a key that is not yet known is every text of every key, and the
  // condition's type then had a member for each beside each key.
  value: V &
    (V extends `${string}&${string}` | `#${string}`
      ? Wrong<"a value given as text is a keyword: a value Css makes is named with { as }">
      : Word<V> extends false
        ? Wrong<"a value given as text is a keyword: letters, digits, _ and -">
        : [V] extends [ValueOf<K>]
          ? unknown
          : Wrong<`"${K}" does not take "${V}"`>),
): `@supports:${K}:${V}`;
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

  const name = options?.as ?? (Predicate.isString(value) ? value : "");

  if (!/^[\w-]+$/.test(name)) {
    throw new InvalidValue({
      where,
      value: shown(name),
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

interface AriaValues {
  readonly busy: "true" | "false";
  readonly checked: "true" | "false" | "mixed";
  readonly current: "true" | "false" | "page" | "step" | "location" | "date" | "time";
  readonly disabled: "true" | "false";
  readonly expanded: "true" | "false";
  readonly invalid: "true" | "false";
  readonly pressed: "true" | "false" | "mixed";
  readonly selected: "true" | "false";
}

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

type Around<R extends string> = {
  <N extends string, S extends string>(mark: Mark<N, S>): `~${R}(${N})`;
  <N extends string, S extends string, const L extends Any>(
    mark: Mark<N, S>,
    when: L & Known<L> & One<L> & Has<L, S> & Local<L>,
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
