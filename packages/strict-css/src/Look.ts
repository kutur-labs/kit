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
  Alpha,
  AnchorRead,
  Asks,
  Count,
  Frames,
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
import type { CompareNumber, Plain } from "./internal/decimal.ts";
import type { OpenTypeTag } from "./internal/ident.ts";
import type { Hex, Uncanonical } from "./internal/printed.ts";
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
import type * as Surface from "./Surface.ts";
import type { Assigned, Forced, Var } from "./Token.ts";

import * as Predicate from "effect/Predicate";

import { contentHeld, zoomHeld } from "./internal/access.ts";
import { framed, isColor, isTinted } from "./internal/branches.ts";
import { Clash, InvalidValue, shown } from "./internal/errors.ts";
import { fromFields, heldBy, lookIn, lookOf, merged, replaced, without } from "./internal/look.ts";
import { markOf } from "./internal/mark.ts";
import { contentId } from "./internal/names.ts";
import { putKeyframes, store } from "./internal/registry.ts";
import { constructedBy, group, kebab, longhand } from "./internal/table.ts";
import { read, wholeOf, type Single } from "./internal/value.ts";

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

type Clashes<U, A = U, B = U> =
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
            : Wrong<`"${Name}": "${V}" is not a number as JavaScript prints it: write 1rem, 0.5rem`>
        : V extends { readonly "~Checked": unknown }
          ? Wrong<`"${Name}" has a number Css.number checked: such a number is taken by a constructor that holds it to a range, as Css.mix, and by no key. A key's value is one literal, and a number the page gives is a dynamic property: Token.dynamic`>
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

type Ranged<Name extends string, Rg, V> = V extends `#${infer Digits}`
  ? Hex<Digits> extends true
    ? V
    : Wrong<`"${Name}": "${V}" is no hex color: #rgb, #rgba, #rrggbb or #rrggbbaa`>
  : [Rg] extends [never]
    ? V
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
  Extract<P, "@dark" | "!@dark" | "@forced-colors">,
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
type ColoredFrames<V> =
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
                    ? CheckedBranches<Name, Rg, V>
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
          ? ": Look.keyframes makes a value it takes"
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

type CheckedProperties<E extends string, F> = [keyof F] extends [never]
  ? Wrong<`"${E}" has no field: give it one, or leave it out`>
  : {
      readonly [K in keyof F]-?: {} extends Pick<F, K>
        ? Wrong<`"${K & string}" is optional: a look's fields are all there`>
        : K extends Constructed
          ? Wrong<`"${K & string}" ${ConstructedBy[K]}`>
          : [Narrowed<K, F[K]>] extends [never]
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
    };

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
                    ? CheckedKey<F, K>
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
type Narrow = Constructed | "opacity" | "filter" | "backdropFilter" | "mixBlendMode";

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
    : "an opacity is a number literal or Css.number: the check reads a token, a calculation or a part's fact of it nowhere exactly. A Surface.decor takes any"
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
        : never;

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
type PseudoSurface<E extends string, P, V> = "surface" extends keyof P
  ? [Exclude<keyof P, AppliesTo<E> | "surface" | "contrast">] extends [never]
    ? V
    : Wrong<`"${E}" takes a Surface's look of keys it applies: ${Exclude<keyof P, AppliesTo<E> | "surface" | "contrast"> & string} is none`>
  : Wrong<`"${E}" takes its fields, or a Surface's look for its fill`>;

// What the colors of an element draw: a value of `Contrast`, or such values by condition.
type CheckedContrast<V> = [StatedLeaves<V>] extends [Contrast.Any]
  ? V
  : Wrong<'"contrast" takes Contrast.text, Contrast.mark, Contrast.nothing or Contrast.inactive, or those by condition'>;

type StatedLeaves<V> = V extends Contrast.Any
  ? V
  : V extends object
    ? { readonly [C in keyof V]: StatedLeaves<V[C]> }[keyof V]
    : V;

// The surfaces an element lies on.
type CheckedOn<V> = V extends Surface.On
  ? V
  : Wrong<'"on" takes a list of the surfaces the element lies on, each made by Surface.ground or Surface.make, or Surface.unknown'>;

// --- What a reader is owed ---------------------------------------------------------------------
//
// A program known to fail a success criterion of WCAG 2.2, at level A or AA, or 2.3.3 at AAA:
// each check reads one field, and the run asks the same of the field (internal/access.ts).

// Every branch of a field, one value among them.
type Ways<V> = V extends Leaf ? Branch<"", V> : Flat<V>;

// What a field a reader is owed something of says: what its key holds it to first, and then what
// the reader is owed.
type Owed<V, Checked, Unowed_> = [V] extends [Checked]
  ? [Unowed_] extends [never]
    ? Checked
    : Unowed_
  : Checked;

// The keys whose field a check reads. A field of another key is asked nothing here.
type Heeded = "fontSize" | "content" | "animationName" | "scrollBehavior" | Showing | ForcedKey;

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

