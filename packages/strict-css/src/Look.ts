/**
 * Looks: a record of fields, as `Schema.Struct` is a record of fields.
 *
 * A field is a property with its value, or with its value by condition: `rest` and a branch a
 * condition, each a value or branches again (both conditions then). A pseudo-element is a field
 * with fields of its own, and `mark` names the element.
 *
 * ```ts
 * export const ring = Look.make({
 *   outlineStyle: { rest: "none", [focused]: "solid", [forced]: "solid" },
 *   outlineWidth: { rest: "2px", [forced]: { rest: "1px", [focused]: "2px" } },
 *   "::before": { content: Css.str("") },
 * })
 * ```
 *
 * The type of a look is its fields, exactly as written. Two looks are put together by name:
 * `Look.merge` where they share no key, `Look.replace` where the second replaces keys of the
 * first. Neither is decided by position.
 *
 * A style module imports this module. A view imports the looks and gives them to its
 * renderer's binding, which draws them with `Drawing.make`.
 *
 * @since 0.1.0
 */

import type * as Cond from "./Cond.ts";
import type * as Contrast from "./Contrast.ts";
import type {
  AnchorRead,
  Asks,
  Count,
  Frames,
  Glyphs,
  In,
  Kind,
  Fixed,
  List,
  PercentRead,
  ReadsOf,
  Seq,
  Steps,
  Str,
  TintRead,
  TokenRead,
  Undecided,
  Unspoken,
  Value,
  ZoomRead,
} from "./Css.ts";
import type * as Focus from "./Focus.ts";
import type { shadowNotes, shadowStates } from "./internal/cond.ts";
import type {
  Checked as CheckedNumber,
  CompareNumber,
  Plain,
  Proven,
  Sum,
} from "./internal/decimal.ts";
import type { OpenTypeTag } from "./internal/ident.ts";
import type { Alike, Untold } from "./internal/identity.ts";
import type { Example, Hex, Uncanonical } from "./internal/printed.ts";
import type { Physical, UnreadWords, Wide } from "./internal/properties.ts";
import type { PseudoProblem } from "./internal/pseudo.ts";
import type {
  AppliesTo,
  Constructed,
  ConstructedBy,
  ForcedKey,
  GroupName,
  HintOf,
  Key,
  KindsOf,
  Moved,
  Parallel,
  PointerSafe,
  PropName,
  PseudoMoved,
  PseudoName,
  RangeOf,
  Sets,
  Still,
  Unread,
  UnreadBy,
  ValueOf,
  Visitable,
} from "./internal/table.ts";
import type { IsUnion, Wrong, WrongKeys } from "./internal/wrong.ts";
import type * as Reveal from "./Reveal.ts";
import type * as Surface from "./Surface.ts";
import type { Assigned, Var } from "./Token.ts";

import * as Predicate from "effect/Predicate";

import { InvalidValue } from "./internal/errors.ts";
import { fromFields, heldBy, lookIn, lookOf, merged, replaced, without } from "./internal/look.ts";
import { markOf } from "./internal/mark.ts";
import { group } from "./internal/table.ts";

/**
 * What each longhand takes, by its key: the generated table's types. `keyof Look.Props` is every
 * longhand, which is what a contract's type names where it denies them all, so a library's
 * declarations name it by this module.
 *
 * @since 0.1.0
 * @category models
 */
export type { Props } from "./internal/properties.ts";

declare const TypeId: unique symbol;

/**
 * A look. `F` is its fields, exactly as written.
 *
 * Opaque: a compiled look is not its fields, so the type has no member a view could read.
 *
 * @since 0.1.0
 * @category models
 */
export interface Look<F = {}> {
  readonly [TypeId]: {
    readonly fields: F;
    // Of a look widened to `Look.Any` neither is known. So `F` is inferred as `unknown` from it,
    // and `Sole` says so in a sentence, where the keys of `unknown` would be `never` and the
    // error "Type 'string' is not assignable to type 'never'".
    readonly keys: unknown extends F ? string : Keys<F>;
    readonly facts: unknown extends F ? string : Facts<F>;
  };
}

/**
 * A value by condition: `rest` where no branch holds, and a branch a condition.
 *
 * @since 0.1.0
 * @category models
 */
export type Branches<V> = { readonly rest?: V } & {
  readonly [C in Cond.Any]?: V | Branches<V>;
};

/** What a field of a property takes: its value, or its value by condition. */
export type Field<K extends Key> = ValueOf<K> | Branches<ValueOf<K>>;

type Properties = { readonly [K in Key]?: Field<K> };

/**
 * What `Look.make` takes.
 *
 * @since 0.1.0
 * @category models
 */
export type Fields = Properties & { readonly [K in keyof Moved]?: Moved[K] } & {
  readonly [K in Unread]?: UnreadBy;
} & {
  readonly [E in PseudoName]?: { readonly [K in AppliesTo<E>]?: Field<K> };
} & {
  readonly mark?: Cond.Mark.Any;
  readonly contrast?: Contrast.Any | Branches<Contrast.Any>;
  readonly on?: Surface.On;
};

// A key of a pseudo-element, as a look's keys are read once `Checked` held each to the table:
// asked of the table's names, every key of every look was asked against each of them.
type Pseudo = `::${string}`;

// What `make` infers its fields against: every key a look can have, with any value. Held to
// `Fields` here, one wrong value would fail the constraint, the fields would be inferred as
// `Fields` itself, and every field of the look would be reported for one. `Checked` holds each
// field to its key, so a wrong field is one error, on that field. The key's own values stay in
// the union for an editor to offer.
type Loosely<V> = V | (string & {}) | number | object;

/* oxlint-disable anti-slop/no-unsafe-dictionary-type -- the three types below are a bound for inference that no code reads a value from: they take any value so that `Checked` is what refuses one, with a sentence */

type LooseProperties = { readonly [K in Key]?: Loosely<Field<K>> };

// A key a look does not have, a shorthand and a condition among them, is a field `Checked`
// reports too. Inside a pseudo-element it would otherwise be an excess property, which fails
// the inference of the whole look.
type LooseKeys = { readonly [key: string]: unknown };

type Written = LooseProperties &
  LooseKeys & { readonly [E: Pseudo]: (LooseProperties & LooseKeys) | Bounded<string, string> };

/* oxlint-enable anti-slop/no-unsafe-dictionary-type */

// --- A value by condition, checked --------------------------------------------------------------

type Leaf = string | number | Value<Kind, string> | Frames<string>;

// A branch nested in another is joined to it by `/`, and the literals of one key by the `&` of
// `Cond.and`. So `[Cond.and(a, b)]` and `[a]: { [b]: … }` are two ways, `a&b` and `a/b`, and the
// pair is met as two branches of one condition. Joined by `&` both were one text, which is a
// branch paired with itself.
type Join<P extends string, C> = C extends string ? (P extends "" ? C : `${P}/${C}`) : never;

// A way as the condition it is: its text, as `Cond.and` writes it.
type Amp<P extends string> = P extends `${infer Head}/${infer Tail}` ? `${Head}&${Amp<Tail>}` : P;

/** One branch of a field: the keys on its way, and its value. */
interface Branch<out P extends string, out V> {
  readonly path: P;
  readonly value: V;
}

// Every branch of a field, a nested one under both conditions. `rest` is the branch of no
// condition, or of the conditions it is nested in.
/** What `Flat` gives for branches nested past the limit: a refusal, never silence. */
interface TooDeep {
  readonly "~tooDeep": true;
}

type Flat<
  B,
  P extends string = "",
  Depth extends ReadonlyArray<unknown> = [],
> = string extends keyof B
  ? never
  : Depth["length"] extends 6
    ? TooDeep
    : {
        readonly [C in keyof B]-?: C extends "rest"
          ? Branch<P, B[C]>
          : B[C] extends Leaf
            ? Branch<Join<P, C>, B[C]>
            : Flat<B[C], Join<P, C>, readonly [...Depth, unknown]>;
      }[keyof B];

type Same<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