// Whether a branch `B` is answered for a reader who asks the page to move less: it excludes
// `@reduced-motion`, or a branch of exactly `B` and `@reduced-motion` holds a value that moves
// nothing. Of `{ rest: slide, [Cond.reducedMotion]: fade }`, `rest` is answered by the branch.
type Calmed<U, PB extends string, Calm> =
  "!@reduced-motion" extends Lits<PB>
    ? true
    : true extends (
          U extends Branch<infer PC, infer VC>
            ? Both<Lits<PC>, Lits<PB> | "@reduced-motion"> extends true
              ? [VC] extends [Calm]
                ? true
                : never
              : never
            : never
        )
      ? true
      : false;

// The longhands keyframes of a value move: what they animate outside the still set.
type Moving<V> =
  V extends Frames<infer P>
    ? Exclude<P, Still>
    : V extends List<infer I, string>
      ? I extends Frames<infer P>
        ? Exclude<P, Still>
        : never
      : never;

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

// Whether an outline's color draws nothing: `transparent`, a hex color of alpha 0 (`#0000`,
// `#00000000`) and a color of alpha 0 (`Css.alpha(color, 0)`), and, as a text color that hides
// is read (`Hides`), a color of an alpha below 0.1, a token whose default may be one, and
// `Css.when` or `Css.mix` that may give one. Chromium draws the browser's ring in the outline's
// color, so each takes the ring away as `transparent` does (scratchpad/verify-b3-rules tokenClear,
// mixClear, whenClear).
type IsClear<V> = V extends "transparent" | Alpha<0>
  ? true
  : V extends `#${infer _1}${infer _2}${infer _3}${infer R}`
    ? R extends "0"
      ? true
      : R extends `${infer _4}${infer _5}${infer _6}${infer T}`
        ? T extends "00"
          ? true
          : false
        : false
    : V extends string | number
      ? false
      : true extends Hides<"color", V>
        ? true
        : false;

// A branch that cannot hold while the element shows its keyboard's focus on a screen: under
// print, under forced colors (whose own check is the build's, SC116), or where the element is
// not focused.
type Unfocused<L> = [Extract<L, "@print" | "@forced-colors" | `!${ShownFocus}`>] extends [never]
  ? false
  : true;

// Whether a branch of a field of the outline takes the ring away where the element may be in
// focus on a screen: `rest` among them.
type Removes<V, Gone> = true extends (
  Ways<V> extends infer U
    ? U extends Branch<infer P, infer W>
      ? Unfocused<Lits<P>> extends true
        ? never
        : Gone extends "none"
          ? W extends "none"
            ? true
            : never
          : IsClear<W> extends true
            ? true
            : never
      : never
    : never
)
  ? true
  : false;

// The keys and values that take the browser's focus ring away: any branch that holds on a
// screen where the element may be focused, `rest` among them. A width of 0 alone takes none: the
// browser's `:focus-visible` sets `outline-style: auto`, which Chromium, Firefox and WebKit draw
// at any width.
type RingGone<F> =
  | ("outlineStyle" extends keyof F
      ? Removes<F["outlineStyle"], "none"> extends true
        ? true
        : never
      : never)
  | ("outlineColor" extends keyof F
      ? Removes<F["outlineColor"], "clear"> extends true
        ? true
        : never
      : never);

/**
 * The branches of the element's own focus that a look's fields draw something by, in a key
 * that is drawn, a token's theme and a pseudo-element's among them, as the way to each:
 * `":focus-visible"`, `"!@forced-colors/:focus-within"`. A branch whose value is the field's
 * value at rest, an outline's style of none or color that draws nothing, and one in a key that
 * draws nothing (`cursor`, `zIndex`) show no focus, and are not among them.
 *
 * @since 0.1.0
 * @category models
 */
export type FocusIn<F> = F extends unknown
  ? {
      readonly [K in keyof F]: K extends Pseudo
        ? Boxed<K, F[K]> extends true
          ? FocusIn<F[K]>
          : never
        : K extends Undrawn
          ? never
          : ShownBy<K, Unassigned<F[K]>, F, true>;
    }[keyof F]
  : never;

// A field's value, a token's theme's as the value it gives.
type Unassigned<V> = V extends Assigned<string, infer W> ? W : V;

// A pseudo-element of a box: `::before` and `::after` draw one only with `content`.
type Boxed<K, F> = K extends "::before" | "::after"
  ? "content" extends keyof F
    ? Unassigned<F["content" & keyof F]> extends "none" | "normal"
      ? false
      : true
    : false
  : true;

/**
 * The values of a field, each branch's.
 *
 * @since 0.1.0
 * @category models
 */
export type BranchValues<V> = V extends Leaf
  ? V
  : Ways<V> extends infer U
    ? U extends Branch<string, infer W>
      ? W
      : never
    : never;

/**
 * The keys of a look's fields that have a branch of the element's own focus, whatever it draws:
 * what a sentence names where none of them shows the focus.
 *
 * @since 0.1.0
 * @category models
 */
export type FocusWritten<F> = F extends unknown
  ? {
      readonly [K in keyof F]: K extends Pseudo
        ? FocusWritten<F[K]>
        : Unassigned<F[K]> extends Leaf
          ? never
          : Ways<Unassigned<F[K]>> extends infer U
            ? U extends Branch<infer P, unknown>
              ? [Extract<Lits<P>, ShownFocus>] extends [never]
                ? never
                : K
              : never
            : never;
    }[keyof F]
  : never;

// The keys whose value draws nothing on the element by itself: a branch of focus in one shows
// no focus.
type Undrawn =
  | "cursor"
  | "zIndex"
  | "pointerEvents"
  | "userSelect"
  | "touchAction"
  | "willChange"
  | "isolation"
  | "contain"
  | `transition${string}`
  | `scroll${string}`;

// The ways of a field's branches of focus that draw something other than its value at rest, in a
// cell where the line of the key is drawn (`Lined`). On a screen (`Screen`) a line of a clear
// color draws nothing; under forced colors the user's color takes its place.
type ShownBy<K, V, F, Screen extends boolean> = V extends Leaf
  ? never
  : Ways<V> extends infer U
    ? U extends Branch<infer P, infer W>
      ? FocusLits<Lits<P>> extends true
        ? Blank<K, W> extends true
          ? never
          : Same<W, AtRest<V>> extends true
            ? never
            : Lined<K, F, P, Screen> extends true
              ? P
              : never
        : never
      : never
    : never;

// A value of a key that draws nothing: an outline's or a border's style of none, width of 0 or
// color that draws nothing, and a shadow of none.
type Blank<K, W> = K extends "outlineStyle" | `border${string}Style`
  ? W extends "none" | "hidden"
    ? true
    : false
  : K extends "outlineColor" | `border${string}Color`
    ? IsClear<W>
    : K extends "outlineWidth" | `border${string}Width`
      ? W extends 0 | "0" | "0px"
        ? true
        : false
      : K extends "boxShadow"
        ? W extends "none"
          ? true
          : false
        : false;

// A field of the look's fields, as its value: `undefined` where the look has no key.
type FieldIn<F, K extends string> = K extends keyof F ? Unassigned<F[K]> : undefined;

// Whether every branch of a field that holds in the cell of the way `P` draws nothing: the
// cell's literals imply the branch's, `rest` among them. A key the look has not is drawn (an
// outline's style is the browser's `auto` under focus, its color `currentColor`).
type BlankIn<K, V, P extends string> = [V] extends [undefined]
  ? false
  : true extends (
        Ways<V> extends infer U
          ? U extends Branch<infer PO, infer WO>
            ? Says<Lits<P>, Lits<PO>> extends true
              ? Blank<K, WO> extends true
                ? never
                : true
              : never
            : never
          : never
      )
    ? false
    : true;

// Whether the line a key of an outline or a border draws is drawn in the cell of the way `P`:
// an outline's style is not none, its width not 0 and its color draws something there, and a
// border has a style that is not none. A branch of focus of another key is drawn. An outline
// of the focus's style in a color that draws nothing changed no pixel on focus in Chromium,
// Firefox and WebKit (scratchpad/verify-b3-rules solidClear, solidWidth0, offsetOnly,
// borderColorNoStyle).
type Lined<K, F, P extends string, Screen extends boolean> = K extends `outline${string}`
  ? BlankIn<"outlineStyle", FieldIn<F, "outlineStyle">, P> extends true
    ? false
    : BlankIn<"outlineWidth", FieldIn<F, "outlineWidth">, P> extends true
      ? false
      : Screen extends false
        ? true
        : BlankIn<"outlineColor", FieldIn<F, "outlineColor">, P> extends true
          ? false
          : true
  : K extends `border${string}${"Color" | "Width"}`
    ? true extends {
        readonly [S in keyof F & `border${string}Style`]: BlankIn<
          "borderStyle",
          Unassigned<F[S]>,
          P
        > extends true
          ? never
          : true;
      }[keyof F & `border${string}Style`]
      ? true
      : false
    : true;

// A literal of the element's own focus: its focus, a focus inside it, and a marked element
// inside it in focus. `Cond.not` of one, another element's (`Cond.within`), and another state of
// the element beside it (`:hover`) are no focus it shows.
type ShownFocus =
  | ":focus"
  | ":focus-visible"
  | ":focus-within"
  | ":has(:focus-visible)"
  | `~has(${string}:focus${string})`;

// The literals of a branch that shows the element's focus on a screen: one of its own focus,
// and beside it no condition but that forced colors are off. A branch under forced colors alone
// shows nothing where they are off, and one under another condition of the page (`@print`,
// `Cond.not(Cond.dark)`) or of the element leaves a state with no focus shown.
type FocusLits<L> = [Extract<L, ShownFocus>] extends [never]
  ? false
  : [Exclude<L, ShownFocus | "!@forced-colors">] extends [never]
    ? true
    : false;

/**
 * `true` where a look's fields take the browser's focus ring away in a branch that holds where
 * the element may be focused on a screen (`outlineStyle` none, or an `outlineColor` that draws
 * nothing) and show no focus of the element: a branch of its own focus, alone or beside
 * `Cond.not(Cond.forcedColors)`, that draws something.
 *
 * @since 0.1.0
 * @category models
 */
export type Unringed<F> = [RingGone<F>] extends [never]
  ? false
  : [FocusIn<F>] extends [never]
    ? true
    : false;