type Equal<A, B> =
  (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;

// `A` says at least what `B` says: every literal of `B` is implied by one of `A`.
type Says<A, B> = [Cond.Unmet<A, B>] extends [never] ? true : false;

type Both<A, B> = Says<A, B> extends true ? Says<B, A> : false;

type Covered<U, L> = true extends (U extends Branch<infer P, unknown> ? Both<Lits<P>, L> : never)
  ? true
  : false;

type Text<P extends string> = P extends "" ? "rest" : Amp<P>;

// The literals of a branch's way. `rest` has none, so every branch says more than it.
type Lits<P extends string> = P extends "" ? never : Cond.Literals<Amp<P>>;

// What is wrong between two branches of one field, as a sentence, or never.
type Between<U, PA extends string, VA, PB extends string, VB> =
  Same<PA, PB> extends true
    ? never
    : Both<Lits<PA>, Lits<PB>> extends true
      ? Same<Amp<PA>, Amp<PB>> extends true
        ? `"${Amp<PA>}" is written twice, once under one key and once nested: write one branch`
        : `"${Text<PA>}" and "${Text<PB>}" are one condition`
      : Says<Lits<PA>, Lits<PB>> extends true
        ? never
        : Says<Lits<PB>, Lits<PA>> extends true
          ? never
          : Cond.Excludes<Lits<PA>, Lits<PB>> extends true
            ? never
            : Covered<U, Lits<PA> | Lits<PB>> extends true
              ? never
              : Equal<VA, VB> extends true
                ? VA extends Var<Kind, string, string, string>
                  ? never
                  : VA extends Value<Kind, string> | Frames<string>
                    ? `"${Amp<PA>}" and "${Amp<PB>}" can both hold and their values are composed, so the types cannot tell them apart: ${Nested<PA, PB>}`
                    : never
                : `"${Amp<PA>}" and "${Amp<PB>}" can both hold and neither says more: ${Nested<PA, PB>}`;

// What to write in place of two branches that can both hold. A color by scheme is the pair an
// author most often meets this with, under "@dark" beside "@forced-colors".
type Nested<
  PA extends string,
  PB extends string,
> = `say what is drawn where both hold, by nesting one in the other: { "${Amp<PA>}": { rest: a, "${Amp<PB>}": b }, "${Amp<PB>}": c }${"@dark" extends
  | Amp<PA>
  | Amp<PB>
  ? '. A color by scheme needs no "@dark" branch: Css.lightDark(light, dark) is one value'
  : ""}`;

// Every condition is more specific than rest. Only compare conditional branches.
type Clashes<U, A = Exclude<U, Branch<"", unknown>>, B = A> =
  A extends Branch<infer PA, infer VA>
    ? B extends Branch<infer PB, infer VB>
      ? Between<U, PA, VA, PB, VB>
      : never
    : never;

// A branch whose own conditions never hold together, or that names one twice.
type Broken<U> =
  U extends Branch<infer P, unknown>
    ? P extends ""
      ? never
      : Cond.Consistent<Lits<P>> extends Wrong<infer S>
        ? `"${Amp<P>}": ${S}`
        : Twice<Amp<P>>
    : never;

type Twice<P extends string, Seen = never> = P extends `${infer Head}&${infer Tail}`
  ? Head extends Seen
    ? `"${P}" names "${Head}" twice`
    : Twice<Tail, Seen | Head>
  : P extends Seen
    ? `"${P}" names "${P}" twice`
    : never;

type Digit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";

// A text or a number that is one literal: not `string`, not `number`, not a pattern such as
// `${number}px`. A pattern is an index signature as a record's key; a literal is a property.
type OneLiteral<V extends string | number> = {} extends Record<V, 1> ? false : true;

// A value is one value: its type is what `Recipe.Drawn` says is drawn and what two branches are
// compared by.
type One<Name extends string, V> = 0 extends 1 & V
  ? Wrong<`"${Name}" has a value of type any`>
  : IsUnion<V> extends true
    ? Wrong<`"${Name}" has a value that is one of several: a value is one literal`>
    : V extends string | number
      ? OneLiteral<V> extends true
        ? [Uncanonical<V>] extends [never]
          ? V
          : Uncanonical<V> extends "long"
            ? Wrong<`"${Name}" has a value of more than 256 characters: the types read no more`>
            : Wrong<`"${Name}": "${V}" is not a number as JavaScript prints it: write ${Example<V>}`>
        : V extends { readonly "~Checked": unknown }
          ? // A number `Css.number` checked is a number when the module runs, which the run and
            // the build read as they read a literal: the types take it where its ends prove the
            // key's range (round c2: refused here, taken by the build).
            V
          : Wrong<`"${Name}" has a value widened to string or number: a value is one literal, and a number the page gives is a dynamic property: Token.dynamic`>
      : V;

// What a number is outside of, for the range of its key: a sentence's end, or never. A text with
// a unit is held to the sign alone; the build reads the number in it.
type Outside<Rg, V extends string | number> = Rg extends unknown
  ? | (Rg extends { readonly percent: false }
        ? V extends `${string}%`
          ? "takes a length that is no percentage"
          : never
        : never)
    | (Rg extends { readonly min: infer Min extends number }
        ? `${V}` extends `-${string}`
          ? `takes no value below ${Min}`
          : V extends number
            ? Under<`${V}`, `${Min}`>
            : never
        : never)
    | (V extends number
        ? | (Rg extends { readonly max: infer Max extends number }
              ? Plain<`${V}`> extends true
                ? CompareNumber<`${V}`, `${Max}`> extends 1
                  ? `takes no number above ${Max}`
                  : never
                : // JavaScript prints a number from 1e21 up with an exponent: it is above any end
                  // a key has.
                  `${V}` extends `${string}e+${string}`
                  ? `takes no number above ${Max}`
                  : never
              : never)
          | (Rg extends { readonly whole: true }
              ? `${V}` extends `${string}.${string}` | `${string}e${string}`
                ? "takes a whole number"
                : never
              : never)
          | (Rg extends { readonly nonZero: true }
              ? V extends 0
                ? "takes any whole number but 0"
                : never
              : never)
        : never)
  : never;

type Under<V extends string, Min extends string> = Min extends "0"
  ? never
  : Plain<V> extends true
    ? CompareNumber<V, Min> extends -1
      ? `takes no number below ${Min}`
      : never
    : // JavaScript prints a number above 0 and below 1e-6 with an exponent: it is below an end
      // from 1e-6 up.
      V extends `${string}e-${string}`
      ? CompareNumber<"0.000001", Min> extends 1
        ? never
        : `takes no number below ${Min}`
      : never;

// What of an anchor a key reads, from its range: a side, in an inset, and a size. A key with no
// range reads neither.
type SidedBy<Rg> = [Rg] extends [never]
  ? false
  : Rg extends { readonly anchor: true }
    ? true
    : false;

type SizedBy<Rg> = [Rg] extends [never]
  ? false
  : Rg extends { readonly anchorSize: true }
    ? true
    : false;

// What a value reads of an anchor that its key does not: a sentence's end, or never. A value
// typed `Css.Value<"length">` says nothing of what it reads, and is held when the module runs.
type Misanchored<Rg, V> =
  V extends Value<Kind, infer R>
    ? Extract<R, AnchorRead> extends infer A
      ? A extends AnchorRead<"size">
        ? SizedBy<Rg> extends true
          ? never
          : "reads no size of an anchor: Css.anchorSize is read by the insets, the sizes and the margins"
        : A extends AnchorRead
          ? SidedBy<Rg> extends true
            ? never
            : "reads no side of an anchor: Css.anchor is read by the insets"
          : never
      : never
    : never;

// One value, held to what its key reads: `Rg` is the range of the key, or never.
type Below<Name extends string, Rg, V> =
  One<Name, V> extends Wrong<infer S>
    ? Wrong<S>
    : [Misanchored<Rg, V>] extends [never]
      ? Ranged<Name, Rg, V>
      : Wrong<`"${Name}" ${Misanchored<Rg, V>}`>;

// An end of a key's range as `Proven` reads it, `""` for none.
type EndOf<Rg, E extends "min" | "max"> = Rg extends { readonly [K in E]: infer N extends number }
  ? `${N}`
  : "";

type Ranged<Name extends string, Rg, V> = V extends `#${infer Digits}`
  ? Hex<Digits> extends true
    ? V
    : Wrong<`"${Name}": "${V}" is no hex color: #rgb, #rgba, #rrggbb or #rrggbbaa`>
  : [Rg] extends [never]
    ? V
    : V extends CheckedNumber
      ? Proven<
          V,
          EndOf<Rg, "min">,
          EndOf<Rg, "max">,
          Rg extends { readonly whole: true } ? true : false
        > extends true
        ? V
        : Wrong<`"${Name}" has a number Css.number checked to ends that do not prove the key's range: check it to them`>
      : V extends string | number
        ? [Outside<Rg, V>] extends [never]
          ? V
          : Wrong<`"${Name}" ${Outside<Rg, V>}`>
        : // Each value of a list is held as one value of the key is: the run holds each so.
          V extends { readonly "~Items": infer I }
          ? [OutsideEach<Rg, I>] extends [never]
            ? V
            : Wrong<`"${Name}" ${OutsideEach<Rg, I>}`>
          : // And so is each value `Css.when` and `Css.randomItem` choose among.
            V extends { readonly "~Choices": infer I }
            ? [OutsideEach<Rg, I> | Percent<Rg, V>] extends [never]
              ? V
              : Wrong<`"${Name}" ${OutsideEach<Rg, I> | Percent<Rg, V>}`>
            : [KeptWord<Rg, V> | Percent<Rg, V>] extends [never]
              ? V
              : Wrong<`"${Name}" ${KeptWord<Rg, V> | Percent<Rg, V>}`>;

// A calculation that may be a percentage, where the key's lengths are none. A value typed
// `Css.Value<"length", string>` says nothing of it, and is held when the module runs.
type Percent<Rg, V> = Rg extends { readonly percent: false }
  ? V extends Value<"percentage", string>
    ? "takes a length that is no percentage"
    : V extends Value<"length", infer R>
      ? string extends R
        ? never
        : PercentRead extends R
          ? "takes a length that is no percentage"
          : never
      : never
  : never;

// `Outside` of each value of a list by itself.
type OutsideEach<Rg, I> = I extends string | number ? Outside<Rg, I> : KeptWord<Rg, I>;

// A name `Css.ident` made that the key's grammar keeps for itself, in any case: "AND" is "and".
// And a string `Css.str` made that is no OpenType tag, where the key reads one.
type KeptWord<Rg, V> = V extends { readonly "~Name": infer N extends string }
  ? Rg extends { readonly reserved: ReadonlyArray<infer W> }
    ? Lowercase<N> extends W
      ? `keeps "${Lowercase<N>}" for itself: a name is another word`
      : never
    : never
  : V extends { readonly "~Text": infer T extends string }
    ? Rg extends { readonly tag: true }
      ? OpenTypeTag<T> extends true
        ? never
        : `takes an OpenType tag: Css.str of 1 to 4 characters of printable ASCII, with no quote or backslash, as Css.str("TRK")`
      : never
    : never;

// `P` is the literals on the way to `B`: a value of `Css.when` is held to them.
type CheckedBranches<Name extends string, Rg, B, P extends string = never> = {
  readonly [C in keyof B]: C extends "rest"
    ? B[C] extends Leaf
      ? Schemed<Name, P, Decided<Name, P, Below<Name, Rg, B[C]>, B[C]>, B[C]>
      : Wrong<`"${Name}": "rest" is a value; a branch's own rest is written inside the branch`>
    : C extends Cond.Any
      ? Cond.Known<C> extends Wrong<infer S>
        ? Wrong<`"${Name}": ${S}`>
        : [B[C]] extends [Leaf]
          ? Schemed<
              Name,
              P | (Cond.Literals<C> & string),
              Decided<Name, P | (Cond.Literals<C> & string), Below<Name, Rg, B[C]>, B[C]>,
              B[C]
            >
          : IsUnion<B[C]> extends true
            ? Wrong<`"${Name}" has a value that is one of several: a value is one literal`>
            : [keyof B[C]] extends [never]
              ? Wrong<`"${Name}": the branch "${C}" is empty: give it a value`>
              : [Exclude<keyof B[C], "rest">] extends [never]
                ? Wrong<`"${Name}": the branch "${C}" has one value: write it without the braces`>
                : CheckedBranches<Name, Rg, B[C], P | (Cond.Literals<C> & string)>
      : Wrong<`"${Name}": "${C & string}" is no condition. A branch is keyed by a condition: [Cond.hover]`>;
};

// A color in a branch of the system's color scheme. `Css.lightDark` follows `colorScheme`, which
// a region of the page sets, and `Cond.dark` the system's setting alone: a color by scheme is
// the one value, so that a dark region of a light page draws one scheme.
// A value under forced colors that carries a color is refused there too: its color ignores the
// user's, or forced colors drop it.
type Schemed<Name extends string, P extends string, Checked, V> = [
  Extract<P, "@dark" | "!@dark" | "@forced-colors" | "!@forced-colors">,
] extends [never]
  ? Checked
  : [Extract<P, "@forced-colors" | "!@forced-colors">] extends [never]
    ? SchemedOnly<Name, P, Checked, V>
    : Name extends Tinting
      ? Wrong<`"${Name}": a color under Cond.forcedColors is written by Forced.as(value, name), with one of the 13 system colors the user's palette sets, or left to the browser`>
      : [V] extends [In["color"] | ColorSeq<V>]
        ? Wrong<`"${Name}": a color under Cond.forcedColors is written by Forced.as(value, name), with one of the 13 system colors the user's palette sets, or left to the browser`>
        : ColoredFrames<V> extends true
          ? Wrong<`"${Name}": keyframes of a color under Cond.forcedColors draw over the user's colors: leave them to the browser`>
          : Tinted<V> extends true
            ? Wrong<`"${Name}": a color under Cond.forcedColors is written by Forced.as(value, name), with one of the 13 system colors the user's palette sets, or left to the browser`>
            : SchemedOnly<Name, P, Checked, V>;

// The keys whose value carries a color, as a branch under forced colors reads them: a color, a
// shadow, a gradient or an image, a filter, a sequence of colors and keyframes.
type Tinting =
  | ForcedKey
  | "boxShadow"
  | "textShadow"
  | "filter"
  | "backdropFilter"
  | "maskImage"
  | "borderImageSource"
  | "listStyleImage"
  | "content"
  | "animationName";

type SchemedOnly<Name extends string, P extends string, Checked, V> = [
  Extract<P, "@dark" | "!@dark">,
] extends [never]
  ? Checked
  : [V] extends [In["color"] | ColorSeq<V>]
    ? [Extract<P, "@dark" | "!@dark">] extends [never]
      ? Checked
      : Wrong<`"${Name}": a color by color scheme is Css.lightDark(light, dark), which follows colorScheme as a region of the page sets it. Cond.dark follows the system's setting alone`>
    : ColoredFrames<V> extends true
      ? [Extract<P, "@dark" | "!@dark">] extends [never]
        ? Wrong<`"${Name}": keyframes of a color under forced colors draw their colors over the user's: write "none" there, or keyframes of no color`>
        : Wrong<`"${Name}": keyframes of a color by color scheme: Cond.dark follows the system's setting alone, and a region of the page can set another colorScheme. Animate Css.lightDark(light, dark) in keyframes keyed by no scheme, which follows colorScheme`>
      : Tinted<V> extends true
        ? [Extract<P, "@dark" | "!@dark">] extends [never]
          ? Wrong<`"${Name}": under forced colors its color ignores the user's, or forced colors drop it: write "none" there, or a value with no color`>
          : Wrong<`"${Name}": a color by color scheme is Css.lightDark(light, dark) inside it, which follows colorScheme as a region of the page sets it. Cond.dark follows the system's setting alone`>
        : Checked;

// A sequence of colors, as `scrollbarColor` takes: colors by scheme as a color is.
type ColorSeq<V> =
  V extends Seq<infer Ps, string>
    ? true extends (Ps[number] extends infer E ? (E extends In["color"] ? true : never) : never)
      ? V
      : never
    : never;

// Whether keyframes, or one of a list of them, set a color or a value that carries one: what the
// keys they set are, and whether a value of them carries a color (`Css.TintRead`).
/**
 * Whether keyframes, or one of a list of them, set a color or a value that carries one.
 *
 * @since 0.1.0
 * @category models
 */
export type ColoredFrames<V> =
  V extends Frames<infer P, infer R>
    ? [Extract<P, ForcedKey>] extends [never]
      ? TintRead extends R
        ? true
        : false
      : true
    : V extends List<infer I, string>
      ? true extends ColoredFrames<I>
        ? true
        : false
      : false;

/**
 * Whether a value of another kind carries a color, as `Css.TintRead` says: a shadow of a box or of
 * text, a gradient, an image of one color, a filter with a shadow, and a list or a choice of one.
 *
 * @since 0.1.0
 * @category models
 */
export type Tinted<V> =
  V extends Value<"color", string>
    ? false
    : V extends Value<"shadow" | "textShadow", string>
      ? true
      : V extends Value<Kind, infer R>
        ? TintRead extends R
          ? true
          : false
        : false;

// A value of `Css.when` in a branch, held to the literals on the way to it: a test it asks that
// never holds there, or holds wherever they do, decides nothing.
type Decided<Name extends string, P extends string, Checked, V> =
  V extends Asks<infer U>
    ? [Undecided<P, U>] extends [never]
      ? Checked
      : Undecided<P, U> extends Wrong<infer S>
        ? Wrong<`"${Name}": ${S}`>
        : Checked
    : Checked;

/**
 * What a constructor says of a value by condition. A refusal is a sentence in place of the field.
 *
 * @since 0.1.0
 * @category models
 */
export type CheckedValue<Name extends string, Rg, V> = 0 extends 1 & V
  ? Wrong<`"${Name}" has a value of type any`>
  : [V] extends [Leaf]
    ? Below<Name, Rg, V>
    : IsUnion<V> extends true
      ? Wrong<`"${Name}" has a value that is one of several: a value is one literal`>
      : TooDeep extends Flat<V>
        ? Wrong<`"${Name}": branches nest six levels at most: join conditions with Cond.and`>
        : string extends keyof V
          ? Wrong<`"${Name}": a branch is a condition, and this key was widened to string`>
          : [keyof V] extends [never]
            ? Wrong<`"${Name}" has no value: give it one, or leave the key out`>
            : [Exclude<keyof V, "rest">] extends [never]
              ? Wrong<`"${Name}" has one value: write it without branches`>
              : [Broken<Flat<V>>] extends [never]
                ? [Clashes<Flat<V>>] extends [never]
                  ? [Visits<Name, Flat<V>>] extends [never]
                    ? [VisitedOver<Name, Flat<V>>] extends [never]
                      ? CheckedBranches<Name, Rg, V>
                      : Wrong<`"${Name}": a browser draws a visited link's color with the alpha of its color where it is not visited, a mix the check does not read: make the color outside Cond.visited opaque`>
                    : Wrong<`"${Name}": a browser draws only an opaque color on a visited link: a look writes color alone under Cond.visited`>
                  : Wrong<`"${Name}": ${Clashes<Flat<V>>}`>
                : Wrong<Broken<Flat<V>>>;

// Whether a field that no browser draws on a visited link has a branch for one. `!:visited` is
// every other element, and takes any property.
type Visits<Name, U> = Name extends Visitable
  ? never
  : U extends Branch<infer P, unknown>
    ? P extends `${infer Before}:visited${string}`
      ? Before extends `${string}!`
        ? never
        : true
      : never
    : never;

// A text color by Cond.visited that is translucent in a branch of no visit: the engines draw the
// visited color with that alpha (round neon M3: rgb(0 0 0 / 0.58) beside #005fcc drew 2.66:1 in
// Firefox). `true` for such a branch, and `never` where there is none.
type VisitedOver<Name, U> = Name extends Visitable
  ? [Visited<U>] extends [never]
    ? never
    : U extends Branch<infer P, infer W>
      ? P extends `${infer Before}:visited${string}`
        ? Before extends `${string}!`
          ? Translucent<W>
          : never
        : Translucent<W>
      : never
  : never;

// The branches of a field that hold on a visited link.
type Visited<U> =
  U extends Branch<infer P, unknown>
    ? P extends `${infer Before}:visited${string}`
      ? Before extends `${string}!`
        ? never
        : true
      : never
    : never;

// `true` for a color that lets what is under it show, but is not clear: a clear one draws nothing
// visited either, which the build reads.
type Translucent<W> = W extends "transparent"
  ? never
  : W extends { readonly "~Alpha": 0 }
    ? never
    : false extends Opaque<W>
      ? true
      : never;

// The longhands a key sets that another key of the same record sets too: a group and one of
// its longhands. A longhand is asked of the groups alone, which are read once for the record:
// asked of every other key, a look of n keys costs n * n.
type Overlap<F, K> = K extends GroupName
  ? Extract<Sets<K>, Extract<keyof F, PropName> | Sets<Exclude<Extract<keyof F, GroupName>, K>>>
  : Extract<K, GroupSets<F>>;

type GroupSets<F> = Sets<Extract<keyof F, GroupName>>;

// Where a key takes a composed value, the constructors to reach for, from the generated table:
// nothing else says that `transitionProperty` is written with `Css.props`, or that a corner's
// two radii are a `Css.seq`.
type Hint<K extends Key> = HintOf<K>;

type Colored =
  ': a color is written as hex ("#0068d6"), or made by Css.rgb, Css.oklch, Css.mix and Css.lightDark';

// The conditions on `K` below are written `[K] extends [...]`: a condition on `K` alone is
// distributive, and where the alias is checked the compiler reads it once for every key of the
// table.
//
// What to write in place of a text the key does not take, where the text says what was meant:
// CSS written as it is in a stylesheet. Nothing else names the constructor to reach for.
type Advice<K extends Key, V extends string> = [K] extends [keyof Physical]
  ? V extends keyof Physical[K]
    ? `: it is a physical keyword. Write "${Physical[K][V] & string}", which means the same in a horizontal writing mode from left to right and follows the flow in every other`
    : Unheard<K, V>
  : Unheard<K, V>;

// A keyword a specification gives the key and no engine reads, which is no typo.
type Unheard<K extends Key, V extends string> = [K] extends [keyof UnreadWords]
  ? V extends UnreadWords[K]
    ? `: a specification gives the keyword, and ${UnreadBy}`
    : AdviceOf<K, V>
  : AdviceOf<K, V>;

type AdviceOf<K extends Key, V extends string> = V extends `calc(${string}`
  ? ": a computed value is made by Css.plus, Css.minus, Css.times and Css.over"
  : V extends `${"min" | "max" | "clamp"}(${string}`
    ? ": values are compared by Css.min and Css.max"
    : V extends `var(${string}`
      ? ": a custom property is a token, made by Token.vars and read by its name"
      : V extends `${"rgb" | "rgba" | "hsl" | "hsla" | "oklch" | "color-mix" | "light-dark"}(${string}`
        ? Colored
        : [K] extends ["animationName"]
          ? ": Motion.keyframes makes a value it takes"
          : [K, V] extends [GroupName, `${string} ${string}`]
            ? ": a key takes one value. Where CSS takes several, write the longhands"
            : Hint<K> extends ""
              ? V extends `${number} / ${number}`
                ? ": a ratio is made by Css.ratio(16, 9)"
                : V extends `${string} ${string}`
                  ? [K] extends [GroupName]
                    ? ": a key takes one value. Where CSS takes several, write the longhands"
                    : ""
                  : "color" extends KindsOf<K>
                    ? Colored
                    : ""
              : Hint<K>;

// What a value of another kind is told: the constructors of the key's values, and where a list
// is the one constructor, the text a value of it is written as.
type KindHint<K extends Key> =
  Hint<K> extends ": Css.list makes a value it takes"
    ? "time" extends KindsOf<K>
      ? ': a time is written with its unit ("1s"), and Css.list makes a list of them'
      : "length" extends KindsOf<K>
        ? ': a length is written with its unit ("1px"), and Css.list makes a list of them'
        : Hint<K>
    : Hint<K>;

// A list or a sequence its key does not take: one of values that are not the key's, or one
// where the key takes a single value.
//
// `N` is the key's name, given beside the key in this alias and the next. A sentence that held
// `K` itself beside a kind and a hint is, where the alias is checked, every key of the table
// with every kind and every hint: half of what the module took to check.
type Several<N extends string, K extends Key, Kd extends "list" | "seq"> = [Kd] extends [KindsOf<K>]
  ? [Kd] extends ["list"]
    ? `"${N}" takes a list of its own values, and one of these is none`
    : `"${N}" does not take these values one after another: a sequence is the key's own, each value in its place`
  : `"${N}" takes no ${[Kd] extends ["list"] ? "list" : "sequence"} of values${Hint<K>}`;

// A value its key does not take, as a sentence that names it. Of branches, each value the key
// does not take is its sentence, so the error is on the branch that is wrong.
type Mistaken<N extends string, K extends Key, V> =
  V extends Value<infer Kd, string>
    ? Kd extends "list" | "seq"
      ? Wrong<Several<N, K, Kd>>
      : Wrong<`"${N}" takes no value of the kind "${Kd}"${KindHint<K>}`>
    : V extends `${number}`
      ? Wrong<`"${N}" does not take "${V}": a number is written as a number (${V}), and a length, a time or an angle with its unit ("${V}px", "${V}ms")`>
      : V extends string
        ? Wrong<`"${N}" does not take "${V}"${Advice<K, V>}`>
        : V extends number
          ? Wrong<`"${N}" does not take ${V}${"length" extends KindsOf<K> ? `: a length is written with its unit ("${V}px")` : Hint<K>}`>
          : V extends object
            ? { readonly [C in keyof V]: [V[C]] extends [ValueOf<K>] ? V[C] : Mistaken<N, K, V[C]> }
            : Field<K>;

// A field whose values are the key's is checked as branches are; one with a value the key does
// not take is that value's sentence first.
type CheckedField<K extends Key, V> = [V] extends [Field<K>]
  ? CheckedValue<K, RangeOf<K>, V>
  : V extends ReadonlyArray<unknown>
    ? Wrong<`"${K}" takes one value, or its values by condition: { rest, [condition]: value }. A list is neither`>
    : V extends Leaf
      ? Mistaken<K, K, V>
      : V extends object
        ? [Leaves<V>] extends [ValueOf<K>]
          ? CheckedValue<K, RangeOf<K>, V>
          : Mistaken<K, K, V>
        : Field<K>;

// The key that leads the set of lists a key is one of: `animationName` for a duration.
type Lead = keyof Parallel;

type LeadOf<K> = K extends Lead
  ? K
  : { readonly [L in Lead]: K extends Parallel[L] ? L : never }[Lead];

// How many values a field is: the count of each list in it, and `Alone` for what is no list.
type CountIn<V, Alone> = Leaves<V> extends infer W ? (W extends Count<infer N> ? N : Alone) : never;

// The counts of one set's lists in a record. The key that leads the set is one value where it
// is no list; another key that is one value is the value of each, and counts for nothing.
type Counts<F, L extends Lead> =
  | (L extends keyof F ? CountIn<F[L], 1> : never)
  | { readonly [K in keyof F & Parallel[L]]: CountIn<F[K], never> }[keyof F & Parallel[L]];

// Every key of a set.
type InSet = Lead | Parallel[Lead];

// What is wrong between the lists of a key's set, as a sentence, or never.
type Uneven<F, K> = UnevenOf<Counts<F, LeadOf<K>>, LeadOf<K>>;

type UnevenOf<N, L extends string> = [N] extends [never]
  ? never
  : number extends N
    ? `a browser reads the lists beside "${L}" side by side, and one of these is of a length the types do not know: write the list where the look is made`
    : IsUnion<N> extends true
      ? `a browser reads the lists beside "${L}" side by side, and these are not of one length: each has as many values as "${L}", or is one value for every one of them`
      : never;

// What is wrong between the lists of one set in a record, or never: nothing is asked of a set
// the record sets no key of.
type UnevenSet<F, L extends Lead, Keys> = [Extract<Keys, L | Parallel[L]>] extends [never]
  ? never
  : UnevenOf<Counts<F, L>, L>;

/**
 * What is said of the fields of looks put together, of the lists a browser reads side by side:
 * a sentence where two of one set are not of one length, as `Look.make` says of one look's.
 *
 * @since 0.1.0
 * @category models
 */
export type Even<F, Keys = keyof F> = [UnevenIn<F, Keys>] extends [never]
  ? [UnevenUnder<F, Keys>] extends [never]
    ? unknown
    : Wrong<`together, ${UnevenUnder<F, Keys> & string}`>
  : Wrong<`together, ${UnevenIn<F, Keys> & string}`>;

// What is wrong between the lists of a record's sets, or never.
type UnevenIn<F, Keys> = [Extract<Keys, InSet>] extends [never]
  ? never
  : { readonly [L in Lead]: UnevenSet<F, L, Keys> }[Lead];

// The same of each pseudo-element's fields: those of `::before` are read side by side too.
type UnevenUnder<F, Keys> = {
  readonly [E in Extract<Keys, Pseudo> & keyof F]: UnevenIn<F[E], keyof F[E]> extends infer S
    ? [S] extends [never]
      ? never
      : `under "${E}", ${S & string}`
    : never;
}[Extract<Keys, Pseudo> & keyof F];

/**
 * The fields of a look a browser reads side by side, flat: a key of a set at the element's own,
 * and `"::before|animationName"` for one under a pseudo-element. What a recipe holds across the
 * combinations of its variants.
 *
 * @since 0.1.0
 * @category models
 */
export type Side<F> = {
  readonly [K in Extract<keyof F, InSet> | PseudoPairs<F>]: K extends `${infer E}|${infer P}`
    ? E extends keyof F
      ? P extends keyof F[E]
        ? F[E][P]
        : never
      : never
    : K extends keyof F
      ? F[K]
      : never;
};

type PseudoPairs<F> = {
  readonly [E in Extract<keyof F, Pseudo>]: `${E}|${Extract<keyof F[E], InSet> & string}`;
}[Extract<keyof F, Pseudo>];

type SideKey<P extends string, K extends string> = P extends "" ? K : `${P}|${K}`;

type SidePrefix<R> = {
  readonly [K in keyof R]: K extends `${infer E}|${string}` ? E : "";
}[keyof R];

// The counts of one set's lists in a flat record, at one element or pseudo-element.
type SideCounts<R, P extends string, L extends Lead> =
  | (SideKey<P, L> extends keyof R ? CountIn<R[SideKey<P, L>], 1> : never)
  | {
      readonly [K in Parallel[L]]: SideKey<P, K> extends keyof R
        ? CountIn<R[SideKey<P, K>], never>
        : never;
    }[Parallel[L]];

/**
 * What is wrong between the lists of a flat record of `Side`, as a sentence, or never.
 *
 * @since 0.1.0
 * @category models
 */
export type UnevenSide<R> = {
  readonly [P in SidePrefix<R> & string]: {
    readonly [L in Lead]: UnevenOf<SideCounts<R, P, L>, L>;
  }[Lead] extends infer S
    ? [S] extends [never]
      ? never
      : P extends ""
        ? S
        : `under "${P}", ${S & string}`
    : never;
}[SidePrefix<R> & string];

// The keys of the fields of each look of a list.
type KeysOfAll<Ls> = Ls extends readonly [infer Head, ...infer Tail]
  ? keyof FieldsOf<Head> | KeysOfAll<Tail>
  : never;

// A key of no set is asked that alone, here: asked through an alias, every key of every look
// was one more type.
type CheckedProperty<F, K extends keyof F & Key> = [Overlap<F, K>] extends [never]
  ? [K] extends [InSet]
    ? [Uneven<F, K>] extends [never]
      ? CheckedField<K, F[K]>
      : Wrong<`"${K}": ${Uneven<F, K>}`>
    : CheckedField<K, F[K]>
  : WrongKeys<
      "this key and another of this look set one longhand: write the longhands",
      Overlap<F, K>
    >;

// Whether a field has a branch of a state of a cue: no element outside `::cue` is in one, so the
// branch would never hold, or always hold where it is negated.
type Cued<V> = V extends Leaf
  ? false
  : [Extract<Cond.Literals<Conds<V>>, CueState | `!${CueState}`>] extends [never]
    ? false
    : true;

type CueState = ":past" | ":future" | ":current";

type CueOnly =
  'Cond.past, Cond.future and Cond.current are states of a caption\'s cue: a branch under "::cue" asks them, and no element outside it is in one';

// The pseudo-elements the engine draws in colors of its own where the author sets a color alone:
// highlighted text, and a button or a picker it fills. A file input's button drew #767676 on
// Chromium's rgb(239, 239, 239), 3.95:1, read on the input's white (round c3 K2b).
type EngineColored =
  | "::selection"
  | "::target-text"
  | "::search-text"
  | "::spelling-error"
  | "::grammar-error"
  | `::highlight(${string})`
  | "::file-selector-button"
  | "::picker(select)";

type CheckedProperties<E extends string, F> = [keyof F] extends [never]
  ? Wrong<`"${E}" has no field: give it one, or leave it out`>
  : {
      readonly [K in keyof F]-?: {} extends Pick<F, K>
        ? Wrong<`"${K & string}" is optional: a look's fields are all there`>
        : K extends Constructed
          ? // A part of a view transition times the browser's animation of it, as its rule
            // does (ViewTransition.make): its animation keys are the document's.
            E extends `::view-transition${string}`
            ? K extends `animation${string}`
              ? CheckedPropertyKey<E, F, K>
              : Wrong<`"${K & string}" ${ConstructedBy[K]}`>
            : K extends `background${string}`
              ? Wrong<`"${K & string}" ${ConstructedBy[K]}. A pseudo-element takes a surface's look as its value: "${E}": ${E extends EngineColored ? "Surface.own({ fill, ink })" : "Look.merge(Surface.decor({ fill }), Look.make({ content }))"}`>
              : Wrong<`"${K & string}" ${ConstructedBy[K]}`>
          : K extends "color" | "WebkitTextFillColor"
            ? E extends EngineColored
              ? Wrong<`"${K}" of ${E} is a Surface's ink: the engine draws ${E} in colors of its own the build does not read, so give it a Surface's look, Surface.own({ fill, ink }), whose ink the build reads on its fill`>
              : CheckedPropertyKey<E, F, K>
            : CheckedPropertyKey<E, F, K>;
    };

// What a key of a pseudo-element's look says of its field.
type CheckedPropertyKey<E extends string, F, K extends keyof F> = [Narrowed<K, F[K]>] extends [
  never,
]
  ? K extends AppliesTo<E>
    ? E extends "::cue"
      ? CheckedProperty<F, K>
      : Cued<F[K]> extends true
        ? Wrong<CueOnly>
        : K extends Heeded
          ? Owed<F[K], CheckedProperty<F, K>, Unowed<E, K, F[K]>>
          : CheckedProperty<F, K>
    : K extends Key
      ? Wrong<`no browser applies "${K}" to ${E}: scripts/engines.json has what a declaration of it changes there in Chromium, Firefox and WebKit`>
      : Wrong<`"${K & string}" is not a property of a pseudo-element's look`>
  : Wrong<Narrowed<K, F[K]>>;

/**
 * What `Look.make` says of its fields: an unknown key's type is the sentence the author reads.
 * `W` names the keys a constructor writes that a look does not, which a Surface constructor holds
 * its own fields to.
 *
 * @since 0.1.0
 * @category models
 */
export type Checked<F, W extends string = never> = string extends keyof F
  ? Wrong<"a look's keys are literals: these were widened to string">
  : IsUnion<F> extends true
    ? Wrong<"these fields are one of several records: a look is one record. A choice a view makes is a variant of a recipe">
    : {
        readonly [K in keyof F]-?: K extends symbol
          ? // A look's own key: `{ ...look, color }` is the fields of none.
            Wrong<"a look is not spread into the fields of another: Look.merge(a, b) puts two looks together, and Look.replace(a, b) replaces keys of one">
          : {} extends Pick<F, K>
            ? Wrong<`"${K & string}" is optional: a look's fields are all there`>
            : K extends Key
              ? // One test of the few keys a constructor writes or a look takes narrowly: asked of
                // each key in turn, the two checks cost every look of the package a tenth more.
                K extends Narrow
                ? K extends Exclude<Constructed, W>
                  ? Wrong<`"${K}" ${ConstructedBy[K]}`>
                  : [Narrowed<Exclude<K, W>, F[K]>] extends [never]
                    ? K extends W
                      ? // What a constructor writes is its own: `Reveal.onHover` hides by the
                        // pointer, and a decor's fill and opacity may change under it.
                        CheckedProperty<F, K>
                      : CheckedKey<F, K>
                    : Wrong<Narrowed<Exclude<K, W>, F[K]>>
                : CheckedKey<F, K>
              : K extends keyof PseudoMoved
                ? Wrong<`"${K}": ${PseudoMoved[K]}`>
                : K extends PseudoName
                  ? [PseudoProblem<K>] extends [never]
                    ? F[K] extends { readonly [TypeId]: { readonly fields: infer P } }
                      ? PseudoSurface<K, P, F[K]>
                      : CheckedProperties<K, F[K]>
                    : Wrong<PseudoProblem<K> & string>
                  : K extends "mark"
                    ? F[K]
                    : K extends "contrast"
                      ? CheckedContrast<F[K]>
                      : K extends "on"
                        ? CheckedOn<F[K]>
                        : K extends keyof Moved
                          ? Wrong<Moved[K]>
                          : K extends Unread
                            ? Wrong<UnreadBy>
                            : K extends `--${string}`
                              ? Wrong<"a token is assigned by Token.theme: Look.merge(look, Token.theme(group, values))">
                              : K extends `::${string}`
                                ? Wrong<`"${K}" is no pseudo-element a look draws: scripts/engines.json has those the engines read, and README.md names each`>
                                : K extends Cond.Any
                                  ? Wrong<`"${K}" is a condition: a value by condition is written in its property, color: { rest, [condition]: value }`>
                                  : Wrong<`"${K & string}" is not a property a look sets`>;
      };

// The keys a constructor writes, and those a look takes in a narrow form only.
type Narrow =
  | Constructed
  | "opacity"
  | "filter"
  | "backdropFilter"
  | "mixBlendMode"
  | "scrollBehavior"
  | "textDecorationThickness"
  | "WebkitTextStrokeWidth"
  | "fontSize"
  | "rotate"
  | "zoom"
  | "scale"
  | TextKey;

// The keys of text: under forced colors `Forced.as` gives them `currentColor` alone, and text by
// name is a surface's `Forced.pair`.
type TextKey =
  | "color"
  | "WebkitTextFillColor"
  | "textDecorationColor"
  | "textEmphasisColor"
  | "caretColor";

// What a key of the table says of its field.
type CheckedKey<F, K extends keyof F & Key> =
  Cued<F[K]> extends true
    ? Wrong<CueOnly>
    : K extends Heeded
      ? Owed<F[K], CheckedProperty<F, K>, Unowed<"", K, F[K]>>
      : CheckedProperty<F, K>;

// The keys a look takes in a narrow form only, which the accessibility check reads exactly: an
// opacity that is a number (S4), a filter of shadows, a backdrop's of blurs and shadows, and no
// blend (S5). A `Surface.decor` takes any. `never` where the field is taken, and the sentence
// where it is not.
type Narrowed<K, V> = K extends "opacity"
  ? [Exclude<Leaves<V>, number>] extends [never]
    ? never
    : "an opacity is a number literal: the check reads a token, a calculation or a part's fact of it nowhere exactly. A Surface.decor takes any"
  : K extends "filter"
    ? [Exclude<StepsIn<V>, "dropShadow">] extends [never]
      ? never
      : "a filter, blend or mask changes the colors of text after they are checked: draw it on a Surface.decor. A look's filter is Css.filter({ dropShadow })"
    : K extends "backdropFilter"
      ? [Exclude<StepsIn<V>, "dropShadow" | "blur">] extends [never]
        ? never
        : "a backdrop filter of a look takes blur and dropShadow alone: the others change the colors text is read over"
      : K extends "mixBlendMode"
        ? [Exclude<Leaves<V>, "normal">] extends [never]
          ? never
          : 'a filter, blend or mask changes the colors of text after they are checked: draw it on a Surface.decor. A look\'s mixBlendMode is "normal"'
        : K extends "scrollBehavior"
          ? [Extract<Leaves<V>, "smooth">] extends [never]
            ? never
            : "smooth scrolling is written by Motion.smoothScroll, which stops it under reduced motion"
          : K extends TextKey
            ? [Exclude<ForcedNames<Leaves<V>>, "currentColor">] extends [never]
              ? K extends "color" | "WebkitTextFillColor"
                ? [Extract<Leaves<V>, EngineInk>] extends [never]
                  ? never
                  : "a text color of initial or revert draws the engine's own color, which the check does not read: write a color, or inherit or unset for the color around it"
                : never
              : "text under forced colors is a surface's Forced.pair: on a key of text, Forced.as takes currentColor alone"
            : K extends "textDecorationThickness"
              ? [Exclude<Canonical<Leaves<V>>, ThinLine>] extends [never]
                ? never
                : "a decoration thicker than 0.15em or 2px can cover the glyphs it runs through, in a color the contrast check does not read: a look's textDecorationThickness is auto, from-font, or a length of at most 0.15em or 2px"
              : K extends "WebkitTextStrokeWidth"
                ? [Exclude<Canonical<Leaves<V>>, NoLength | Wide>] extends [never]
                  ? never
                  : "a text stroke paints over the glyphs in a color the contrast check does not read: a look writes no stroke of text, WebkitTextStrokeWidth 0 alone"
                : K extends "fontSize"
                  ? [Unscaled<Leaves<V>>] extends [never]
                    ? ScaleBranched<V>
                    : "a text size is a size of a type scale, TypeScale.make(sizes), a token whose default is one, or inherit: the scale checks each size once against what zoom owes a reader (WCAG 2.2 1.4.4)"
                  : K extends "rotate"
                    ? TurnBranched<V>
                    : K extends "zoom" | "scale"
                      ? FactorBranched<V>
                      : never;

// The keywords of a text color that draw the engine's color, not the color around the text
// (round neon C9: initial drew black text on a dark region at 1.11:1).
type EngineInk = "initial" | "revert" | "revert-layer" | "revert-rule";

// A leaf of a text size that is no size of a type scale: neither a size, a token whose default
// is one, nor a keyword every property takes.
type Unscaled<L> = L extends Wide
  ? never
  : L extends { readonly "~Size": string }
    ? never
    : L extends Var<"length", string, string, string, infer A>
      ? string extends A
        ? L
        : "sized" extends A
          ? never
          : L
      : L;

// The conditions zoom moves the window across: a width, a height or a density of the window, and
// a size of a container (SC118's `zoomBranched`).
type WindowLit =
  | `${string}@min-width:${string}`
  | `${string}@min-height:${string}`
  | `${string}@min-resolution:${string}`
  | `${string}~min-inline-size(${string}`
  | `${string}~min-block-size(${string}`;

// Whether branches hold a condition of the window at any depth.
type ByWindow<V> = V extends Leaf
  ? false
  : true extends { readonly [C in keyof V]: C extends WindowLit ? true : ByWindow<V[C]> }[keyof V]
    ? true
    : false;

// The number of a size literal in a unit, or never: the size as written, or each bound of a
// `Css.fluid`, and a size keyword as the CSS pixels engines draw it at, the least of Chromium's
// table and of CSS Fonts 4's ratios for the least, and the larger for the most.
type AmountIn<L, U extends string> =
  | (L extends { readonly "~Size": `${infer N}${U}` } ? (N extends `${number}` ? N : never) : never)
  | (L extends { readonly "~SizeMost": `${infer N}${U}` }
      ? N extends `${number}`
        ? N
        : never
      : never)
  | (U extends "px"
      ? L extends { readonly "~Size": infer K extends keyof KeywordPx }
        ? KeywordPx[K]
        : never
      : never);

// The sizes keywords are drawn at, in CSS pixels at a size of 16px: the least of Chromium's table
// (9, 10, 13, 16, 18, 24, 32, 48) and of CSS Fonts 4's ratios, and the larger of the two.
interface KeywordPx {
  readonly "xx-small": "9" | "9.6";
  readonly "x-small": "10" | "12";
  readonly small: "13" | "14.23";
  readonly medium: "16";
  readonly large: "18" | "19.2";
  readonly "x-large": "24";
  readonly "xx-large": "32";
  readonly "xxx-large": "48";
}

// Whether two sizes are more than 2.5 times apart: 2 × the larger above 5 × the smaller.
type Apart<A extends string, B extends string> =
  CompareNumber<Sum<B, B>, Sum<Sum<Sum<A, A>, Sum<A, A>>, A>> extends 1 ? true : false;

// The sizes of one unit across branches of the window more than 2.5 times apart.
type ApartIn<N extends string> = true extends {
  readonly [A in N]: { readonly [B in N]: Apart<A, B> }[N];
}[N]
  ? true
  : false;

/**
 * A text size branched by the window or a container whose sizes of one unit are more than 2.5
 * times apart: zoom moves the window across the condition, so zoom to 500% may not double the
 * text (WCAG 2.2 1.4.4, SC118). Sizes of px, rem, pt and the size keywords are read in pixels,
 * a `Css.fluid` by both its bounds; an em, a percentage and `inherit` are refused, being shares of
 * the size around. A calculation the build reads.
 */
type ScaleBranched<V> =
  ByWindow<V> extends true
    ? [Around<Leaves<V>>] extends [never]
      ? ApartBranched<V>
      : "a text size branched by a width, a height or a density of the window, or a size of a container, is of no em, %, or inherit: each is a share of the size around, which may be branched by the window too, and the two multiply (WCAG 2.2 1.4.4). Write the size in rem, px or pt"
    : never;

// A leaf of a text size that is a share of the size around: an em or a percentage, as written
// or as a bound of a `Css.fluid`, and the keywords that take the size around (round keys2 Z3:
// 1rem or 2.4rem around 1em or 2.4em, each within 2.5 times, drew text at 0.34 of its size at
// 200% zoom in Chromium and WebKit).
type Around<L> =
  | (L extends { readonly "~Size": `${string}rem` }
      ? never
      : L extends { readonly "~Size": `${string}${"em" | "%"}` }
        ? L
        : never)
  | (L extends { readonly "~SizeMost": `${string}rem` }
      ? never
      : L extends { readonly "~SizeMost": `${string}${"em" | "%"}` }
        ? L
        : never)
  | Extract<L, "inherit" | "unset" | "revert" | "revert-layer" | "revert-rule">;

// A number doubled.
type Doubled<N extends string> = Sum<N, N>;

// The sizes of some leaves in thirds of a CSS pixel, so sizes of px, rem, pt and keywords are
// compared together as the build compares them: 16px a rem, 4/3px a point (round keys2: medium
// beside 3rem, and 12pt beside 41px, were taken by the types and refused by the build).
type Thirds<L> =
  | (AmountIn<L, "px"> extends infer N extends string ? ThirdsOf<N, 1> : never)
  | (AmountIn<L, "pt"> extends infer N extends string ? ThirdsOf<N, 2> : never)
  | (AmountIn<L, "rem"> extends infer N extends string ? ThirdsOf<N, 3> : never);

// Each number of a union in thirds of a pixel: of px (1), of pt (2) or of rem (3).
type ThirdsOf<N extends string, U extends 1 | 2 | 3> = N extends string
  ? U extends 1
    ? Sum<Doubled<N>, N>
    : U extends 2
      ? Doubled<Doubled<N>>
      : Doubled<Doubled<Doubled<Doubled<Sum<Doubled<N>, N>>>>>
  : never;

// The sizes of a branch by the window that are more than 2.5 times apart.
type ApartBranched<V> =
  ByWindow<V> extends true
    ? true extends ApartIn<Thirds<Leaves<V>>>
      ? "a text size branched by a width, a height or a density of the window, or a size of a container, draws its branches within 2.5 times of each other: zoom moves the window across the condition, so zoom to 500% may not double the text (WCAG 2.2 1.4.4)"
      : never
    : never;

// The factors of some leaves of `zoom` or `scale` written as numbers, an identity as 1.
type Factors<L> = L extends number
  ? `${L}` extends `-${string}`
    ? never
    : `${L}`
  : L extends "none" | "normal" | "reset"
    ? "1"
    : never;

/**
 * A `zoom` or a `scale` branched by the window or a container whose factors written as numbers
 * are more than 2.5 times apart, as the build reads them with the text size (SC118). A factor of a
 * percentage or of two axes the build reads.
 */
type FactorBranched<V> =
  ByWindow<V> extends true
    ? true extends ApartIn<Factors<Leaves<V>>>
      ? "a zoom or a scale branched by a width, a height or a density of the window, or a size of a container, keeps its factors within 2.5 times of each other: zoom moves the window across the condition, so zoom to 500% may not double the text (WCAG 2.2 1.4.4)"
      : never
    : never;

/**
 * A turn out of the plane branched by the window or a container: it draws the text edge-on by a
 * factor a perspective around it changes, which the build does not read, and zoom moves the window
 * across the condition (round keys2 Z4: 84deg about y under 60rem drew text at a tenth of its
 * width at 200% and 500% zoom). A turn in the plane is an angle, `"45deg"`.
 */
type TurnBranched<V> =
  ByWindow<V> extends true
    ? [Extract<Leaves<V>, Value<"turned", string>>] extends [never]
      ? never
      : 'a turn out of the plane, Css.turned, branched by a width, a height or a density of the window, or a size of a container, draws the text edge-on by a factor the build does not read: zoom moves the window across the condition, so zoom to 500% may not double the text (WCAG 2.2 1.4.4). Turn it in the plane, "45deg", or branch it by a condition zoom does not move'
    : never;

// A leaf written as JavaScript prints it: one that is not is refused by the spelling's sentence,
// which `One` says after this (round c3: "0.150em" was refused for its thickness).
type Canonical<L> = L extends string | number ? ([Uncanonical<L>] extends [never] ? L : never) : L;

// No length, in any unit.
type NoLength = 0 | "0" | "0px" | "0em" | "0rem";

// A thickness of a decoration that covers no glyph: the font's, or at most 0.15em or 2px (round
// c2 N1: 1.5em of a line-through in the ground's color left no glyph pixel in three engines;
// round c3: 1px and 2px are a link's underline, as Tailwind's decoration-1 and decoration-2).
type ThinLine =
  | "auto"
  | "from-font"
  | Wide
  | NoLength
  | `0.0${string}em`
  | "0.1em"
  | `0.1${0 | 1 | 2 | 3 | 4}${string}em`
  | "0.15em"
  | `${0 | 1}${"" | `.${string}`}px`
  | "2px";

// The names forced colors draw the values `Forced.as` made of.
type ForcedNames<L> = L extends { readonly "~ForcedAs": infer N } ? N : never;

/**
 * The functions the filters of some values apply, `"unknown"` for a value that is no
 * `Css.filter` one: what a decor branched by the pointer is held to.
 *
 * @since 0.1.0
 * @category models
 */
export type FilterSteps<W> = StepsIn<W>;

// The functions the filters of a field apply: a keyword applies none, and a value that is no
// `Css.filter` one the check does not know.
type StepsIn<V> =
  Leaves<V> extends infer L
    ? L extends Steps<infer S>
      ? S
      : L extends Value<"filter" | "url", string>
        ? "unknown"
        : L extends { readonly "~Items": infer I }
          ? StepsIn<I>
          : // A keyword, or a value of another kind, which the key's own check refuses.
            never
    : never;

// The fields of a look whose pseudo-element holds a Surface's look: that look's own fields, less
// its statements, which are the element's. A look of no pseudo-element is its fields as written.
type Unwrapped<F> = [Extract<keyof F, Pseudo>] extends [never]
  ? F
  : {
      readonly [K in keyof F]: K extends Pseudo
        ? F[K] extends { readonly [TypeId]: { readonly fields: infer P } }
          ? Omit<P, "surface" | "contrast">
          : F[K]
        : F[K];
    };

// A Surface's look under a pseudo-element: its fill and ink drawn there, keys the pseudo-element
// applies, its statements left to the element.
// A look given to a pseudo-element, made and checked by its own constructor: a Surface's, the
// transitions `Motion.transitions` writes, fields, or a merge of them, of keys the pseudo-element
// applies.
type PseudoSurface<E extends string, P, V> = [
  Exclude<keyof P, AppliesTo<E> | `transition${string}` | "surface" | "contrast">,
] extends [never]
  ? E extends EngineColored
    ? "surface" extends keyof P
      ? V
      : [Extract<keyof P, "color" | "WebkitTextFillColor">] extends [never]
        ? V
        : Wrong<`the color of ${E} is a Surface's ink: the engine draws ${E} in colors of its own the build does not read, so give it a Surface's look, Surface.own({ fill, ink })`>
    : V
  : Wrong<`"${E}" takes a look of keys it applies: ${Exclude<keyof P, AppliesTo<E> | `transition${string}` | "surface" | "contrast"> & string} is none`>;

// What the colors of an element draw: a value of `Contrast`, or such values by condition.
type CheckedContrast<V> = V extends typeof Contrast.large
  ? Wrong<'"contrast": Contrast.large is a look of its own, with the size it states: Look.merge(Contrast.large({ fontSize }), look)'>
  : [StatedLeaves<V>] extends [Contrast.Any]
    ? V extends Contrast.Any
      ? V
      : [Exclude<keyof V, "rest">] extends [never]
        ? Wrong<'"contrast" has one value: write it without branches'>
        : V
    : Wrong<'"contrast" takes Contrast.text, Contrast.mark, Contrast.nothing({ because }) or Contrast.inactive, or those by condition'>;

type StatedLeaves<V> = V extends Contrast.Any
  ? V
  : V extends object
    ? { readonly [C in keyof V]: StatedLeaves<V[C]> }[keyof V]
    : V;

// The surfaces an element lies on.
// `Surface.unknown` is a list's one member, or the value itself (round c3: every other `on` is
// a list, and a list of it was refused); beside a surface it says two things.
type CheckedOn<V> = V extends Surface.On
  ? V extends readonly [Surface.Unknown]
    ? V
    : V extends ReadonlyArray<unknown>
      ? [Extract<V[number], Surface.Unknown>] extends [never]
        ? V
        : Wrong<'"on" takes Surface.unknown alone, not beside a surface: on: [Surface.unknown]'>
      : V
  : Wrong<'"on" takes a list of the surfaces the element lies on, each made by Surface.ground, Surface.make or Surface.own, or Surface.unknown'>;

// --- What a reader is owed ---------------------------------------------------------------------
//
// A program known to fail a success criterion of WCAG 2.2, at level A or AA, or 2.3.3 at AAA:
// each check reads one field, and the run asks the same of the field (internal/access.ts).

// What a field a reader is owed something of says: what its key holds it to first, and then what
// the reader is owed.
type Owed<V, Checked, Unowed_> = [V] extends [Checked]
  ? [Unowed_] extends [never]
    ? Checked
    : Unowed_
  : Checked;

// The keys whose field a check reads. A field of another key is asked nothing here.
type Heeded = Exclude<Key, PointerSafe>;

// What a value of `content` outside `::marker` says to a screen reader with nothing in its place:
// `"text"` for text that says something, and `"part"` for an image, a resource, an attribute's
// text, a counter or a quotation mark written on the key, which `Css.content` takes.
type Unsaid<W> =
  W extends Str<infer T>
    ? Unspoken<T> extends true
      ? never
      : "text"
    : W extends Value<"content", string>
      ? never
      : W extends "none" | "normal" | Wide
        ? never
        : "part";

// The longhands keyframes of a value move with no answer: what they animate outside the still
// set, where `Motion.keyframes` did not give them their answer under reduced motion. A list of
// keyframes is one value, in which none carries an answer.
type Moving<V> =
  V extends Frames<infer P>
    ? V extends { readonly "~Reduced": unknown }
      ? never
      : Exclude<P, Still>
    : V extends List<infer I, string>
      ? I extends Frames<infer P>
        ? Exclude<P, Still>
        : never
      : never;

// Whether a field branches by reduced motion: the answer is the value's, `Motion.keyframes`.
type ByReduced<V> = V extends Leaf
  ? false
  : [Extract<Cond.Literals<Conds<V>>, "@reduced-motion" | "!@reduced-motion">] extends [never]
    ? false
    : true;

// --- The browser's focus ring --------------------------------------------------------------------

/**
 * A field's value at rest: its leaf, or its `rest`, and `undefined` where no branch holds at
 * rest.
 *
 * @since 0.1.0
 * @category models
 */
export type AtRest<V> = V extends Leaf
  ? V
  : V extends { readonly rest: infer R }
    ? AtRest<R>
    : undefined;

// --- A part of a view transition ----------------------------------------------------------------
//
// A part is the document's: no state of an element holds there, so a value by condition is by
// whether the reader asks the page to move less, `Cond.reducedMotion`, alone.

// The keys of a part's value by condition.
type Paced = "rest" | "@reduced-motion" | "!@reduced-motion";

// A part's fields as drawn one way: a leaf as it is, and a value by condition by that branch.
type PacedWay<F, W> = {
  readonly [
    K in keyof F as F[K] extends Leaf ? K : W extends keyof F[K] ? K : never
  ]: F[K] extends Leaf ? F[K] : W extends keyof F[K] ? F[K][W] : never;
};

// What `CheckedDeclarations` says of one key of the fields drawn one way.
type PacedCheck<F, W, K> =
  CheckedDeclarations<PacedWay<F, W>> extends infer C ? (K extends keyof C ? C[K] : C) : never;

// The keys of an animation a part of a view transition takes no value of, as `Motion.animate`
// takes no option of them: the transition ends when its parts' animations end, and one that is
// paused or follows a scroll never ends (round keys1 finding 21).
interface PartUntimed {
  readonly animationComposition: "a frame added to or accumulated with the part's own value draws a value neither states: write the value the frame draws";
  readonly animationTimeline: "a part of a view transition runs in time, as the document changes once: one along a scroll or a view never ends, and holds the transition, and the page, on its snapshots";
  readonly animationRangeStart: "a part of a view transition runs in time, and takes no range of a timeline";
  readonly animationRangeEnd: "a part of a view transition runs in time, and takes no range of a timeline";
}

// How long a part's run waits and lasts: the transition holds the page on its snapshots, and
// takes no input, until every part's run ends (round leftovers1: a delay or a run of a day held
// the page in Chromium, Firefox and WebKit, and a click 2s in reached <html>). Each is a time
// literal as JavaScript prints it, of 0s to 1s; the browser's own run is 0.25s.
type PartTime<V> = V extends `${infer N}ms`
  ? Plain<N> extends true
    ? CompareNumber<N, "1000"> extends 1
      ? false
      : true
    : false
  : V extends `${infer N}s`
    ? Plain<N> extends true
      ? CompareNumber<N, "1"> extends 1
        ? false
        : true
      : false
    : false;

// The leaves of a part's time that are no time of 0s to 1s: of a list, each of its items.
type OverTime<V> =
  V extends List<infer I, string>
    ? OverTime<I>
    : V extends unknown
      ? PartTime<V> extends true
        ? never
        : V
      : never;

interface PartTimeSaid {
  readonly animationDelay: "a part of a view transition starts at a moment the build knows, and soon: the page takes no input until the transition ends. Write a time literal from 0s to 1s as JavaScript prints it: 0s, 120ms or 0.5s";
  readonly animationDuration: "a part of a view transition ends soon: the page is held on its snapshots, and takes no input, until it ends. Write a time literal from 0s to 1s as JavaScript prints it: 300ms or 0.25s";
}

/**
 * What a part of a view transition says of its declarations: as `CheckedDeclarations`, each way
 * it is drawn, and a value by condition only by `Cond.reducedMotion` or its negation.
 *
 * @since 0.1.0
 * @category models
 */
export type CheckedPart<F> = string extends keyof F
  ? Wrong<"a rule's keys are literals: these were widened to string">
  : [keyof F] extends [never]
    ? Wrong<"a rule sets a property: this one sets none">
    : {
        readonly [K in keyof F]: K extends Exclude<Constructed, `animation${string}`>
          ? Wrong<`"${K}" ${ConstructedBy[K]}, on an element`>
          : K extends keyof PartUntimed
            ? Wrong<`"${K}": ${PartUntimed[K]}`>
            : K extends "animationPlayState"
              ? [Exclude<Leaves<F[K]>, "running">] extends [never]
                ? F[K]
                : Wrong<'"animationPlayState": a part of a view transition runs: one that is paused never ends, and holds the transition, and the page, on its snapshots'>
              : K extends "animationDelay" | "animationDuration"
                ? [OverTime<Leaves<F[K]>>] extends [never]
                  ? F[K] extends Leaf
                    ? PacedCheck<F, "rest", K>
                    : [Exclude<keyof F[K], Paced>] extends [never]
                      ? { readonly [W in keyof F[K]]: PacedCheck<F, W, K> }
                      : Wrong<`"${K}" has a value by condition: a part of a view transition is the document's, and takes a value by Cond.reducedMotion alone`>
                  : Wrong<`"${K}": ${PartTimeSaid[K]}`>
                : K extends "animationIterationCount"
                  ? [Exclude<Leaves<F[K]>, 1>] extends [never]
                    ? F[K]
                    : Wrong<'"animationIterationCount": a part of a view transition plays once, as the document changes once, and a count of more repeats its frames as flashes (WCAG 2.2 2.3.1): leave it out, or write 1'>
                  : F[K] extends Leaf
                    ? PacedCheck<F, "rest", K>
                    : [Exclude<keyof F[K], Paced>] extends [never]
                      ? { readonly [W in keyof F[K]]: PacedCheck<F, W, K> }
                      : Wrong<`"${K & string}" has a value by condition: a part of a view transition is the document's, and takes a value by Cond.reducedMotion alone`>;
      };

/**
 * What a part of a view transition says of its keyframes: a sentence where keyframes that move
 * have no answer under reduced motion, which no engine stops there, or where the part branches
 * `animationName` by reduced motion itself, and `unknown` otherwise. The answer is the value's:
 * `Motion.keyframes(frames, { reduced })`.
 *
 * @since 0.1.0
 * @category models
 */
export type Unmoving<D> = D extends { readonly animationName: infer A }
  ? A extends Leaf
    ? [Moving<A>] extends [never]
      ? unknown
      : WrongKeys<MovesUnanswered, Moving<A>>
    : Wrong<ReducedByHand>
  : unknown;

type MovesUnanswered =
  '"animationName": these keyframes move these keys, and no engine stops them under prefers-reduced-motion: make them with Motion.keyframes(frames, { reduced }) and give what plays there, still keyframes or "none"';

type ReducedByHand =
  '"animationName" is not branched by Cond.reducedMotion: the answer is the value\'s, Motion.keyframes(frames, { reduced })';

// What hides nothing under the pointer (`pointerBounded` of internal/table.ts): a hover's grow,
// one number or percentage from 0.5 to 2; a lift or a nudge of at most 8px or 0.5rem on
// each axis; an icon's paint that is opaque; a turn in the plane; a border's width of 8px or
// 0.5rem at most; and a spacing of letters of 0.1em or 2px at most either way.
type BoundedLeaf<K, W> = K extends "scale"
  ? W extends CheckedNumber
    ? Proven<W, "0.5", "2", false>
    : Grow<W>
  : K extends "translate"
    ? W extends { readonly "~Axes": readonly [infer X, infer Y] }
      ? Nudge<X> extends true
        ? Nudge<Y>
        : false
      : Nudge<W>
    : K extends "fill" | "stroke"
      ? Opaque<W>
      : K extends "rotate"
        ? W extends "none" | 0 | "0" | `${number}${"deg" | "turn" | "rad" | "grad"}`
          ? true
          : false
        : K extends `border${string}Width`
          ? W extends "thin" | "medium" | "thick"
            ? true
            : Nudge<W>
          : K extends "letterSpacing"
            ? W extends "normal" | 0 | "0"
              ? true
              : (W extends `-${infer A}` ? A : W) extends `${infer N}em`
                ? N extends `0.0${string}` | "0.1"
                  ? true
                  : false
                : (W extends `-${infer A}` ? A : W) extends `${infer N}px`
                  ? N extends `${0 | 1}` | `${0 | 1}.${string}` | "2"
                    ? true
                    : false
                  : false
            : false;

// A factor from 0.5 to 2, a number or a percentage.
type Grow<W> = W extends number
  ? `${W}` extends "1" | "2" | `1.${number}` | `0.${5 | 6 | 7 | 8 | 9}${string}`
    ? true
    : false
  : W extends `${infer N}%`
    ? N extends
        | `${5 | 6 | 7 | 8 | 9}${Digit}`
        | `${5 | 6 | 7 | 8 | 9}${Digit}.${string}`
        | `1${Digit}${Digit}`
        | `1${Digit}${Digit}.${string}`
        | "200"
      ? true
      : false
    : false;

// A move of at most 8px or 0.5rem. An em is the element's text size, which no bound holds (round
// c3: 0.5em of 10rem text moved it 80px).
type Nudge<W> = W extends 0 | "0"
  ? true
  : W extends `-${infer A}`
    ? Nudge<A>
    : W extends `${infer N}px`
      ? N extends
          | `${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7}`
          | `${0 | 1 | 2 | 3 | 4 | 5 | 6 | 7}.${string}`
          | "8"
        ? true
        : false
      : W extends `${infer N}rem`
        ? HalfOrLess<N>
        : false;

type HalfOrLess<N> = N extends `0.${0 | 1 | 2 | 3 | 4}${string}` | "0.5" ? true : false;

/**
 * `true` for a paint that is opaque as written, and `false` for one that may let what is under
 * it show or draw nothing: `none`, `transparent`, a hex of an alpha below 1, `Css.alpha` below
 * 1, and a mix toward `transparent` (`Css.Alpha<number>`). A token is read as drawn (a stated limit).
 *
 * @since 0.1.0
 * @category models
 */
export type Opaque<W> = W extends "none" | "transparent"
  ? false
  : W extends { readonly "~Alpha": infer A }
    ? A extends 1
      ? true
      : false
    : W extends `#${infer H}`
      ? OpaqueHex<H>
      : true;

// A hex color of an alpha below 1 lets what is under it show: `false` for one, `true` for any
// other.
type OpaqueHex<H extends string> =
  Chars<H> extends 4
    ? Lowercase<H> extends `${string}f`
      ? true
      : false
    : Chars<H> extends 8
      ? Lowercase<H> extends `${string}ff`
        ? true
        : false
      : true;

type Chars<
  S extends string,
  N extends ReadonlyArray<0> = [],
> = S extends `${infer _First}${infer R}` ? Chars<R, [...N, 0]> : N["length"];

/**
 * What a size zoom cannot double a value of `fontSize` would draw, or `never`, as the look's check
 * reads it: what a theme of a token that zooms is held to.
 *
 * @since 0.1.0
 * @category models
 */
export type UnzoomedField<V> = Unzoomed<V>;

// A text size zoom may not double (WCAG 2.2 1.4.4, S10): a length of the viewport or a container,
// written as text or as the terms of a calculation, or one of the values `Css.when` chooses
// among that is one. A value whose terms are not known here (`Css.Value<"length">`) is held when
// the module runs.
type Unzoomed<V> =
  Leaves<V> extends infer W
    ? W extends unknown
      ? UnzoomedLeaf<W> extends true
        ? W
        : never
      : never
    : never;

type UnzoomedLeaf<W> = W extends `${number}${Fixed}`
  ? W extends `0${Fixed}`
    ? false
    : true
  : W extends { readonly "~Choices": infer I }
    ? true extends UnzoomedLeaf<I>
      ? true
      : OwnUnzoomed<W>
    : OwnUnzoomed<W>;

// A term of the viewport or a container: a text size of it may not double under zoom (S10).
// `Css.fluid` bounds such a term, and its value is scaled alone. A term against zoom beside
// scaled ones alone scales with them: `2rem - 1px` doubles at 200% (round c3).
type OwnUnzoomed<W> =
  W extends Value<Kind, infer R> ? (ZoomRead<"fixed"> extends R ? true : false) : false;

/**
 * What a token whose default's values are `L` is to page zoom, as `Css.ZoomRead` says: `fixed`
 * where one of them is a size zoom leaves as it is, and `scaled` where none is and one scales,
 * with `against` where one has a term zoom shrinks.
 *
 * @since 0.1.0
 * @category models
 */
export type TokenZoom<L> = [
  L extends unknown ? (UnzoomedLeaf<L> extends true ? L : never) : never,
] extends [never]
  ? [L extends unknown ? (ZoomRead<"scaled"> extends ZoomIn<L> ? L : never) : never] extends [never]
    ? never
    : | ZoomRead<"scaled">
      | (L extends unknown
          ? ZoomRead<"against"> extends ZoomIn<L>
            ? ZoomRead<"against">
            : never
          : never)
  : ZoomRead<"fixed">;

// What a value is to page zoom: its text, or what its terms are.
type ZoomIn<W> =
  W extends Value<Kind, infer R>
    ? Extract<R, ZoomRead>
    : W extends `${number}${Fixed}`
      ? never
      : W extends `0${string}` | `-0${string}`
        ? never
        : W extends `-${number}${string}`
          ? ZoomRead<"against">
          : W extends `${number}${string}`
            ? ZoomRead<"scaled">
            : never;

// An unzoomed size as a sentence names it.
type ShownSize<W> = W extends string
  ? W
  : "a calculation with a length of the viewport or a container, or a term against zoom,";

// What a field of `K` fails, as a sentence, or never. `E` is the pseudo-element it is under.
type Unowed<E extends string, K, V> = K extends
  | "fontSize"
  | "zoom"
  | "scale"
  | "content"
  | "animationName"
  ? [OwnUnowed<E, K, V>] extends [never]
    ? Unshown<K, V>
    : OwnUnowed<E, K, V>
  : V extends Leaf
    ? never
    : ByPointer<V> extends false
      ? never
      : // Two branches that clash are said first, as `CheckedValue` says them.
        [Broken<Flat<V>> | Clashes<Flat<V>>] extends [never]
        ? Unshown<K, V>
        : never;

type OwnUnowed<E extends string, K, V> = K extends "fontSize"
  ? [Unzoomed<V>] extends [never]
    ? never
    : Wrong<`"fontSize": ${ShownSize<Unzoomed<V>>} may not double when the page is zoomed to 500%: a length of the viewport or a container in a text size is bounded by Css.fluid(min, preferred, max), with max at most 2.5 times min`>
  : K extends "zoom" | "scale"
    ? [Unzoomed<V>] extends [never]
      ? never
      : Wrong<`"${K}" is a factor of a length of the viewport or a container, or a value the page gives: the text it scales may not double when the page is zoomed to 500% (WCAG 2.2 1.4.4). Write a number`>
    : K extends "content"
      ? E extends "::marker"
        ? never
        : Unsaid<Leaves<V>> extends infer U
          ? [U] extends [never]
            ? never
            : "text" extends U
              ? Wrong<`"content": generated text is read by screen readers: write Css.content(parts, { alt }) with the text they read, "" for none`>
              : Wrong<`"content": an image, a resource, the text of an attribute, a counter and a quotation mark are written through Css.content(parts), with { alt } for what a screen reader reads in place of an image, a resource or an attribute's text`>
          : never
      : K extends "animationName"
        ? ByReduced<V> extends true
          ? Wrong<ReducedByHand>
          : [Moving<Leaves<V>>] extends [never]
            ? never
            : WrongKeys<MovesUnanswered, Moving<Leaves<V>>>
        : never;

// A field branched by the pointer of a key that can hide what the element draws, whatever its
// values: hiding by the pointer is written by `Reveal.onHover`, which shows it under focus and
// where the device cannot hover too (WCAG 2.2 1.4.13). `revealHeld` of internal/access.ts asks
// the same when the module runs.
type Unshown<K, V> = V extends Leaf
  ? never
  : K extends PointerSafe
    ? never
    : ByPointer<V> extends false
      ? never
      : false extends BoundedLeaf<K, Leaves<V>>
        ? Wrong<`"${K & string}" is branched by the pointer, and can hide what the element draws: hiding by the pointer is written by Reveal.onHover(look, { focus, touch }). Under the pointer a look changes colors, paint, borders, corners, shadows, glyphs, decoration, the cursor, stacking, a turn, and a scale or a move in bounds`>
        : never;

/**
 * Whether a value is branched by the pointer: a literal of `:hover`, the element's or a mark's.
 *
 * @since 0.1.0
 * @category models
 */
export type ByPointer<V> = V extends Leaf
  ? false
  : // A condition's key holds its literals as written, so the key is read as text: the literals
    // of every key need not be parsed.
    [Extract<Conds<V>, `${string}:hover${string}`>] extends [never]
    ? false
    : true;

// --- What a look says of itself -----------------------------------------------------------------

/** Every value a field can be. */
export type Leaves<V> = V extends Leaf ? V : { readonly [C in keyof V]: Leaves<V[C]> }[keyof V];

type Conds<V> = V extends Leaf
  ? never
  : Exclude<keyof V, "rest"> | { readonly [C in keyof V]: Conds<V[C]> }[keyof V];

/**
 * A field a constructor writes from values by condition, which a type reads only as the
 * conditions `C` an author gave it, as written: `Motion.transitions({ rest, [condition] })`. The
 * types read them as they read a field's branches, for the facts of a part they read and the
 * states of a part that shadow them.
 *
 * @since 0.1.0
 * @category models
 */
export interface Branched<out C extends string = never> {
  readonly "~strict-css/Look/branched": (branches: never) => C;
}

// A token group a value reads is no fact of a part: it is held to the contract's groups.
type FieldFacts<V> =
  V extends Assigned<string, infer W>
    ? FieldFacts<W>
    : V extends Branched<infer C>
      ? Cond.Facts<C>
      : Exclude<ReadsOf<Leaves<V>>, Unfactual> | Cond.Facts<Conds<V>>;

// What a value reads that is no fact of a part.
type Unfactual = TokenRead | AnchorRead | PercentRead | ZoomRead | TintRead;

type OwnFacts<F> = { readonly [K in keyof F]: FieldFacts<F[K]> }[keyof F];

// The longhands the keyframes of a field animate: of the keyframes it names, and of each in a
// list of them.
type FramesIn<V> =
  Leaves<V> extends infer W
    ? W extends Frames<infer P>
      ? P
      : W extends List<infer I, string>
        ? I extends Frames<infer P>
          ? P
          : never
        : never
    : never;

type Animated<F> = F extends { readonly animationName: infer A } ? FramesIn<A> : never;

type GroupOf<K> = K extends `--${infer G}.${string}` ? `--${G}` : never;

/** Any look. */
export type Any = Bounded<string, string>;

/** The fields of a look. */
export type FieldsOf<L> = L extends { readonly [TypeId]: { readonly fields: infer F } } ? F : never;

// Below, `Sets<keyof F>` and never `Sets<keyof F & Key>`: `Sets` leaves out what is no key, and
// a conditional type distributes over an intersection with `Key` once for every key of the
// table, which was two thirds of what a look cost to check.

/**
 * The keys a contract holds a look to: a group as its longhands, keyframes as what they
 * animate, a token as `--group`, a pseudo-element as its name.
 */
export type Keys<F> =
  | Sets<keyof F>
  | Extract<keyof F, Pseudo | "mark">
  | GroupOf<keyof F>
  | Animated<F>
  | {
      readonly [E in keyof F & Pseudo]: Extract<keyof F[E], "animationName">;
    }[keyof F & Pseudo];

/** The facts of a part the fields read: its states and the custom properties it writes. */
export type Facts<F> = {
  readonly [K in keyof F]: K extends Pseudo
    ? OwnFacts<F[K]>
    : K extends "mark"
      ? // The element that takes a mark has the facts the mark promises its readers, but for a
        // state that shadows a condition: a mark drawn on two parts promises each part's.
        MarkFacts<F>
      : K extends "on" | "surface"
        ? never
        : FieldFacts<F[K]>;
}[keyof F];

/**
 * The facts a mark among a look's fields promises that each part it is drawn on writes: all its
 * facts but the states that shadow a condition. Of those a mark may promise more than a part
 * writes, for another part it is drawn on (round leftovers1: a text field of `readonly` and a
 * select of `open` drew one mark); a reader of the mark is refused the conditions each shadows.
 *
 * @since 0.1.0
 * @category models
 */
export type MarkFacts<F> = F extends { readonly mark: Cond.Mark<string, infer S> }
  ? Exclude<S, Shadowing | `${Shadowing}=${string}`>
  : never;

// --- A part's state that shadows a condition ------------------------------------------------------

// The states a pseudo-element has of its own, which a branch under it reads of it and not of the
// element it is drawn from (`ownStates` in internal/cond.ts).
type OwnOf<E> = E extends `::scroll-button(${string})`
  ? ":disabled" | ":enabled"
  : E extends "::scroll-marker"
    ? ":target-current" | ":target-before" | ":target-after"
    : E extends "::cue"
      ? ":past" | ":future" | ":current"
      : never;

type LiteralsIn<V> =
  V extends Assigned<string, infer W>
    ? LiteralsIn<W>
    : V extends Branched<infer C>
      ? Cond.Literals<C>
      : Cond.Literals<Conds<V>>;

// The literals of the conditions a look's fields read of the element it is drawn on, and of the
// element a pseudo-element of it is drawn from.
type ReadLiterals<F> = {
  readonly [K in keyof F]: K extends Pseudo
    ? Exclude<
        { readonly [P in keyof F[K]]: LiteralsIn<F[K][P]> }[keyof F[K]],
        OwnOf<K> | `!${OwnOf<K>}`
      >
    : K extends "mark" | "on" | "surface"
      ? never
      : LiteralsIn<F[K]>;
}[keyof F];

// The names of the states among a part's facts: `side=top` is the state `side`.
type StateNames<S> = S extends `--${string}` | `~${string}`
  ? never
  : S extends `${infer N}=${string}`
    ? N
    : S;

type Access<N extends string> = N extends `${string}-${string}`
  ? `facts.states["${N}"]`
  : `facts.states.${N}`;

type Note<N> = N extends keyof typeof shadowNotes ? (typeof shadowNotes)[N] : "";

// The literals `L` that a state of the part named `N` shadows.
type ShadowedOf<L, N> = L extends unknown ? (N extends Cond.ShadowedBy<L> ? L : never) : never;

type Shadow<L, N extends string> = N extends unknown
  ? [ShadowedOf<L, N>] extends [never]
    ? never
    : WrongKeys<
        `this part marks "${N}" itself as ${Access<N>} (data-${N})${Note<N>}: read that. A condition of Cond is what CSS knows of any element; a state is what this part writes`,
        ShadowedOf<L, N>
      >
  : never;

/**
 * `unknown` for a look drawn on a part with the facts `S`, and a sentence where it reads a
 * condition of `Cond` that a state of the part shadows: a part that marks `disabled` makes
 * `Cond.disabled` (and `Cond.enabled`, its opposite) a type error on its element, as the part's
 * state is what holds there. `Recipe.make` and `Part.override` ask it.
 *
 * @since 0.1.0
 * @category models
 */
export type Unshadowed<F, S extends string> = [StateNames<S>] extends [never]
  ? // Most parts have no state: the look's conditions are then not read.
    unknown
  : ReadLiterals<F> extends infer L
    ? [Extract<StateNames<S>, Cond.ShadowedBy<L>>] extends [never]
      ? MarkPromises<F, S>
      : Shadow<L, Extract<StateNames<S>, Cond.ShadowedBy<L>>>
    : never;

// The states that shadow a condition of their name.
type Shadowing = (typeof shadowStates)[keyof typeof shadowStates][number];

// A mark drawn on a part promises the part's states that shadow a condition, and may promise more
// of them, so that a look that reads the mark is held to them where it is written:
// `Cond.within(mark, Cond.disabled)` of a mark that promises `disabled` is a type error, as
// `Cond.disabled` on the part itself is.
type MarkPromises<F, S extends string> = F extends {
  readonly mark: Cond.Mark<string, infer M extends string>;
}
  ? [Exclude<Extract<StateNames<S>, Shadowing>, StateNames<M>>] extends [never]
    ? unknown
    : WrongKeys<
        `this part marks "${Exclude<Extract<StateNames<S>, Shadowing>, StateNames<M>>}" itself, which a condition of Cond of the same name does not read: give the part's facts to Cond.mark, so that a look that reads the mark reads the state. A mark drawn on two parts is made with the states of both`,
        "mark"
      >
  : unknown;

/**
 * What two looks must not share to be drawn at once: a longhand, one token, one property of a
 * pseudo-element, the mark.
 */
export type Slots<F> =
  | Sets<keyof F>
  | Extract<keyof F, `--${string}` | "mark" | Statement>
  | Within<F, keyof F>;

// What a look states for the build's check of contrast, and emits no CSS for.
type Statement = "contrast" | "on" | "surface" | "focus" | "halo" | "kept";

// The properties of each pseudo-element, one name at a time. A record of the names read by all
// of them at once says the same of a look that is known; of one that is not, as the look a
// piped combinator is given under `flow`, the compiler writes out every name with every
// property, and stops ("a union type that is too complex to represent").
type Within<F, E> = E extends keyof F & Pseudo ? `${E}.${Sets<keyof F[E]>}` : never;

/** A look that sets keys among `A` and reads facts among `S`. */
export interface Bounded<out A extends string, out S extends string> {
  readonly [TypeId]: { readonly fields: unknown; readonly keys: A; readonly facts: S };
}

/** A look for an element no part owns: it reads no fact. */
export type Free = Bounded<string, never>;

type Simplify<T> = { readonly [K in keyof T]: T[K] } & {};

/**
 * Makes a look from its fields.
 *
 * ```ts
 * export const disabled = Look.make({ opacity: 0.5, pointerEvents: "none" })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const make = <const F extends Written>(
  // `Checked<F>` is asked once, of the fields as inferred. Written `F & Checked<F>` it is part
  // of what `F` is inferred from, and the checker ran every check of every field once for each
  // key of the look: a look of eight keys cost 2.8M instantiations, and costs 4,000.
  fields: Checked<F> extends infer C ? F & C : never,
): Look<Unwrapped<F>> =>
  // SAFETY: `Checked` holds the fields to more than the internals' type says, which reads
  // every key again when the style module runs.
  lookOf(fromFields("Look.make", fields as never, markOf));

/**
 * Whether a value is a look made while styles are built. A compiled look is its classes and is
 * none: a view has no use for the answer.
 *
 * @since 0.1.0
 * @category guards
 */
export const isLook = (u: unknown): u is Any =>
  // A look is a list of one text: its classes.
  Predicate.isObjectOrArray(u) && lookIn(u) !== undefined;

/**
 * The look that sets nothing.
 *
 * @since 0.1.0
 * @category constructors
 */
export const empty: Look<{}> = lookOf(merged("Look.empty", []));

// --- Putting looks together ---------------------------------------------------------------------

// The three below return `NoInfer<Look<…>>`. A call written as an argument, as in
// `Look.merge(Look.replace(a, b), c)`, is otherwise inferred from the parameter it is given
// to: the checker relates that parameter to the fields `Merged` and `Overridden` make of two
// unknown looks, which cost over a million instantiations a file. The fields come from the two
// looks alone, so nothing is lost.

/**
 * `unknown` for a look whose fields are known, and a sentence for one widened to `Look.Any` or
 * that is one of several looks: `flag ? a : b` is drawn by a recipe, which has a row for each.
 *
 * @since 0.1.0
 * @category models
 */
export type Sole<F> = unknown extends F
  ? Wrong<"this look was widened to Look.Any: its fields are not known, so nothing can be said of it">
  : IsUnion<F> extends true
    ? Wrong<"this look is one of several: a look is one record. A choice a view makes is a variant of a recipe">
    : unknown;

// What is wrong with one of two looks, before anything is said of the two together.
type Each<A, B> = Sole<A> extends Wrong<infer S> ? S : Sole<B> extends Wrong<infer S> ? S : never;

/**
 * A look, held to being one whose fields are known. A combinator infers the look and not its
 * fields: of `flag ? a : b` the fields of one look are inferred, the other is then "not
 * assignable", and no sentence is read. The look itself is inferred as the two, which `Sole`
 * names.
 *
 * @since 0.1.0
 * @category models
 */
export type Alone<L> = [L] extends [Like]
  ? Sole<FieldsOf<L>> extends Wrong<infer S>
    ? Wrong<S>
    : unknown
  : [L] extends [Contrast.Any]
    ? Wrong<"a Contrast statement is no look: it is a look's field contrast, Look.make({ contrast: Contrast.nothing({ because }) })">
    : Wrong<"this is no look: Look.make({ … }) makes one, and Look.empty is the look that sets nothing">;

// A member of a list `Look.merge` takes that is a Contrast statement: the types read the list's
// length only where each member is a look or one (round keys1: a statement in the list was said
// to be a list of unknown length).
type NoStatement<L> = [L] extends [Contrast.Any] ? Alone<L> : unknown;

/**
 * What a look is told from any other value by: its fields are there. A combinator asks this and
 * not `Look.Any`, which holds the keys a look sets and the facts it reads: asked of every look
 * given to `Look.merge`, those were a ninth of what an app's style modules cost to check.
 *
 * @since 0.1.0
 * @category models
 */
export interface Like {
  readonly [TypeId]: { readonly fields: unknown };
}

type Disjoint<A, B> = [Each<A, B>] extends [never]
  ? [Extract<Slots<A>, Slots<B>>] extends [never]
    ? unknown
    : [Exclude<Extract<Slots<A>, Slots<B>>, ThemedApart<A, B>>] extends [never]
      ? WrongKeys<Relabel, Extract<Slots<A>, Slots<B>>>
      : [Exclude<Extract<Slots<A>, Slots<B>>, ThemedUntold<A, B>>] extends [never]
        ? WrongKeys<
            "both looks theme these keys: of one token group, Look.replace says which theme is drawn; of two groups of one label whose defaults the types cannot tell apart (some constructors omit arguments from their types), give one of the two another label",
            Extract<Slots<A>, Slots<B>>
          >
        : WrongKeys<
            "both looks set these keys: Look.replace says which one is drawn",
            Extract<Slots<A>, Slots<B>>
          >
  : Wrong<Each<A, B>>;

type Relabel =
  "these keys theme two token groups that share a label: the types key a theme by its group's label and the build by the group, so give one of the two groups another label";

// The keys two looks theme of two groups of one label, which their identities tell apart (round
// tokens1: such a merge was sent to Look.replace, which the build refuses).
type ThemedApart<A, B> = {
  readonly [K in keyof A & keyof B & `--${string}`]: A[K] extends Assigned<string, unknown, infer I>
    ? B[K] extends Assigned<string, unknown, infer J>
      ? Alike<I, J> extends true
        ? never
        : K
      : never
    : never;
}[keyof A & keyof B & `--${string}`];

// The keys two looks theme of groups whose identities agree and hold a default the types know no
// value of: one group, or two of one label (round tokens2: such a merge was sent to Look.replace
// alone).
type ThemedUntold<A, B> = {
  readonly [K in keyof A & keyof B & `--${string}`]: A[K] extends Assigned<string, unknown, infer I>
    ? B[K] extends Assigned<string, unknown, unknown>
      ? [Untold<I>] extends [never]
        ? never
        : K
      : never
    : never;
}[keyof A & keyof B & `--${string}`];

// The first check's sentence, or the second's: two sentences in one intersection are `never`,
// which names neither.
type Then<First, Second> = First extends Wrong<string> ? First : Second;

// Large text merged with a factor that scales it: the statement says the size is drawn, and a
// zoom, a scale, a transform or an adjusted size draws it smaller (S8; round c2: the build alone
// refused a merge of Contrast.large and a scale of 0.5).
type LargeScaled<M> = M extends { readonly contrast: Contrast.Contrast<"large"> }
  ? [Extract<keyof M, "zoom" | "scale" | "transform" | "fontSizeAdjust"> | TurnedDeep<M>] extends [
      never,
    ]
    ? unknown
    : WrongKeys<
        "Contrast.large states the size drawn, and these keys may draw it smaller: hold the text to 4.5:1 without the statement, or leave them out",
        Extract<keyof M, "zoom" | "scale" | "transform" | "fontSizeAdjust"> | TurnedDeep<M>
      >
  : unknown;

/**
 * `unknown` for a look drawn at rest, and a sentence where its `contrast` is `Contrast.inactive`
 * at rest: it would exempt an element that is never disabled. A case of a variant takes it, as a
 * prop disables the element there, and a branch under `Cond.disabled` does (S15; round neon M9:
 * the types took it at rest, and the build alone refused it).
 *
 * @since 0.1.0
 * @category models
 */
export type InactiveAtRest<F> = F extends { readonly contrast: infer C }
  ? C extends Contrast.Contrast<"inactive"> | { readonly rest: Contrast.Contrast<"inactive"> }
    ? Wrong<"Contrast.inactive at rest exempts an element that is never disabled: put it under Cond.disabled, or in the case of a variant that disables it">
    : unknown
  : unknown;

// A decor merged with a color of text: the decor states that its element holds no text, so the
// build reads none of its colors (round neon C4: #dddddd text on a decor of #eeeeee was taken and
// drew 1.17:1 in Chromium, Firefox and WebKit). Text a pseudo-element draws, or colors, is text on
// the decor too, whatever its own fill: the build reads no color of a decor's row (round gemini1
// D1, D3: the same pair drawn by ::first-line and by ::before). A fill that holds text is a
// surface's own.
type DecorInked<M> = M extends {
  readonly surface: Surface.Brand<"decor", string>;
}
  ? [InkedKeys<M>] extends [never]
    ? unknown
    : WrongKeys<
        "Surface.decor states that its element holds no text, and these keys color text: draw a fill that holds text with Surface.own({ fill, ink })",
        InkedKeys<M>
      >
  : unknown;

// A ring the element draws itself, on a look that masks it: a mask cuts the element's own ring,
// outside the box (Chromium and Firefox cut the sides past `Surface.scrollFade`'s mask) and inside
// it (WebKit clips a mask to the border box and drew no pixel of a ring; the fade cuts an inside
// ring at a faded edge). Round leftovers1; the build refuses it in each cell too (`ringClipped` in
// internal/contrast.ts).
type RingMasked<M> = M extends {
  readonly focus: Focus.Facet<"ring" | "inside" | "within">;
}
  ? [Extract<keyof M, `mask${string}`>] extends [never]
    ? unknown
    : WrongKeys<
        "a mask of this element cuts its own focus ring, outside the box and inside it, where WebKit clips the mask to the border box: draw the ring on a container around it with Focus.within, and this element with Focus.delegated, or put the mask on a child",
        "focus"
      >
  : unknown;

/**
 * The keys of a look's fields that color or draw text where the fields also state
 * `Surface.decor`, or `never`: what `Recipe.make` asks of the base under each case, and of two
 * variants' cases together, as `Look.merge` asks of two looks.
 *
 * @since 0.1.0
 * @category models
 */
export type DecorText<M> = M extends { readonly surface: Surface.Brand<"decor", string> }
  ? InkedKeys<M>
  : never;

// The keys that color an element's own text or draw it, and the pseudo-elements that do on it.
type InkedKeys<M> =
  | Extract<keyof M, InkKey>
  | (M extends { readonly content: infer C } ? DrawsGlyphs<C, "content"> : never)
  | { readonly [E in Extract<keyof M, Pseudo>]: PseudoInked<E, M[E]> }[Extract<keyof M, Pseudo>];

type PseudoInked<E, F> = [Extract<keyof F, "color" | "WebkitTextFillColor">] extends [never]
  ? F extends { readonly content: infer C }
    ? DrawsGlyphs<C, E>
    : never
  : E;

// `K` where content draws glyphs in some branch: text of `Css.str`, or `Css.content` of text, an
// attribute's text, a counter or a quotation mark.
type DrawsGlyphs<C, K> = [Glyphed<Leaves<C>>] extends [never] ? never : K;

type Glyphed<L> = L extends Glyphs
  ? true
  : L extends { readonly "~Text": infer T extends string }
    ? T extends ""
      ? never
      : true
    : never;

// The keys that color an element's own text.
type InkKey = "color" | "WebkitTextFillColor" | "::placeholder";

// A region merged with a key that draws its text in other colors than its pair: the build holds
// the pair to 4.5:1 where the region is made, and reads nothing else of its element (round neon
// C2: a white fill of text and an opacity of 0.1 on a region were taken, drawn at 1.00:1 and
// 1.26:1). An opacity of 0 draws none, and 1 the pair; between them it is taken under
// `Cond.disabled` or where the look states `Contrast.inactive`, as any element's fade is, and a
// reveal hides by one of 0. A filter, a backdrop filter and a blend of a look draw shadows and
// blurs alone, which change no color of the text (round gemini1 R1 to R5 were refused here and
// taken by the build).
type RegionRedrawn<M> = M extends {
  readonly surface: Surface.Brand<"region", string>;
}
  ? [RedrawnKeys<M>] extends [never]
    ? unknown
    : WrongKeys<
        "a region's element draws its text in the region's pair, and these keys draw it in other colors: draw the text in an element on the region, or give it a surface of its own with Surface.own",
        RedrawnKeys<M>
      >
  : unknown;

type RedrawnKeys<M> =
  | Extract<keyof M, "WebkitTextFillColor">
  | (M extends { readonly opacity: infer O }
      ? O extends Reveal.Written<infer H>
        ? H extends 0 | 1 | "0" | "1"
          ? never
          : "opacity"
        : [Faded<O, InactiveAt<M extends { readonly contrast: infer C } ? C : never>>] extends [
              never,
            ]
          ? never
          : "opacity"
      : never);

// `true` where an opacity has a branch between 0 and 1 outside a disabled cell: one of
// `:disabled`, or one the look states `Contrast.inactive` in (`Inactive`, its paths).
type Faded<O, Inactive extends string> = "" extends Inactive
  ? never
  : O extends Leaf
    ? O extends 0 | 1
      ? never
      : true
    : Flat<O> extends infer B
      ? B extends Branch<infer P, infer W>
        ? W extends 0 | 1
          ? never
          : Disabling<P> extends true
            ? never
            : P extends Inactive
              ? never
              : true
        : true
      : never;

// Whether a path holds under `:disabled`, not under its negation.
type Disabling<P> = P extends `${infer Before}:disabled${string}`
  ? Before extends `${string}!`
    ? false
    : true
  : false;

// The paths of a `contrast` that state `Contrast.inactive`, `""` for its rest.
type InactiveAt<C, P extends string = ""> =
  C extends Contrast.Contrast<infer S>
    ? S extends "inactive"
      ? P
      : never
    : C extends object
      ? {
          readonly [K in Extract<keyof C, string>]: InactiveAt<
            C[K],
            K extends "rest" ? P : Join<P, K>
          >;
        }[Extract<keyof C, string>]
      : never;

// A turn the build reads as unknown beside large text: one about an axis (`Css.turned`), which may
// draw the text shorter, as a turn in depth does (round c3: the types took it, the build refused).
type TurnedDeep<M> = M extends { readonly rotate: infer R }
  ? [Exclude<Leaves<R>, string | number>] extends [never]
    ? never
    : "rotate"
  : never;

type Merged<A, B> = Simplify<
  Omit<A, Pseudo> &
    Omit<B, Pseudo> & {
      readonly [E in (keyof A | keyof B) & Pseudo]: Simplify<
        (E extends keyof A ? A[E] : {}) & (E extends keyof B ? B[E] : {})
      >;
    }
>;

// The last look of a list is its own fields: merged with the look that sets nothing, each list
// cost one more record than it has looks, and most lists are of two.
type MergedAll<Ls> = Ls extends readonly [infer Head, ...infer Tail]
  ? Tail extends readonly []
    ? FieldsOf<Head>
    : Merged<FieldsOf<Head>, MergedAll<Tail>>
  : {};

type Counted =
  "Look.merge takes its looks written out: of a list of unknown length the types read no field";

// The keys more than one look of a list sets. `Seen` is the keys of the looks read so far, so a
// list of n looks is read once: held to the keys of every other look, each of the n was read
// for each, and that was a twentieth of what an app's style modules cost to check.
type Shared<Ls, Seen = never, Found = never> = Ls extends readonly [infer Head, ...infer Tail]
  ? Shared<Tail, Seen | Slots<FieldsOf<Head>>, Found | Extract<Slots<FieldsOf<Head>>, Seen>>
  : Found;

// One look of the list, held to the keys another sets too: the error is on each look of a pair.
type DisjointAt<F, Both> =
  Sole<F> extends Wrong<infer S>
    ? Wrong<S>
    : [Extract<Slots<F>, Both>] extends [never]
      ? unknown
      : WrongKeys<
          "another of these looks sets these keys too: Look.replace says which one is drawn",
          Extract<Slots<F>, Both>
        >;

type Lone =
  "Look.merge takes two or more looks: one look is that look, and Look.merge has no piped form";

/**
 * Looks as one, two or more, where no two share a key. A shared key is a type error on each
 * look that sets it.
 *
 * ```ts
 * Look.merge(ring, control.base, tones.neutral)
 * ```
 *
 * It has no piped form: `Look.merge(that)` is a type error and throws. One function takes any
 * number of looks, so a call with one look could only be told from a forgotten second look
 * where its result is used.
 *
 * @since 0.1.0
 * @category combinators
 */
export const merge: <const Ls extends ReadonlyArray<Like | Contrast.Any>>(
  // A list of a length the types do not know (`...looks` of an array, a tuple with a rest or an
  // optional member) has no fields to read: it was typed as the look that sets nothing.
  ...looks: number extends Ls["length"]
    ? ReadonlyArray<Wrong<Counted>>
    : IsUnion<Ls["length"]> extends true
      ? ReadonlyArray<Wrong<Counted>>
      : Ls["length"] extends 2
        ? readonly [
            Ls[0] & Alone<Ls[0]>,
            Ls[1] &
              NoStatement<Ls[1]> &
              Then<
                Disjoint<FieldsOf<Ls[0]>, FieldsOf<Ls[1]>>,
                Then<
                  LargeScaled<Merged<FieldsOf<Ls[0]>, FieldsOf<Ls[1]>>>,
                  Then<
                    Then<
                      Then<
                        DecorInked<Merged<FieldsOf<Ls[0]>, FieldsOf<Ls[1]>>>,
                        RingMasked<Merged<FieldsOf<Ls[0]>, FieldsOf<Ls[1]>>>
                      >,
                      RegionRedrawn<Merged<FieldsOf<Ls[0]>, FieldsOf<Ls[1]>>>
                    >,
                    Even<
                      Merged<FieldsOf<Ls[0]>, FieldsOf<Ls[1]>>,
                      keyof FieldsOf<Ls[0]> | keyof FieldsOf<Ls[1]>
                    >
                  >
                >
              >,
          ]
        : Ls["length"] extends 0 | 1
          ? // One member, so that one look is "not assignable" to the sentence: against a list
            // of two the compiler counts the arguments and says no more.
            readonly [look: Wrong<Lone>]
          : {
              readonly [I in keyof Ls]: Ls[I] &
                NoStatement<Ls[I]> &
                Then<
                  DisjointAt<FieldsOf<Ls[I]>, Shared<Ls>>,
                  Then<
                    LargeScaled<MergedAll<Ls>>,
                    Then<
                      Then<
                        Then<DecorInked<MergedAll<Ls>>, RingMasked<MergedAll<Ls>>>,
                        RegionRedrawn<MergedAll<Ls>>
                      >,
                      Even<MergedAll<Ls>, KeysOfAll<Ls>>
                    >
                  >
                >;
            }
) => NoInfer<Look<MergedAll<Ls>>> =
  // One signature, and no overloads: a call of an overloaded function written as an argument,
  // as in `Recipe.make(part, { base: Look.merge(a, b) })`, is inferred against the parameter it
  // is given to and loses its looks' fields.
  // SAFETY: the signature's parameter is the looks, or the sentence for a list no type reads,
  // and `heldBy` refuses what is no look.
  ((...looks: ReadonlyArray<Any>): Any => {
    if (looks.length < 2) {
      throw new InvalidValue({
        where: "Look.merge",
        value: looks.length === 0 ? "no look" : "one look",
        takes: "It takes two or more looks, and has no piped form.",
      });
    }

    return lookOf(
      merged(
        "Look.merge",
        looks.map((look) => heldBy("Look.merge", look)),
      ),
    );
  }) as never;

// The keys of `A` that `B` leaves alone: a longhand is replaced by its group and the reverse.
type Kept<A, B> = KeptOfKeys<A, Slots<B>> & KeptOfGroups<A, Sets<keyof B>>;

// `S` is the other look's slots, read once. A key's own slot is read off its name: asked of a
// record made for the key, it cost three times as much for each key of the look replaced.
type KeptOfKeys<A, S> = {
  readonly [
    K in keyof A as K extends Pseudo ? never : [Extract<SlotOf<K>, S>] extends [never] ? K : never
  ]: A[K];
};

// What `Slots` says of one key that is no pseudo-element.
type SlotOf<K> = K extends Key ? Sets<K> : K extends `--${string}` | "mark" | Statement ? K : never;

// A group of which the other look replaces some longhands is kept as the rest of them: a group
// sets one value on each, so each has the group's field. `S` is the other look's slots, taken
// as a parameter: written inline, TypeScript finds the key's type too complex to represent.
type KeptOfGroups<A, S> = { readonly [K in keyof A as Untouched<K, S>]: A[K] };

type Untouched<K, S> = K extends GroupName
  ? [Extract<Sets<K>, S>] extends [never]
    ? never
    : Exclude<Sets<K>, S>
  : never;

type Overridden<A, B> = Simplify<
  Kept<A, B> &
    Omit<B, Pseudo> & {
      readonly [E in keyof A & Pseudo]: E extends keyof B
        ? Simplify<Kept<A[E], B[E]> & B[E]>
        : A[E];
    }
>;

// A key both looks theme of two groups of one label is two keys to the build, which the look
// replaced does not set (round tokens2: the types took such a replacement).
type Replaces<A, B> = [Each<A, B>] extends [never]
  ? [Exclude<Slots<B>, Slots<A>>] extends [never]
    ? [ThemedApart<A, B>] extends [never]
      ? unknown
      : WrongKeys<Relabel, ThemedApart<A, B>>
    : WrongKeys<
        "the look replaced does not set these keys: add them with Look.merge",
        Exclude<Slots<B>, Slots<A>>
      >
  : Wrong<Each<A, B>>;

// The second look of `Look.replace`: there, or left to the piped form. One look and no more:
// a third would read as a second replacement, which `Look.replace(Look.replace(a, b), c)` says.
type Others<Bs extends ReadonlyArray<unknown>> = Bs extends readonly [] | readonly [unknown]
  ? unknown
  : readonly [that: Bs[0], ...more: ReadonlyArray<Wrong<Once>>];

type Once =
  "Look.replace takes one look to replace keys with: write Look.replace(Look.replace(a, b), c)";

// What a piped combinator holds the look it is given to: being a look first, and then what the
// two looks are held to together. One sentence: of a value that is no look nothing is said of
// its keys, and two sentences in one intersection are `never`, which names neither.
type Piped<A, Together> = Alone<A> extends Wrong<infer S> ? Wrong<S> : Together;

/**
 * A look with keys of it replaced: each key of `that` takes the place of the same key of `self`,
 * with every branch. A key `self` does not set is a type error: that is `Look.merge`.
 *
 * ```ts
 * Look.replace(ghost, Look.make({ color: { rest: color.fgMuted, [hover]: color.fg } }))
 * ```
 *
 * @since 0.1.0
 * @category combinators
 */
export const replace: <A, const Bs extends ReadonlyArray<Like> = readonly []>(
  self: A & Alone<A>,
  ...that: Bs &
    Others<Bs> & {
      readonly [I in keyof Bs]: Then<
        Replaces<FieldsOf<A>, FieldsOf<Bs[I]>>,
        Even<Overridden<FieldsOf<A>, FieldsOf<Bs[I]>>, keyof FieldsOf<A> | keyof FieldsOf<Bs[I]>>
      >;
    }
) => Bs extends readonly [infer B]
  ? NoInfer<Look<Overridden<FieldsOf<A>, FieldsOf<B>>>>
  : Bs extends readonly []
    ? ReplaceWith<A>
    : never =
  // Not `Function.dual` of effect, which passes its body two arguments of three.
  // SAFETY: as `merge`; one argument is the piped form.
  ((self: Any, ...rest: ReadonlyArray<Any>) => {
    const [that] = rest;

    const join = (first: Any, second: Any): Any =>
      lookOf(
        replaced("Look.replace", heldBy("Look.replace", first), heldBy("Look.replace", second)),
      );

    if (rest.length > 1) {
      throw new InvalidValue({
        where: "Look.replace",
        value: `${rest.length + 1} looks`,
        takes: "It takes one look to replace keys with: Look.replace(Look.replace(a, b), c).",
      });
    }

    return that === undefined ? (piped: Any) => join(piped, self) : join(self, that);
  }) as never;

/**
 * What `Look.replace(that)` gives: a function of the look whose keys `that` replaces.
 *
 * @since 0.1.0
 * @category models
 */
export interface ReplaceWith<B> {
  <A>(
    self: A &
      Piped<
        A,
        Then<
          Replaces<FieldsOf<A>, FieldsOf<B>>,
          Even<Overridden<FieldsOf<A>, FieldsOf<B>>, keyof FieldsOf<A> | keyof FieldsOf<B>>
        >
      >,
  ): NoInfer<Look<Overridden<FieldsOf<A>, FieldsOf<B>>>>;
}

type Omitted<A, S> = Simplify<
  KeptOfKeys<A, S> & KeptOfGroups<A, S> & { readonly [E in keyof A & Pseudo]: A[E] }
>;

/**
 * A look less some of its keys: what a part writes in its element's inline style, which a look
 * drawn on that part cannot set, or a statement for the check of contrast (`contrast`, `on`,
 * `surface`), which an override does not take. A key of a group leaves the group's other
 * longhands. A key the look does not set is a type error.
 *
 * ```ts
 * // effect/ui/kit writes `user-select` inline on a stepper.
 * Look.omit(control.base, ["userSelect"])
 * ```
 *
 * @since 0.1.0
 * @category combinators
 */
export const omit: <
  A,
  const Ks extends readonly [Key | Statement, ...ReadonlyArray<Key | Statement>],
>(
  self: A & Alone<A>,
  keys: {
    readonly [I in keyof Ks]: [Exclude<SlotOf<Ks[I]>, Slots<FieldsOf<A>>>] extends [never]
      ? Ks[I]
      : Wrong<`the look does not set "${Ks[I] & string}"`>;
  },
) => NoInfer<Look<Omitted<FieldsOf<A>, SlotOf<Ks[number]>>>> =
  // SAFETY: a look is opaque; `heldBy` refuses what is none, and `without` a key it does not set.
  ((self: Any, keys: ReadonlyArray<string>): Any =>
    lookOf(
      without(
        "Look.omit",
        heldBy("Look.omit", self),
        keys.flatMap((key): ReadonlyArray<string> => group(key)?.longhands ?? [key]),
      ),
    )) as never;

// --- Keyframes ----------------------------------------------------------------------------------

/**
 * A stop of keyframes: `from`, `to`, or a percentage from 0% to 100%.
 *
 * @since 0.1.0
 * @category models
 */
export type Stop = "from" | "to" | `${number}%`;

// A stop is from, to, or 0% to 100% as JavaScript prints the number.
type IsStop<S> = S extends "from" | "to" | "100%"
  ? true
  : S extends `${infer N extends number}%`
    ? number extends N
      ? false
      : `${N}` extends `${Digit}` | `${Digit}${Digit}` | `${Digit | `${Digit}${Digit}`}.${string}`
        ? true
        : false
    : false;

/**
 * A frame of keyframes: a value of each key, and no branch.
 *
 * @since 0.1.0
 * @category models
 */
export type Frame = {
  readonly [K in Key]?: Exclude<ValueOf<K>, Value<Kind, string>> | (Value<Kind> & ValueOf<K>);
} & {
  // A name the table lacks on purpose is inferred, so its sentence names the key to write (round
  // clash1: `width` in a frame was said to set nothing).
  readonly [K in keyof Moved]?: string | number | Value<Kind>;
};

/**
 * Properties with a value each and no branch, as a frame of keyframes holds them: what a rule
 * that is no element's takes, as a fallback of a position, a page and a part of a view
 * transition. No value reads a fact of a part.
 *
 * @since 0.1.0
 * @category models
 */
export interface Declarations {
  // oxlint-disable-next-line anti-slop/no-unsafe-dictionary-type -- a bound for inference that no code reads a value from: `CheckedDeclarations` holds each field to its key, so a wrong field is one error, on that field
  readonly [key: string]: unknown;
}

// What a declaration of a rule takes for a key: the key's values, less one that reads a fact of
// a part. A side and a size of an anchor are read: a fallback of a position is made of them.
type Declared<K extends Key> =
  | Exclude<ValueOf<K>, Value<Kind, string>>
  | (Value<Kind, Unfactual> & ValueOf<K>);

/**
 * What a constructor says of `Declarations`: each a value of its key, and no longhand set
 * twice. A refusal is a sentence in place of the field.
 *
 * @since 0.1.0
 * @category models
 */
export type CheckedDeclarations<F> = string extends keyof F
  ? Wrong<"a rule's keys are literals: these were widened to string">
  : [keyof F] extends [never]
    ? Wrong<"a rule sets a property: this one sets none">
    : {
        readonly [K in keyof F]: K extends Key
          ? [Overlap<F, K>] extends [never]
            ? [F[K]] extends [Declared<K>]
              ? [K] extends [InSet]
                ? [Uneven<F, K>] extends [never]
                  ? Below<K, RangeOf<K>, F[K]>
                  : Wrong<`"${K}": ${Uneven<F, K>}`>
                : Below<K, RangeOf<K>, F[K]>
              : F[K] extends Value<Kind, string>
                ? [F[K]] extends [ValueOf<K>]
                  ? Wrong<`"${K}" reads a fact of a part: a rule that is no element's reads none`>
                  : Mistaken<K, K, F[K]>
                : F[K] extends Leaf
                  ? Mistaken<K, K, F[K]>
                  : Wrong<`"${K}" has a value by condition: a rule that is no element's holds values, never branches`>
            : WrongKeys<
                "this key and another of this rule set one longhand: write the longhands",
                Overlap<F, K>
              >
          : Wrong<`"${K & string}" is not a property a look sets`>;
      };

// `from` is 0% and `to` is 100%: two frames of one stop would be decided by their order.
type Twin<F, S> = S extends "0%"
  ? "from" extends keyof F
    ? "from"
    : never
  : S extends "100%"
    ? "to" extends keyof F
      ? "to"
      : never
    : never;

// A frame is held to what a look is: a value of its key each, and no longhand set twice. A look
// given as a frame is its fields' alone (round c3: a Surface's look as a frame was said to set
// nothing).
type CheckedFrame<F> = typeof TypeId extends keyof F
  ? Wrong<`a stop takes keys and values, not a look: ${FrameFill}`>
  : [keyof F] extends [never]
    ? Wrong<"a stop sets a property: this one sets none">
    : CheckedKeys<F>;

// What answers a fill that changes in keyframes (round c3: a row that flashes yellow when it
// updates followed the key's message to a Surface, which a frame takes none of).
type FrameFill =
  'keyframes change no fill: a fill that changes is a Surface\'s state, its fill by condition, with Motion.fade("backgroundColor", t)';

/**
 * What `Motion.keyframes` says of its frames: each stop is from, to or a percentage, and each
 * frame a value of each key a frame takes.
 *
 * @since 0.1.0
 * @category models
 */
export type CheckedFrames<F> = [keyof F] extends [never]
  ? Wrong<"keyframes have a stop: from, to, or 0% to 100%">
  : {
      readonly [S in keyof F]: IsStop<S> extends true
        ? [Twin<F, S>] extends [never]
          ? CheckedFrame<F[S]>
          : Wrong<`"${Twin<F, S>}" and "${S & string}" are one stop: write one`>
        : Wrong<`"${S & string}" is no stop: from, to, or 0% to 100%`>;
    };

// A frame of a mask is Surface.scrollFade's alone, which fades a scroller's edges by its scroll.
type CheckedKeys<F> = {
  readonly [K in keyof F]: K extends Constructed
    ? K extends "backgroundColor" | "backgroundImage"
      ? Wrong<`"${K}" in a frame: ${FrameFill}`>
      : K extends `mask${string}`
        ? Wrong<`"${K}" in a frame: a mask that changes is Surface.scrollFade({ axis, size }), which fades a scroller's edges by its scroll`>
        : Wrong<`"${K}" ${ConstructedBy[K]}`>
    : K extends "fontSize"
      ? Wrong<"keyframes change no text size: the check reads the sizes an element is drawn in. Change it by a condition, with a size of a type scale in each branch">
      : K extends Key
        ? [Narrowed<K, F[K]>] extends [never]
          ? CheckedFrameKey<F, K>
          : Wrong<Narrowed<K, F[K]>>
        : K extends keyof Moved
          ? Wrong<`"${K}" in a frame: ${Moved[K]}`>
          : Wrong<`"${K & string}" is not a property`>;
};

// A key of a frame a look takes in a narrow form only is held to it as on the key (`Narrowed`).
type CheckedFrameKey<F, K extends keyof F & Key> = [Overlap<F, K>] extends [never]
  ? // A frame draws its value as the key would: generated text and a text size are held
    // as on the key.
    Owed<
      F[K],
      Below<K, RangeOf<K>, F[K]>,
      K extends "content" | "fontSize" | "zoom" | "scale" ? Unowed<"", K, F[K]> : never
    >
  : WrongKeys<
      "this key and another of this frame set one longhand: write the longhands",
      Overlap<F, K>
    >;

// The tokens the declarations of keyframes read, which a recipe holds as it holds what the key
// that names them reads, and whether one carries a color (`Css.TintRead`): a shadow carries one
// by its kind, as the run reads it (`isTinted`).
/**
 * The tokens the declarations of keyframes read, and whether one carries a color.
 *
 * @since 0.1.0
 * @category models
 */
export type FrameReads<F> = {
  readonly [S in keyof F]: {
    readonly [K in keyof F[S]]:
      | Extract<ReadsOf<F[S][K]>, TokenRead | TintRead>
      | (Tinted<F[S][K]> extends true ? TintRead : never);
  }[keyof F[S]];
}[keyof F];

export type Policy = "LayoutTransition" | "IntrinsicSizing" | "LogicalDirection";

/** Apply design-system policies after composing a control. Returns the same typed look. */
export const enforce = <L extends Any>(look: L, ...policies: readonly [Policy, ...Policy[]]): L => {
  const slots = heldBy("Look.enforce", look).slots;

  for (const slot of slots.values()) {
    const id = slot.id.slice(slot.id.lastIndexOf(".") + 1);
    const sibling = (key: string) => slots.get(slot.pseudo ? slot.pseudo + "." + key : key);

    const refuse = (policy: Policy, value: string, takes: string) => {
      throw new InvalidValue({ where: "Look.enforce " + policy + " " + slot.id, value, takes });
    };

    slot.field.branches.forEach(({ value, lits }) => {
      const text = value.filter(Predicate.isString).join("");

      if (
        policies.includes("LayoutTransition") &&
        id === "transitionProperty" &&
        text
          .split(",")
          .some((key) =>
            /^(?:all|(?:min-|max-)?(?:width|height|inline-size|block-size)|(?:padding|margin|inset|flex|grid)(?:-.+)?|(?:row-|column-)?gap|font-size|line-height|letter-spacing|border-.*width)$/.test(
              key.trim(),
            ),
          )
      )
        refuse("LayoutTransition", text, "Transition paint properties or transforms on controls.");

      if (
        policies.includes("IntrinsicSizing") &&
        (id === "blockSize" || id === "inlineSize") &&
        /^[.\d]+(?:px|rem|em|ch)$/.test(text)
      ) {
        const overflow = sibling(id === "blockSize" ? "overflowBlock" : "overflowInline");

        const planned = overflow?.field.branches.some(
          (branch) =>
            branch.lits.every((lit) => lits.includes(lit)) &&
            ["auto", "scroll"].includes(branch.value.filter(Predicate.isString).join("")),
        );

        if (
          !planned &&
          !(
            id === "inlineSize" &&
            sibling("textOverflow")?.field.branches.some(
              (branch) =>
                branch.value.filter(Predicate.isString).join("") === "ellipsis" &&
                branch.lits.every((lit) => lits.includes(lit)),
            )
          )
        )
          refuse(
            "IntrinsicSizing",
            text,
            "Use a minimum size for text, or declare how overflow is handled.",
          );
      }

      const directional = () =>
        ((/\b(left|right)\b/.test(text) &&
          ["transformOrigin", "objectPosition", "backgroundPosition", "perspectiveOrigin"].includes(
            id,
          )) ||
          (id === "translate" && !/^(?:none|0(?:px)?(?: |$))/.test(text))) &&
        !lits.some((lit) => lit.includes(":dir(")) &&
        !slot.field.branches.some(
          (branch) =>
            branch.lits.some((lit) => lit.includes(":dir(")) &&
            lits.every((lit) => branch.lits.includes(lit)),
        );

      if (policies.includes("LogicalDirection") && directional())
        refuse(
          "LogicalDirection",
          text,
          "Declare the opposite direction with Cond.rtl or Cond.ltr.",
        );
    });
  }

  return look;
};