// The keys forced colors draw as written: what shows focus wherever the page is drawn.
type KeptKey = "outlineStyle" | "outlineWidth" | `border${string}Style` | `border${string}Width`;

/**
 * Whether a look's fields draw the element's own focus in a key forced colors keep: an outline
 * or a border by a focus condition.
 *
 * @since 0.1.0
 * @category models
 */
export type RingsFocus<F> = F extends unknown
  ? [
      {
        readonly [K in keyof F & KeptKey]: ShownBy<K, Unassigned<F[K]>, F, false>;
      }[keyof F & KeptKey],
    ] extends [never]
    ? false
    : true
  : never;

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
        readonly [K in keyof F]: K extends Constructed
          ? Wrong<`"${K}" ${ConstructedBy[K]}, on an element`>
          : F[K] extends Leaf
            ? PacedCheck<F, "rest", K>
            : [Exclude<keyof F[K], Paced>] extends [never]
              ? { readonly [W in keyof F[K]]: PacedCheck<F, W, K> }
              : Wrong<`"${K & string}" has a value by condition: a part of a view transition is the document's, and takes a value by Cond.reducedMotion alone`>;
      };

// What a part's field is under reduced motion: its branch there, or its value at rest.
type UnderReduced<V> = V extends Leaf
  ? V
  : "@reduced-motion" extends keyof V
    ? V["@reduced-motion"]
    : "rest" extends keyof V
      ? V["rest"]
      : undefined;

/**
 * What a part of a view transition says of its keyframes: a sentence where what it draws under
 * reduced motion moves, which no engine stops there, and `unknown` otherwise.
 *
 * @since 0.1.0
 * @category models
 */
export type Unmoving<D> = D extends { readonly animationName: infer A }
  ? [Moving<UnderReduced<A>>] extends [never]
    ? unknown
    : WrongKeys<
        `"animationName": these keyframes move these keys under prefers-reduced-motion, where no engine stops them: give a branch [Cond.reducedMotion] with "none" or keyframes that move nothing, or key these with Cond.not(Cond.reducedMotion)`,
        Moving<UnderReduced<A>>
      >
  : unknown;

/**
 * `unknown` for the group of a view transition that says what is drawn under reduced motion: a
 * branch `[Cond.reducedMotion]` of `animationName` that is `"none"` or keyframes that move
 * nothing, or such a value at rest. A sentence otherwise: the browser's own animation of the
 * group moves and sizes it there.
 *
 * @since 0.1.0
 * @category models
 */
export type StillGroup<G> = G extends { readonly animationName: infer A }
  ? [UnderReduced<A>] extends [Calm]
    ? unknown
    : Wrong<GroupMoves>
  : Wrong<GroupMoves>;

type GroupMoves =
  'the browser moves the group of a view transition (transform, width, height) under prefers-reduced-motion too: give group: { animationName: { [Cond.reducedMotion]: "none" } }; the old and new snapshots still cross-fade';

// A value of `animationName` that moves nothing: none, or keyframes of the still set alone.
type Calm = "none" | Frames<Still> | List<Frames<Still> | "none", string>;

// The longhands a branch of `animationName` moves with no answer under reduced motion.
type Unstill<U, All = U> =
  U extends Branch<infer P, infer V>
    ? [Moving<V>] extends [never]
      ? never
      : Calmed<All, P, Calm> extends true
        ? never
        : Moving<V>
    : never;

// A branch of `scrollBehavior` that scrolls smoothly with no answer under reduced motion.
type Smooth<U, All = U> =
  U extends Branch<infer P, "smooth">
    ? Calmed<All, P, "auto"> extends true
      ? never
      : true
    : never;

/**
 * The keys that show or hide an element.
 *
 * @since 0.1.0
 * @category models
 */
export type Showing =
  | "color"
  | "WebkitTextFillColor"
  | "opacity"
  | "visibility"
  | "display"
  | "contentVisibility"
  | "scale"
  | "blockSize"
  | "maxBlockSize"
  | "inlineSize"
  | "maxInlineSize";

// A size of 0, in any unit: `0px`, `0rem`, `0%`. A canonical number has no leading 0 but this.
type ZeroSize<T extends string> = T extends `0.${string}`
  ? false
  : T extends `0${string}`
    ? true
    : false;

/**
 * Whether a value of `K` hides the element: an opacity below 0.1, which no reader sees, a size of
 * 0, a scale with a factor of 0, text drawn in a color of an alpha below 0.1 (`transparent`, a hex
 * of 4 or 8 digits, `Css.rgb` and the other channel constructors, and `Css.alpha`, given such an
 * alpha), and the keywords that hide it. A token hides it where a value of its default does
 * (`Token.Answers`), and `Css.when` where a value it chooses among does. A calculation is not
 * read here.
 *
 * @since 0.1.0
 * @category models
 */
export type Hides<K, V> = V extends string | number
  ? OwnHides<K, V>
  : V extends Var<Kind, string, string, string, infer A>
    ? true extends (A extends `=${infer W}` ? Hides<K, W> : never)
      ? true
      : false
    : V extends { readonly "~Factors": infer F }
      ? K extends "scale"
        ? true extends Hides<"scale", F>
          ? true
          : false
        : false
      : V extends { readonly "~Tests": string; readonly "~Choices": infer I }
        ? true extends Hides<K, I>
          ? true
          : false
        : V extends { readonly "~Alpha": infer A }
          ? K extends "color" | "WebkitTextFillColor"
            ? Hides<"opacity", A>
            : false
          : false;

// A hex color whose alpha is below 0.1: a fourth digit of 0 or 1 (0 and 17 of 255), and an alpha
// pair of 00 to 19 (25 of 255). Each digit is read by itself, so the pair is not a union of
// every hex color.
type FaintHex<V> = V extends `#${infer _R}${infer _G}${infer _B}${infer A}`
  ? A extends "0" | "1"
    ? true
    : A extends `${string}${string}${string}${infer H}${infer L}`
      ? H extends "0"
        ? L extends HexDigit
          ? true
          : false
        : H extends "1"
          ? L extends Digit
            ? true
            : false
          : false
      : false
  : false;

type HexDigit = Digit | "a" | "b" | "c" | "d" | "e" | "f" | "A" | "B" | "C" | "D" | "E" | "F";

type OwnHides<K, V> = V extends string | number
  ? K extends "color" | "WebkitTextFillColor"
    ? V extends "transparent"
      ? true
      : FaintHex<V>
    : K extends "opacity"
      ? `${V}` extends
          | "0"
          | `0.0${string}`
          | `${number}e-${string}`
          | `${Digit}%`
          | `${Digit}.${string}%`
        ? true
        : false
      : K extends "visibility"
        ? V extends "hidden" | "collapse"
          ? true
          : false
        : K extends "display"
          ? V extends "none"
            ? true
            : false
          : K extends "contentVisibility"
            ? V extends "hidden"
              ? true
              : false
            : K extends "scale"
              ? `${V}` extends "0" | "0%"
                ? true
                : false
              : ZeroSize<`${V}`>
  : false;

// What a branch is shown under the pointer of: `""` for the element itself, and the opening of
// the literal of a mark, `~within(row`, where the element is shown under the pointer on the mark.
type HoverOf<L> = L extends ":hover"
  ? ""
  : L extends `~${infer R}(${infer M}:hover)`
    ? `~${R}(${M}`
    : never;

// The literals that show the element under a focus of the element itself, or of the mark. A
// reveal on a mark's hover is answered by the element's own focus too, but where `display` or
// `visibility` hides the element: hidden so, it takes no focus.
type OwnFocus = ":focus" | ":focus-visible" | ":focus-within" | ":has(:focus-visible)";

type FocusOf<K, S> = S extends ""
  ? OwnFocus
  : S extends string
    ? | `${S}:focus)`
      | `${S}:focus-visible)`
      | `${S}:focus-within)`
      | (K extends "display" | "visibility" ? never : OwnFocus)
    : never;

// The elements and marks a branch that says more than the hidden branch's literals `LH` shows the
// element under the pointer of.
type RevealedBy<K, U, LH> =
  U extends Branch<infer P, infer V>
    ? Hides<K, V> extends true
      ? never
      : Says<Lits<P>, LH> extends true
        ? HoverOf<Exclude<Lits<P>, LH>>
        : never
    : never;

// Whether a branch of exactly the literals `LH` and `L` shows the element.
type ShownAt<K, U, LH, L> = true extends (
  U extends Branch<infer P, infer V>
    ? Hides<K, V> extends true
      ? never
      : Both<Lits<P>, LH | L> extends true
        ? true
        : never
    : never
)
  ? true
  : false;

// What is wrong with a field that hides an element and shows it under the pointer: `"own"` where
// it is hidden from the pointer and shown under its own, and `"self:…"` or `"mark:…"` where a
// focus of the element or the mark (`focus`), a device that cannot hover (`unhover`), or both
// (`both`) do not show it. Each hidden branch is asked, and answered by a branch of exactly its
// literals and one more.
type Unrevealed<K, U, All = U> =
  U extends Branch<infer PH, infer VH>
    ? Hides<K, VH> extends true
      ? RevealedBy<K, All, Lits<PH>> extends infer S
        ? S extends string
          ? S extends ""
            ? K extends "display" | "visibility"
              ? "own"
              : Unanswered<K, All, Lits<PH>, S, "self">
            : Unanswered<K, All, Lits<PH>, S, "mark">
          : never
        : never
      : never
    : never;

// A branch hidden where the device can hover needs no answer where it cannot: it holds nowhere
// there.
type Unanswered<K, U, LH, S, Say extends string> = true extends (
  FocusOf<K, S> extends infer F ? (F extends string ? ShownAt<K, U, LH, F> : never) : never
)
  ? "@hover" extends LH
    ? never
    : ShownAt<K, U, LH, "!@hover"> extends true
      ? never
      : `${Say}:unhover`
  : "@hover" extends LH
    ? `${Say}:focus`
    : ShownAt<K, U, LH, "!@hover"> extends true
      ? `${Say}:focus`
      : `${Say}:both`;

// A value the user's colors draw: a system color, `currentColor`, such a token, the browser's own
// `auto`, and a sequence of them (`scrollbarColor`). `transparent` draws nothing, which a
// background alone may. A wide keyword is none: with forced-color-adjust none, which an ancestor
// or another field can set, Chromium draws the parent's author colors through `inherit`, `unset`
// and `revert`, and black on the black Canvas of a dark palette through `initial`.
type OwnColors<K, V> =
  Forced<V> extends true
    ? true
    : V extends "auto"
      ? true
      : V extends "transparent"
        ? K extends "backgroundColor"
          ? true
          : false
        : V extends Seq<readonly [infer A, infer B], string>
          ? Forced<A> extends true
            ? Forced<B>
            : false
          : false;

/**
 * A value a branch under forced colors draws that is not the user's own, of a key `K` (`""` for a
 * token's default or a theme's value), or `never`.
 *
 * @since 0.1.0
 * @category models
 */
export type Unforced<K, U> =
  U extends Branch<infer P, infer V>
    ? "@forced-colors" extends Lits<P>
      ? OwnColors<K, V> extends true
        ? never
        : V
      : never
    : never;

/**
 * What a field of a color says under forced colors, as a sentence, or `never`: a branch there
 * that is not the user's own. `Name` is the key or the token, and `K` the key (`""` for a token's
 * default or a theme's value).
 *
 * @since 0.1.0
 * @category models
 */
export type UnforcedField<Name extends string, K, V> = [Unforced<K, Ways<V>>] extends [never]
  ? never
  : Wrong<`"${Name}" under @forced-colors is ${Shown<Unforced<K, Ways<V>>>}, which is no system color of the user's palette. With forced-color-adjust: auto the browser replaces it, so the branch draws nothing. With none it ignores the user's colors. Write Css.system("…"), currentColor, or a token that answers forced colors`>;

/**
 * What a size zoom cannot double a value of `fontSize` would draw, or `never`, as the look's check
 * reads it: what a theme of a token that zooms is held to.
 *
 * @since 0.1.0
 * @category models
 */
export type UnzoomedField<V> = Unzoomed<V>;

// A value as a sentence names it: a token by its name, text as it is written.
type Shown<V> =
  V extends Var<Kind, infer G, infer N, string>
    ? `${G}.${N}`
    : V extends { readonly "~System": infer N extends string }
      ? `Css.system("${N}")`
      : V extends string | number
        ? `"${V}"`
        : "a composed color";

// A text size zoom cannot double (WCAG 2.2 1.4.4): a length of the viewport or a container alone,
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

type OwnUnzoomed<W> =
  W extends Value<Kind, infer R>
    ? ZoomRead<"fixed"> extends R
      ? ZoomRead<"scaled"> extends R
        ? ZoomRead<"against"> extends R
          ? true
          : false
        : true
      : false
    : false;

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
  : "a calculation that can be lengths of the viewport or a container alone";

// What a field of `K` fails, as a sentence, or never. `E` is the pseudo-element it is under.
type Unowed<E extends string, K, V> = K extends "fontSize"
  ? [Unzoomed<V>] extends [never]
    ? never
    : Wrong<`"fontSize": ${ShownSize<Unzoomed<V>>} keeps its size when the page is zoomed, or shrinks: add a rem or em term, and subtract none, so zoom doubles it. In min(), max(), clamp() and random(), add it to each term that can be chosen`>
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
      ? [Unstill<Ways<V>>] extends [never]
        ? never
        : WrongKeys<
            `"animationName": these keyframes move these keys, and nothing says what is drawn under prefers-reduced-motion: no engine stops them there. Give a branch of its conditions and [Cond.reducedMotion] with keyframes that move nothing, or "none", or key this one with Cond.not(Cond.reducedMotion)`,
            Unstill<Ways<V>>
          >
      : K extends "scrollBehavior"
        ? [Smooth<Ways<V>>] extends [never]
          ? never
          : Wrong<`"scrollBehavior" is "smooth" under prefers-reduced-motion too: no engine scrolls at once there. Key it with Cond.not(Cond.reducedMotion), or give [Cond.reducedMotion]: "auto"`>
        : V extends Leaf
          ? never
          : // Two branches that clash are said first, as `CheckedValue` says them.
            [Broken<Flat<V>> | Clashes<Flat<V>>] extends [never]
            ? // The literals of every branch, as `Cued` reads them: a check of a branch under
              // forced colors, or under the pointer, is asked only of a field that has one.
              Cond.Literals<Conds<V>> extends infer L
              ? K extends ForcedKey
                ? (
                    "@forced-colors" extends L ? UnforcedField<K & string, K, V> : never
                  ) extends infer F
                  ? [F] extends [never]
                    ? Unshown<K, V, L>
                    : F
                  : never
                : Unshown<K, V, L>
              : never
            : never;

// What a field of branches that hides an element and shows it under the pointer says, or `never`.
// `L` is the literals of its branches.
type Unshown<K, V, L> = K extends Showing
  ? [HoverOf<L>] extends [never]
    ? never
    : [Unrevealed<K, Ways<V>>] extends [never]
      ? never
      : "own" extends Unrevealed<K, Ways<V>>
        ? Wrong<`"${K & string}" hides this element from the pointer and shows it under its own :hover: hidden so, it takes no pointer and no focus, and is never shown. Show it under the pointer on a mark around it, Cond.within(mark, Cond.hover), and under Cond.within(mark, Cond.focusWithin)`>
        : Wrong<`"${K & string}" shows this element under :hover alone, which a keyboard and a device that cannot hover never give: show it too in a branch of the hidden one's conditions and ${Answer<Unrevealed<K, Ways<V>>>}`>
  : never;

// What a field that shows an element under :hover alone is to be answered with: a focus of the
// mark or the element, a device that cannot hover, or both.
type Answer<R> = [Extract<R, `${string}:${"focus" | "both"}`>] extends [never]
  ? "[Cond.not(Cond.hoverable)]"
  : `${[Extract<R, `mark:${string}`>] extends [never] ? "[Cond.focusWithin]" : "Cond.within(mark, Cond.focusWithin)"}${[Extract<R, `${string}:${"unhover" | "both"}`>] extends [never] ? "" : ", and in one of them and [Cond.not(Cond.hoverable)]"}`;

// --- What a look says of itself -----------------------------------------------------------------

/** Every value a field can be. */
export type Leaves<V> = V extends Leaf ? V : { readonly [C in keyof V]: Leaves<V[C]> }[keyof V];

type Conds<V> = V extends Leaf
  ? never
  : Exclude<keyof V, "rest"> | { readonly [C in keyof V]: Conds<V[C]> }[keyof V];

// A token group a value reads is no fact of a part: it is held to the contract's groups.
type FieldFacts<V> =
  V extends Assigned<string, infer W>
    ? FieldFacts<W>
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
      ? // The element that takes a mark has the facts the mark promises its readers.
        F[K] extends Cond.Mark<string, infer S>
        ? S
        : never
      : K extends "on" | "surface"
        ? never
        : FieldFacts<F[K]>;
}[keyof F];

/**
 * What two looks must not share to be drawn at once: a longhand, one token, one property of a
 * pseudo-element, the mark.
 */
export type Slots<F> =
  | Sets<keyof F>
  | Extract<keyof F, `--${string}` | "mark" | Statement>
  | Within<F, keyof F>;

// What a look states for the build's check of contrast, and emits no CSS for.
type Statement = "contrast" | "on" | "surface";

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
  : Wrong<"this is no look: Look.make({ … }) makes one, and Look.empty is the look that sets nothing">;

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
    : WrongKeys<
        "both looks set these keys: Look.replace says which one is drawn",
        Extract<Slots<A>, Slots<B>>
      >
  : Wrong<Each<A, B>>;

// The first check's sentence, or the second's: two sentences in one intersection are `never`,
// which names neither.
type Then<First, Second> = First extends Wrong<string> ? First : Second;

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
export const merge: <const Ls extends ReadonlyArray<Like>>(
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
              Then<
                Disjoint<FieldsOf<Ls[0]>, FieldsOf<Ls[1]>>,
                Even<
                  Merged<FieldsOf<Ls[0]>, FieldsOf<Ls[1]>>,
                  keyof FieldsOf<Ls[0]> | keyof FieldsOf<Ls[1]>
                >
              >,
          ]
        : Ls["length"] extends 0 | 1
          ? // One member, so that one look is "not assignable" to the sentence: against a list
            // of two the compiler counts the arguments and says no more.
            readonly [look: Wrong<Lone>]
          : {
              readonly [I in keyof Ls]: Ls[I] &
                Then<DisjointAt<FieldsOf<Ls[I]>, Shared<Ls>>, Even<MergedAll<Ls>, KeysOfAll<Ls>>>;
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

type Replaces<A, B> = [Each<A, B>] extends [never]
  ? [Exclude<Slots<B>, Slots<A>>] extends [never]
    ? unknown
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

type Stop = "from" | "to" | `${number}%`;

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

type Frame = {
  readonly [K in Key]?: Exclude<ValueOf<K>, Value<Kind, string>> | (Value<Kind> & ValueOf<K>);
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

// A frame is held to what a look is: a value of its key each, and no longhand set twice.
type CheckedFrame<F> = [keyof F] extends [never]
  ? Wrong<"a stop sets a property: this one sets none">
  : CheckedKeys<F>;

type CheckedFrames<F> = [keyof F] extends [never]
  ? Wrong<"keyframes have a stop: from, to, or 0% to 100%">
  : {
      readonly [S in keyof F]: IsStop<S> extends true
        ? [Twin<F, S>] extends [never]
          ? CheckedFrame<F[S]>
          : Wrong<`"${Twin<F, S>}" and "${S & string}" are one stop: write one`>
        : Wrong<`"${S & string}" is no stop: from, to, or 0% to 100%`>;
    };

type CheckedKeys<F> = {
  readonly [K in keyof F]: K extends Constructed
    ? Wrong<`"${K}" ${ConstructedBy[K]}`>
    : K extends Key
      ? [Overlap<F, K>] extends [never]
        ? // A frame draws its value as the key would: generated text and a text size are held
          // as on the key.
          Owed<
            F[K],
            Below<K, RangeOf<K>, F[K]>,
            K extends "content" | "fontSize" ? Unowed<"", K, F[K]> : never
          >
        : WrongKeys<
            "this key and another of this frame set one longhand: write the longhands",
            Overlap<F, K>
          >
      : Wrong<`"${K & string}" is not a property`>;
};

// The tokens the declarations of keyframes read, which a recipe holds as it holds what the key
// that names them reads, and whether one carries a color (`Css.TintRead`): a shadow carries one
// by its kind, as the run reads it (`isTinted`).
type FrameReads<F> = {
  readonly [S in keyof F]: {
    readonly [K in keyof F[S]]:
      | Extract<ReadsOf<F[S][K]>, TokenRead | TintRead>
      | (Tinted<F[S][K]> extends true ? TintRead : never);
  }[keyof F[S]];
}[keyof F];

/**
 * Keyframes, as a value of `animationName`. A frame holds values, never branches.
 *
 * @since 0.1.0
 * @category constructors
 */
export const keyframes = <const F extends { readonly [S in Stop]?: Frame }>(
  frames: F & CheckedFrames<F>,
): Frames<
  Extract<{ readonly [S in keyof F]: Sets<keyof F[S]> }[keyof F], PropName>,
  FrameReads<F>
> => {
  const animates = new Set<string>();
  let colored = false;
  // SAFETY: `CheckedFrames` holds the frames to more than this says, or is the sentence for
  // none at all; each is read again below.
  const written = Object.entries<object | undefined>(frames as never);

  // `from` is 0% and `to` is 100%. Two frames of one stop are both in the rule, and which one a
  // browser draws is their order.
  const twin = ["from", "0%"].every((stop) => Object.hasOwn(frames, stop))
    ? 'a frame for "from" and one for "0%"'
    : ["to", "100%"].every((stop) => Object.hasOwn(frames, stop))
      ? 'a frame for "to" and one for "100%"'
      : undefined;

  if (written.length === 0 || twin !== undefined) {
    throw new InvalidValue({
      where: "Look.keyframes",
      value: twin ?? "keyframes with no stop",
      takes:
        twin === undefined
          ? 'Keyframes have a stop: "from", "to" or a percentage from 0% to 100%.'
          : "They are one stop: write one.",
    });
  }

  const stops = written.map(([stop, frame]) => {
    // A stop past 100% is no part of an animation: a browser drops the frame.
    if (
      !/^(?:from|to|100%|(?:0|[1-9]\d?)(?:\.\d*[1-9])?%)$/.test(stop) ||
      !Predicate.isObject(frame) ||
      Object.keys(frame).length === 0
    ) {
      throw new InvalidValue({
        where: "Look.keyframes",
        value: shown(stop),
        takes:
          'A stop is "from", "to" or a percentage from 0% to 100%, with an object of at least one key and its value.',
      });
    }

    return {
      stop,
      declarations: Object.entries<unknown>({ ...frame }).flatMap(([name, given]) => {
        // SAFETY: `read` refuses what is no value of the key.
        const written = given as Single;
        const where = `Look.keyframes: ${stop}: ${name}`;
        const own = longhand(name);
        const shared = own === undefined ? group(name) : undefined;
        const spec = own ?? shared;
        const by = constructedBy(name);

        // A frame of a fill or a scheme: the build reads a fill and a scheme as a constructor
        // writes them, and an animation is none.
        if (by !== undefined) {
          throw new InvalidValue({
            where: "Look.keyframes",
            value: `the key ${JSON.stringify(name)}`,
            takes: `${by.replace(/^"[^"]*" /, "It ")}, never by keyframes.`,
          });
        }

        if (spec === undefined) {
          throw new InvalidValue({
            where: "Look.keyframes",
            value: `the key ${JSON.stringify(name)}`,
            takes: "It is not a property a look sets.",
          });
        }

        if (Predicate.isObject(given) && !Object.hasOwn(given, "tree")) {
          throw new InvalidValue({
            where,
            value: "branches",
            takes:
              "A frame holds values, never branches: a condition has no meaning inside an animation.",
          });
        }

        const value = read(where, spec, written);

        // A frame draws its value as the key would: generated text and a text size are held
        // as on the key.
        if (name === "content") contentHeld(where, written);

        if (name === "fontSize") zoomHeld(where, written);

        if (isColor(written) || isTinted(written)) colored = true;

        if (value.reads.length > 0) {
          throw new InvalidValue({
            where,
            value: `a value that reads ${value.reads.join(", ")}`,
            takes: "A frame reads no fact of a part.",
          });
        }

        for (const member of shared?.longhands ?? [name]) animates.add(member);

        return [{ property: kebab(name), value: wholeOf(value) }];
      }),
    };
  });

  const encoding = JSON.stringify(stops);
  const id = contentId(encoding);
  const held = store().keyframes.get(id);

  if (held !== undefined && JSON.stringify(held.stops) !== encoding) {
    throw new Clash({
      named: `the keyframes ${id}`,
      first: JSON.stringify(held.stops),
      second: encoding,
      hashed: true,
    });
  }

  putKeyframes({ id, stops, animates: [...animates], colored });

  // SAFETY: Frames is opaque. Its type holds what the keyframes animate; a field takes the id
  // back by the key `framed` set.
  return framed(id) as never;
};
