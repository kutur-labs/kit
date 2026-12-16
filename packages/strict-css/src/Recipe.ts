/**
 * Recipes: everything one element of a component can be drawn with, as one value.
 *
 * ```ts
 * export const button = Recipe.make(Part.make("app/Button", Part.noFacts), {
 *   base: control,
 *   variants: {
 *     variant: Recipe.withDefault({ solid, outline }, "outline"),
 *     size: Recipe.optional({ sm, md, lg }),
 *     active: Recipe.flag(),
 *   },
 *   compound: { held: { when: { active: true }, by: "variant", looks: { solid: a, outline: b } } },
 * })
 *
 * type ButtonProps = Recipe.Props<typeof button>
 * // { readonly variant?: "solid" | "outline"; readonly size?: "sm" | "md" | "lg"; readonly active?: boolean }
 * ```
 *
 * One rule decides what is drawn, and it is not order: the rule that names more variants wins.
 * `base` names none, a case of a variant names one, a compound names those of its `when` and
 * `by`. Two rules that can both apply, set one key, and of which neither names every variant the
 * other does and one more, are a type error on the recipe.
 *
 * A style module imports this module. A view imports the recipes and gives them to its
 * renderer's binding, which draws them with `Drawing.make`.
 *
 * @since 0.1.0
 */

import type { Frames, List, ReadsOf } from "./Css.ts";
import type { Alike, Strangers, ThemedUnlisted } from "./internal/identity.ts";
import type { Key, PropName, Sets } from "./internal/table.ts";
import type { IsUnion, Wrong, WrongKeys } from "./internal/wrong.ts";
import type * as Look from "./Look.ts";
import type { Known, OverrideOf, Part, Rule as Grant } from "./Part.ts";
import type * as Surface from "./Surface.ts";
import type { Assigned, Dynamic } from "./Token.ts";

import * as Predicate from "effect/Predicate";

import { mark } from "./internal/drawable.ts";
import { InvalidValue, shown } from "./internal/errors.ts";
import { contractOf } from "./internal/part.ts";
import {
  compile,
  likeOf,
  recipeIn,
  recipeOf,
  DefaultTypeId,
  FlagTypeId,
  OptionalTypeId,
} from "./internal/recipe.ts";
import * as Looks from "./Look.ts";

declare const TypeId: unique symbol;

// A key of a pseudo-element: `Look.Checked` held each to the table.
type Pseudo = `::${string}`;

/**
 * A recipe. `P` is the contract of its element, `D` its definition, exactly as written.
 *
 * Opaque: a compiled recipe is a table of strings, so the type has no member a view could read.
 *
 * @since 0.1.0
 * @category models
 */
export interface Recipe<P, D extends Definition> {
  readonly [TypeId]: { readonly part: P; readonly definition: D };
}

/**
 * Any recipe.
 *
 * @since 0.1.0
 * @category models
 */
export type Any = Recipe<unknown, Definition>;

/**
 * A variant that is on or off. Its prop is a `boolean`, `false` where left out.
 *
 * @since 0.1.0
 * @category models
 */
export interface Flag<out F> {
  readonly [FlagTypeId]: { readonly look: Look.Like; readonly fields?: F };
}

/**
 * A variant a caller may leave out, and then none of its cases is drawn.
 *
 * @since 0.1.0
 * @category models
 */
export interface Optional<out C> {
  readonly [OptionalTypeId]: C;
}

/**
 * A variant a caller may leave out, and then this case is drawn.
 *
 * @since 0.1.0
 * @category models
 */
export interface Default<out C, out N> {
  readonly [DefaultTypeId]: { readonly cases: C; readonly name: N };
}

/** The cases of a variant, a look each. */
export type Cases = { readonly [name: string]: Look.Like };

// What a variant is inferred against: a case of any value. `FitCases` holds each to a look, so
// a case that is none is a sentence on that case.
/* oxlint-disable anti-slop/no-unsafe-dictionary-type -- a bound for inference that no code reads a value from: it takes any value so that `FitCases` is what refuses one, with a sentence */

type Written = { readonly [name: string]: unknown };

type Axis = Written | Optional<Written> | Default<Written, string> | Flag<unknown>;

/* oxlint-enable anti-slop/no-unsafe-dictionary-type */

type Axes = { readonly [variant: string]: Axis };

type Rule = {
  readonly when?: object | undefined;
  readonly by?: string | undefined;
  readonly look?: Look.Like | undefined;
  readonly looks?: Cases | undefined;
};

type Rules = { readonly [name: string]: Rule };

type Dynamics = { readonly [name: string]: Dynamic<string> };

/** What a recipe is made of, as types. */
export interface Definition {
  readonly base: unknown;
  readonly variants: Axes;
  readonly compound: Rules;
  readonly dynamic: Dynamics;
}

// --- What a variant is called by ----------------------------------------------------------------

/** The cases of a variant, whatever it was made with. A flag has none. */
export type CasesOf<A> =
  A extends Flag<unknown>
    ? never
    : A extends Optional<infer C>
      ? C
      : A extends Default<infer C, unknown>
        ? C
        : A;

// What a prop of the variant takes.
type Name<A> = A extends Flag<unknown> ? boolean : keyof CasesOf<A> & string;

// The variants a caller may leave out.
type Spare<V> = {
  readonly [K in keyof V]: V[K] extends
    | Flag<unknown>
    | Optional<unknown>
    | Default<unknown, unknown>
    ? K
    : never;
}[keyof V];

type Simplify<T> = { readonly [K in keyof T]: T[K] } & {};

// --- Checks -------------------------------------------------------------------------------------

// A look a part can take: it sets nothing the part writes inline and reads no fact it lacks.
// `S` is the part's facts and the dynamic properties the recipe lists, each as the fact a look
// reads it by.
type Fits<F, S extends string, W extends PropName, G extends Grant> =
  Look.Sole<F> extends Wrong<infer Said> ? Wrong<Said> : FitsPart<F, S, W, G>;

// An alias of its own. Written as the branch above, it is a type the checker makes again for
// every look: a conditional type that infers instantiates the whole of its other branch.
type FitsPart<F, S extends string, W extends PropName, G extends Grant> = [
  Extract<Look.Keys<F>, W>,
] extends [never]
  ? [Exclude<Look.Facts<F>, S>] extends [never]
    ? Shut<F, G> extends Wrong<string>
      ? Shut<F, G>
      : Look.Unshadowed<F, S>
    : [Exclude<Look.Facts<F>, S | `~dynamic:${string}`>] extends [never]
      ? WrongKeys<
          "these dynamic properties are read and not listed under `dynamic`",
          Unlisted<Exclude<Look.Facts<F>, S>>
        >
      : [Exclude<Look.MarkFacts<F>, S>] extends [never]
        ? WrongKeys<"this part does not have these facts", Exclude<Look.Facts<F>, S>>
        : WrongKeys<
            "the mark this look draws promises these facts, which this part does not write: make the mark with this part's facts. Of the states that shadow a condition it may promise more, for another part it is drawn on",
            Exclude<Look.MarkFacts<F>, S>
          >
  : WrongKeys<"the part writes these inline", Extract<Look.Keys<F>, W>>;

type Unlisted<Fact> = Fact extends `~dynamic:${infer N}` ? N : never;

// A key the contract refuses a caller is one no element around the part changes either. A theme
// is an assignment that is inherited, so a refused key reads a token of a group made by
// `Token.vars` only where the contract lists the group: what an override may theme, a theme set
// around the element may too. A value's type holds the groups it reads (`Css.TokenRead`).
//
// What a key reads is what its value reads, what the declarations of the keyframes it names
// read, and what the look itself sets a token it reads to: `Token.theme(open, { ink: shut.ink })`
// beside a refused key that reads `open.ink` reads `shut` on this element.
//
// The build holds the same (`SC007 Exposed`), and also follows a token to what another look of
// the recipe sets it to: a theme in the base and a refused key of a case are two looks here.
//
// A group is listed by its label in the keys and reads (`--palette`, `~token:palette`), and by
// the group itself in the grant's `groups`: a theme or a token of another group of a listed label
// is told by its identity (round tokens2), where the look holds the theme or the token itself. A
// value Css made reads a token by its label alone.
type Shut<F, G extends Grant> = [Exposed<F, Refused<G>, G["allow"], G["groups"]>] extends [never]
  ? [Estranged<F, Refused<G>, G["allow"], G["groups"]>] extends [never]
    ? unknown
    : WrongKeys<
        "a key this contract refuses a caller reads a token of another group of a label the contract lists, which an element around can set: read the group the contract lists, or give the other group another label and list it",
        Estranged<F, Refused<G>, G["allow"], G["groups"]>
      >
  : WrongKeys<
      "a key this contract refuses a caller reads these token groups, which an element around can set: list each in the contract's tokens, or make it with Token.local or Token.consts",
      Exposed<F, Refused<G>, G["allow"], G["groups"]>
    >;

// The longhands a grant refuses a caller.
type Refused<G extends Grant> = Exclude<G["deny"], G["allow"]>;

// The groups the refused keys of a look read that the contract does not list. `D` is the keys
// refused and `L` the keys allowed besides: a listed group is `--group` there, and a listed
// pseudo-element its name.
type Exposed<F, D, L, Gs> =
  // A token the recipe itself sets is a key too, and a caller's where the contract lists its
  // group.
  | {
      readonly [K in keyof F & `--${string}`]: K extends `${infer Group extends string}.${string}`
        ? Group extends L
          ? K extends ThemedUnlisted<F, Gs>
            ? ThemeReaches<F, K, L>
            : never
          : ThemeReaches<F, K, L>
        : never;
    }[keyof F & `--${string}`]
  | {
      readonly [K in Extract<keyof F, Key>]: [Extract<Sets<K>, D>] extends [never]
        ? never
        : Reaches<Reads<F, F[K]>, L>;
    }[Extract<keyof F, Key>]
  | {
      readonly [E in keyof F & Pseudo]: E extends L
        ? never
        : { readonly [K in keyof F[E]]: Reaches<Reads<F, F[E][K]>, L> }[keyof F[E]];
    }[keyof F & Pseudo];

type ThemeReaches<F, K extends keyof F, L> =
  F[K] extends Assigned<string, infer V> ? Reaches<Reads<F, V>, L> : never;

// The labels of the tokens of another group of a label the contract lists that the refused keys
// of a look read, as `Exposed` reads them: in the field, and through what the look sets a token
// of the field to.
type Estranged<F, D, L, Gs> =
  | {
      readonly [K in keyof F & `--${string}`]: K extends `${infer Group extends string}.${string}`
        ? Group extends L
          ? K extends ThemedUnlisted<F, Gs>
            ? ThemeStrangers<F, K, Gs>
            : never
          : ThemeStrangers<F, K, Gs>
        : never;
    }[keyof F & `--${string}`]
  | {
      readonly [K in Extract<keyof F, Key>]: [Extract<Sets<K>, D>] extends [never]
        ? never
        : StrangersOf<F, Look.Leaves<F[K]>, Gs>;
    }[Extract<keyof F, Key>]
  | {
      readonly [E in keyof F & Pseudo]: E extends L
        ? never
        : { readonly [K in keyof F[E]]: StrangersOf<F, Look.Leaves<F[E][K]>, Gs> }[keyof F[E]];
    }[keyof F & Pseudo];

type ThemeStrangers<F, K extends keyof F, Gs> =
  F[K] extends Assigned<string, infer V> ? StrangersOf<F, Look.Leaves<V>, Gs> : never;

// `Strangers` of the leaves `L`, and of what the look sets a token among them to, where the look
// themes the token's own group. `Seen` stops a circle, which `Token.theme` and the build refuse.
type StrangersOf<F, L, Gs, Seen extends string = never> =
  | Strangers<L, Gs>
  | (L extends {
      readonly "~token": `--${infer T extends `${string}.${string}`}`;
      readonly "~group": infer J;
    }
      ? T extends Seen
        ? never
        : `--${T}` extends keyof F
          ? F[`--${T}` & keyof F] extends Assigned<string, infer V, infer I>
            ? Alike<I, J> extends true
              ? StrangersOf<F, Look.Leaves<V>, Gs, Seen | T>
              : never
            : never
          : never
      : never);

// What a field of the look `F` reads, as above: each leaf by itself, so a token is followed to
// what the look sets it to only where the look themes the token's own group (round tokens2: a
// theme of another group of its label was followed).
type Reads<F, V> =
  Look.Leaves<V> extends infer L
    ? L extends unknown
      ? Read<L> | RethemedLeaf<F, L>
      : never
    : never;

// A token: what the look sets the token itself to, where its group is the one themed, and what
// the tokens its default reads are set to, by name. A value Css made reads tokens by name alone.
type RethemedLeaf<F, L> = L extends {
  readonly "~token": `--${infer T extends `${string}.${string}`}`;
  readonly "~group": infer J;
}
  ? Rethemed<F, Exclude<Read<L>, `~token:${T}`>, T> | Retoken<F, T, J>
  : Rethemed<F, Read<L>>;

type Retoken<F, T extends string, J> = `--${T}` extends keyof F
  ? F[`--${T}` & keyof F] extends Assigned<string, infer V, infer I>
    ? Alike<I, J> extends true
      ? Read<Look.Leaves<V>> extends infer Inner
        ? Inner | Rethemed<F, Inner, T>
        : never
      : never
    : never
  : never;

type Read<V> = ReadsOf<V> | FrameReadsOf<V>;

type FrameReadsOf<V> =
  V extends Frames<string, infer R>
    ? R
    : V extends List<infer I, string>
      ? I extends Frames<string, infer R>
        ? R
        : never
      : never;

// What the look sets each token `R` names to reads, and what the tokens that reads are set to
// read in turn. `Seen` stops a circle, which `Token.theme` and the build refuse.
type Rethemed<
  F,
  R,
  Seen extends string = never,
> = R extends `~token:${infer T extends `${string}.${string}`}`
  ? T extends Seen
    ? never
    : `--${T}` extends keyof F
      ? F[`--${T}` & keyof F] extends Assigned<string, infer V>
        ? Read<Look.Leaves<V>> extends infer Inner
          ? Inner | Rethemed<F, Inner, Seen | T>
          : never
        : never
      : never
  : never;

// A group of any name is what a helper typed `Css.Value<kind>` reads: no group is known of it.
// A read of a token by its name (`Css.ThemeRead`) is followed by `Rethemed`, and names no group.
type Reaches<R, L> = R extends `~token:${infer Group}`
  ? string extends Group
    ? never
    : Group extends `${string}.${string}`
      ? never
      : `--${Group}` extends L
        ? never
        : Group
  : never;

// The base, held to a look first: what is none has no fields to say anything of.
// A recipe with no `base` infers none, and is told to name one: a base left out and a base that
// draws nothing are the same recipe, and one of the two is written.
type FitBase<B, S extends string, W extends PropName, G extends Grant> = unknown extends B
  ? Wrong<"a recipe names its base, the look every combination has: Look.empty for a base that sets nothing">
  : Look.Alone<B> extends Wrong<infer Said>
    ? Wrong<Said>
    : // An intersection, not a choice: of a part a generic function takes, the choice would wait
      // on the part, and the base would be assignable to neither branch.
      FitsPart<Look.FieldsOf<B>, S, W, G> & Look.InactiveAtRest<Look.FieldsOf<B>>;

type FitLook<L, S extends string, W extends PropName, G extends Grant> = [L] extends [Look.Like]
  ? IsUnion<L> extends true
    ? Wrong<Several>
    : L & Fits<Look.FieldsOf<L>, S, W, G>
  : Wrong<"a case is a look: Look.make({ … }), or Look.empty for a case that draws nothing">;

// Of `flag ? a : b` as a case the recipe would check the fields of neither: a tie, a key the
// part writes inline and a fact it lacks are each hidden behind the other look.
type Several =
  "this look is one of several: a case is one look. A choice a view makes is a case of its own";

// A prop left out is read as the row "undefined", which is an optional variant's own.
type Reserved<N> = N extends "undefined"
  ? Wrong<'a case is not named "undefined": that is the row of a prop left out'>
  : never;

type FitCases<C, S extends string, W extends PropName, G extends Grant> = [keyof C] extends [never]
  ? Wrong<"a variant has a case">
  : {} extends Record<keyof C, 1>
    ? Wrong<"the cases of a variant are literals: these were widened to string">
    : {
        readonly [N in keyof C]-?: {} extends Pick<C, N>
          ? Wrong<`the case "${N & string}" is optional: a variant has a case or does not`>
          : [Reserved<N>] extends [never]
            ? FitLook<C[N], S, W, G>
            : Reserved<N>;
      };

type FitAxis<A, S extends string, W extends PropName, G extends Grant> =
  IsUnion<A> extends true
    ? Wrong<"this variant is one of several: its cases are one record, known where the recipe is made">
    : A extends Flag<infer F>
      ? A & Fits<F, S, W, G>
      : A extends Optional<infer C>
        ? Optional<FitCases<C, S, W, G>>
        : A extends Default<infer C, infer N>
          ? IsUnion<N> extends true
            ? Wrong<"the default is one case: this one is one of several">
            : Default<FitCases<C, S, W, G>, N>
          : FitCases<A, S, W, G>;

// --- Lists read side by side, in every combination --------------------------------------------
//
// A browser reads the lists of an element's animations, transitions, background layers and mask
// layers side by side, and a combination of cases draws the base under each case. A key is set
// by the base and by one variant at most (`Rivals`), so two keys of a set differ in length in
// some combination only where they do in the choices of their two variants, or of one, over the
// base: the types read each variant's choices over the base, and each two variants' together,
// which is every combination where two keys can differ. A key of the base a third variant sets
// in each of its choices is never drawn beside them, and is left out.

// The choices of a variant, each the fields it draws of a set, in a tuple: a union of records
// may be reduced to the widest.
type Choices<A> =
  A extends Flag<infer F>
    ? readonly [Look.Side<F>] | readonly [{}]
    : A extends Optional<infer C>
      ? CaseSides<C> | readonly [{}]
      : A extends Default<infer C, unknown>
        ? CaseSides<C>
        : CaseSides<A>;

type CaseSides<C> = { readonly [N in keyof C]: readonly [Look.Side<Look.FieldsOf<C[N]>>] }[keyof C];

// The keys of a set a variant draws in every choice.
type Always<A> = KeysOfEach<Choices<A>> extends (keys: infer K) => void ? K : never;

type KeysOfEach<Ch> = Ch extends readonly [infer R] ? (keys: keyof R) => void : never;

type KeysOfAny<Ch> = Ch extends readonly [infer R] ? keyof R : never;

// The variants that draw a key of a set in a choice.
type Touching<V> = {
  readonly [A in keyof V]: [KeysOfAny<Choices<V[A]>>] extends [never] ? never : A;
}[keyof V];

type AlwaysBesides<V, X> = { readonly [A in Exclude<Touching<V>, X>]: Always<V[A]> }[Exclude<
  Touching<V>,
  X
>];

type Over<R, F> = Omit<R, keyof F> & F;

// What is wrong in some choice of `A` over the base: each choice by itself.
type UnevenOne<Bs, V, A extends keyof V> = UnevenEach<
  Omit<Bs, AlwaysBesides<V, A> & PropertyKey>,
  Choices<V[A]>
>;

type UnevenEach<Bs, Ch> = Ch extends readonly [infer F] ? Look.UnevenSide<Over<Bs, F>> : never;

// What is wrong in some choices of `A` and of `B` together over the base.
type UnevenTwo<Bs, V, A extends keyof V, B extends keyof V> = UnevenBoth<
  Omit<Bs, AlwaysBesides<V, A | B> & PropertyKey>,
  Choices<V[A]>,
  Choices<V[B]>
>;

type UnevenBoth<Bs, Ch, Dh> = Ch extends readonly [infer F] ? UnevenEach<Over<Bs, F>, Dh> : never;

// What is wrong with the lists of a case of `A`, over the base or beside a case of another.
type UnevenAt<Bs, V, A extends Touching<V>> =
  | (UnevenOne<Bs, V, A> extends infer S extends string
      ? `in a case of "${A & string}" over the base, ${S}`
      : never)
  | {
      readonly [B in Exclude<Touching<V>, A>]: UnevenTwo<Bs, V, A, B> extends infer S extends string
        ? `in a case of "${A & string}" beside one of "${B & string}", ${S}`
        : never;
    }[Exclude<Touching<V>, A>];

// What the variants say of the lists of every combination: a sentence on each variant whose
// cases are uneven with the base or with another's. Inferred, so an error prints the sentence
// and not the name of an alias.
type EvenAcross<Bf, V> = [Touching<V>] extends [never]
  ? unknown
  : Look.Side<Bf> extends infer Bs
    ? {
        readonly [A in keyof V]: (
          A extends Touching<V> ? UnevenAt<Bs, V, A> : never
        ) extends infer S
          ? [S] extends [never]
            ? unknown
            : Wrong<S & string>
          : unknown;
      }
    : unknown;

// --- A decor and text in one combination -------------------------------------------------------
//
// A decor states that its element holds no text, so the build reads no color of its row: a case
// that colors or draws text over a decor the base or another variant draws is text at a contrast
// nothing reads (round gemini1 D1, D3, and the types gap the build alone refused). The base under
// each choice of a variant, and two variants' choices together, are every combination where a
// decor and text can meet; a recipe that states no decor is not read further.

// The choices of a variant, each the fields it draws, in a tuple.
type Picks<A> =
  A extends Flag<infer F>
    ? readonly [F] | readonly [{}]
    : A extends Optional<infer C>
      ? CasePicks<C> | readonly [{}]
      : A extends Default<infer C, unknown>
        ? CasePicks<C>
        : CasePicks<A>;

type CasePicks<C> = { readonly [N in keyof C]: readonly [Look.FieldsOf<C[N]>] }[keyof C];

type PickedDecor<Ch> = Ch extends readonly [infer F]
  ? F extends { readonly surface: Surface.Brand<"decor", string> }
    ? true
    : never
  : never;

// Whether the base or a choice of a variant states a decor.
type StatesDecor<Bf, V> = Bf extends { readonly surface: Surface.Brand<"decor", string> }
  ? true
  : true extends { readonly [A in keyof V]: PickedDecor<Picks<V[A]>> }[keyof V]
    ? true
    : false;

type DecorEach<Bf, Ch> = Ch extends readonly [infer F] ? Look.DecorText<Over<Bf, F>> : never;

type DecorBoth<Bf, Ch, Dh> = Ch extends readonly [infer F] ? DecorEach<Over<Bf, F>, Dh> : never;

// What is wrong in a case of `A`: over the base, or beside a case of another variant.
type DecorAt<Bf, V, A extends keyof V> =
  | (DecorEach<Bf, Picks<V[A]>> extends infer K extends string
      ? `in a case of "${A & string}" over the base, ${K}`
      : never)
  | {
      readonly [B in Exclude<keyof V, A>]: DecorBoth<
        Bf,
        Picks<V[A]>,
        Picks<V[B]>
      > extends infer K extends string
        ? `in a case of "${A & string}" beside one of "${B & string}", ${K}`
        : never;
    }[Exclude<keyof V, A>];

// What the variants say of a decor and text: a sentence on each variant whose case draws text
// over a decor, or a decor under text, in some combination.
type DecorAcross<Bf, V> =
  StatesDecor<Bf, V> extends true
    ? {
        readonly [A in keyof V]: DecorAt<Bf, V, A> extends infer S
          ? [S] extends [never]
            ? unknown
            : Wrong<`${S & string} colors or draws text, and Surface.decor states that its element holds no text: draw a fill that holds text with Surface.own({ fill, ink })`>
          : unknown;
      }
    : unknown;

// The looks a compound draws: its one look, or each of its table's.
type CompoundLooks<R> =
  | (R extends { readonly look: infer L } ? L : never)
  | (R extends { readonly looks: infer Ls } ? Ls[keyof Ls] : never);

// The keys of a side that hold a list.
type Listed<S> = {
  readonly [K in keyof S]: S[K] extends { readonly "~Items": unknown } ? K : never;
}[keyof S];

// What is wrong with the lists of a compound's look over the base, and over each choice of a
// variant it names: the compound is drawn after both. A look with no list in it is one value
// for each value of any list beside it, and is not asked.
type UnevenRule<Bs, V, R> =
  CompoundLooks<R> extends infer L
    ? L extends unknown
      ? Look.Side<Look.FieldsOf<L>> extends infer Cs
        ? [Listed<Cs>] extends [never]
          ? never
          : | Look.UnevenSide<Over<Bs, Cs>>
            | {
                readonly [A in RuleAxes<R> & keyof V]: UnevenUnder<Bs, Choices<V[A]>, Cs>;
              }[RuleAxes<R> & keyof V]
        : never
      : never
    : never;

type UnevenUnder<Bs, Ch, Cs> = Ch extends readonly [infer F]
  ? Look.UnevenSide<Over<Over<Bs, F>, Cs>>
  : never;

// What the compounds say of their lists: a sentence on the look of each compound that is
// uneven, or on its table.
type EvenCompounds<Bf, V, C> = [keyof C] extends [never]
  ? unknown
  : Look.Side<Bf> extends infer Bs
    ? {
        readonly [N in keyof C]: UnevenRule<Bs, V, C[N]> extends infer S
          ? [S] extends [never]
            ? unknown
            : {
                readonly [
                  K in C[N] extends { readonly look: unknown } ? "look" : "looks"
                ]: Wrong<`in the compound "${N & string}", ${S & string}`>;
              }
          : unknown;
      }
    : unknown;

type AxisSlots<A> =
  A extends Flag<infer F>
    ? Look.Slots<F>
    : {
        readonly [N in keyof CasesOf<A>]: Look.Slots<Look.FieldsOf<CasesOf<A>[N]>>;
      }[keyof CasesOf<A>];

// The other variants that set a key this one sets.
type Rivals<V, A extends keyof V> = {
  readonly [B in Exclude<keyof V, A>]: [Extract<AxisSlots<V[A]>, AxisSlots<V[B]>>] extends [never]
    ? never
    : B;
}[Exclude<keyof V, A>];

type SharedWith<V, A extends keyof V> = {
  readonly [B in Exclude<keyof V, A>]: Extract<AxisSlots<V[A]>, AxisSlots<V[B]>>;
}[Exclude<keyof V, A>];

// The members of `Object.prototype`, by name: what `name in Object.prototype` holds.
type Inherited =
  | ("constructor" | "hasOwnProperty" | "isPrototypeOf" | "propertyIsEnumerable")
  | ("toLocaleString" | "toString" | "valueOf" | "__proto__")
  | ("__defineGetter__" | "__defineSetter__" | "__lookupGetter__" | "__lookupSetter__");

// A record of string has no variant the checks below could name. The props a view gives are
// read by name off a plain object, so a variant has no name every object has a member of.
type CheckedAxes<V, S extends string, W extends PropName, G extends Grant> = string extends keyof V
  ? Wrong<"the variants of a recipe are literals: these were widened to string">
  : {
      readonly [A in keyof V]: A extends Inherited
        ? Wrong<`"${A & string}" is a member of every object: name the variant otherwise`>
        : [Rivals<V, A>] extends [never]
          ? FitAxis<V[A], S, W, G>
          : WrongKeys<
              `"${A & string}" and "${Rivals<V, A> & string}" set one key and neither names more. One variant owns a key: say what the two draw together in a compound`,
              SharedWith<V, A>
            >;
    };

type Selection<V, Wh> = [keyof Wh] extends [never]
  ? Wrong<"a compound names a variant: `when` selects at least one">
  : {
      readonly [K in keyof Wh]: K extends keyof V
        ? Wh[K] extends Name<V[K]>
          ? IsUnion<Wh[K]> extends true
            ? Wrong<`"${K & string}" selects one case: a compound for several is a table, \`by\` and \`looks\``>
            : Wh[K]
          : Wrong<`"${Wh[K] & (string | boolean)}" is not a case of "${K & string}"`>
        : Wrong<`"${K & string}" is not a variant of this recipe`>;
    };

type Table<A, L> = { readonly [N in keyof CasesOf<A>]: Look.Like } & {
  readonly [N in keyof L]: N extends keyof CasesOf<A>
    ? IsUnion<L[N]> extends true
      ? Wrong<Several>
      : Look.Like
    : Wrong<`"${N & string}" is not a case of this variant`>;
};

// --- No two rules tie ---------------------------------------------------------------------------

type RuleAxes<R> =
  | (R extends { readonly when: infer Wh } ? keyof Wh : never)
  | (R extends { readonly by: infer A } ? A : never);

type RuleSlots<R> =
  | (R extends { readonly look: infer L } ? Look.Slots<Look.FieldsOf<L>> : never)
  | (R extends { readonly looks: infer Ls }
      ? { readonly [N in keyof Ls]: Look.Slots<Look.FieldsOf<Ls[N]>> }[keyof Ls]
      : never);

type WhenOf<R> = R extends { readonly when: infer Wh } ? Wh : {};

// Two selections that no combination satisfies together: one variant, two cases.
type Apart<A, B> = true extends {
  readonly [K in keyof A & keyof B]: [A[K]] extends [B[K]] ? false : true;
}[keyof A & keyof B]
  ? true
  : false;

// `A` names every variant `B` names, and one more.
type More<A, B> = [B] extends [A] ? ([A] extends [B] ? false : true) : false;

// The variants a compound ties with: they set a key it sets, and it does not name them and one
// more.
type TiedAxes<V, R> = {
  readonly [A in keyof V]: [Extract<RuleSlots<R>, AxisSlots<V[A]>>] extends [never]
    ? never
    : More<RuleAxes<R>, A> extends true
      ? never
      : A;
}[keyof V];

// The other compounds a compound ties with.
type TiedRules<C, N extends keyof C> = {
  readonly [M in Exclude<keyof C, N>]: [Extract<RuleSlots<C[N]>, RuleSlots<C[M]>>] extends [never]
    ? never
    : Apart<WhenOf<C[N]>, WhenOf<C[M]>> extends true
      ? never
      : More<RuleAxes<C[N]>, RuleAxes<C[M]>> extends true
        ? never
        : More<RuleAxes<C[M]>, RuleAxes<C[N]>> extends true
          ? never
          : M;
}[Exclude<keyof C, N>];

type CheckedRule<V, R, S extends string, W extends PropName, G extends Grant> = R extends {
  readonly by: infer A;
}
  ? A extends keyof V
    ? V[A] extends Flag<unknown>
      ? { readonly by: Wrong<"a flag has one case: write `when: { flag: true }` and `look`"> }
      : {
          // With no `when` the table is the variant's own cases, written a second time.
          readonly when: R extends { readonly when: infer Wh }
            ? Selection<Omit<V, A>, Wh>
            : Wrong<"a compound names more than one variant: give `when`, or write these looks as the variant's cases">;
          readonly by: A;
          readonly looks: R extends { readonly looks: infer L }
            ? Table<V[A], L> & FitCases<L, S, W, G>
            : Table<V[A], {}>;
          readonly look?: never;
        }
    : { readonly by: Wrong<`"${A & string}" is not a variant of this recipe`> }
  : {
      readonly when: Selection<V, WhenOf<R>>;
      readonly look: R extends { readonly look: infer L } ? FitLook<L, S, W, G> : Look.Like;
      readonly by?: never;
      readonly looks?: never;
    };

// In a record of string no rule has another to tie with.
type CheckedRules<
  V,
  C,
  S extends string,
  W extends PropName,
  G extends Grant,
> = string extends keyof C
  ? Wrong<"the compounds of a recipe are literals: these were widened to string">
  : {
      readonly [N in keyof C]: [TiedAxes<V, C[N]>] extends [never]
        ? [TiedRules<C, N>] extends [never]
          ? CheckedRule<V, C[N], S, W, G>
          : Wrong<`"${N & string}" and "${TiedRules<C, N> & string}" can both apply, set one key, and neither names more variants`>
        : Wrong<`"${N & string}" sets a key the variant "${TiedAxes<V, C[N]> & string}" sets, and does not name it and one more`>;
    };

// The props are literals, and one dynamic property is one prop: two would write it twice to one
// inline style.
type CheckedDynamic<V, Dy> = string extends keyof Dy
  ? Wrong<"the dynamic props of a recipe are literals: these were widened to string">
  : {
      readonly [N in keyof Dy]: N extends keyof V
        ? Wrong<`"${N & string}" is a variant of this recipe`>
        : [Twin<Dy, N>] extends [never]
          ? Dy[N]
          : Wrong<`"${N & string}" and "${Twin<Dy, N> & string}" give one dynamic property`>;
    };

type NameOf<D> = D extends Dynamic<infer M> ? M : never;

type Twin<Dy, N extends keyof Dy> = {
  readonly [M in Exclude<keyof Dy, N>]: [NameOf<Dy[M]>] extends [NameOf<Dy[N]>] ? M : never;
}[Exclude<keyof Dy, N>];

// The dynamic properties a recipe gives its looks, as the facts they are read by.
type Given<Dy> = `~dynamic:${NameOf<Dy[keyof Dy]>}`;

// --- Constructors -------------------------------------------------------------------------------

/**
 * Makes a recipe for an element with a contract. The recipe takes the overrides made for the
 * contract's key, and the build reads each exported one over every row of the recipe.
 *
 * - `base`: the look every combination has.
 * - `variants`: for each variant, a look for each of its cases. A variant is required unless it
 *   is made with `Recipe.withDefault`, `Recipe.optional` or `Recipe.flag`.
 * - `compound`: looks for more than one variant at once, by name. `when` selects; `by` and
 *   `looks` give a look for each case of one more variant, and must name every case.
 * - `dynamic`: numbers the page computes, by the prop that gives each.
 *
 * @since 0.1.0
 * @category constructors
 */
export const make = <
  K extends string,
  S extends string,
  W extends PropName,
  A extends Grant,
  B,
  const V extends Axes = {},
  const C extends Rules = {},
  const Dy extends Dynamics = {},
>(
  part: Part<K, S, W, A> & Known<S>,
  definition: {
    // The look and not its fields: `flag ? a : b` is then inferred as the two, and named.
    readonly base: B & FitBase<B, S | Given<Dy>, W, A>;
    readonly variants?: V &
      CheckedAxes<V, S | Given<Dy>, W, A> &
      EvenAcross<Look.FieldsOf<B>, V> &
      DecorAcross<Look.FieldsOf<B>, V>;
    readonly compound?: C &
      CheckedRules<V, C, S | Given<Dy>, W, A> &
      EvenCompounds<Look.FieldsOf<B>, V, C>;
    readonly dynamic?: Dy & CheckedDynamic<V, Dy>;
  },
): Recipe<
  Part<K, S, W, A>,
  {
    readonly base: Look.FieldsOf<B>;
    readonly variants: V;
    readonly compound: C;
    readonly dynamic: Dy;
  }
> => {
  // SAFETY: the checks above hold the definition to more than the internals' type says, which
  // reads every part of it again when the style module runs.
  const made = mark(compile(contractOf("Recipe.make", part), definition as never));

  // SAFETY: a recipe is opaque. It is the tables a view reads, as a compiled one is.
  return recipeOf(made, part) as never;
};

/**
 * Whether a value is a recipe made while styles are built. A compiled recipe is its tables and
 * is none: a view has no use for the answer.
 *
 * @since 0.1.0
 * @category guards
 */
export const isRecipe = (u: unknown): u is Any =>
  // A recipe is a list: its base's classes and its tables.
  Predicate.isObjectOrArray(u) && recipeIn(u) !== undefined;

/**
 * A variant that is on or off, with the look it has while on. With no look it draws nothing of
 * its own and is there for a compound to name.
 *
 * @since 0.1.0
 * @category constructors
 */
export function flag(): Flag<{}>;
export function flag<L>(look: L & Look.Alone<L>): Flag<Look.FieldsOf<L>>;
export function flag(look?: Look.Any): Flag<unknown> {
  return { [FlagTypeId]: { look: look ?? Looks.empty } };
}

/**
 * A variant a caller may leave out, and then none of its cases is drawn.
 *
 * @since 0.1.0
 * @category constructors
 */
export const optional = <const C extends Written>(cases: C & Looks_<C>): Optional<C> => ({
  [OptionalTypeId]: cases,
});

// Each case, held to a look where the variant is made: the recipe holds it to its part.
type Looks_<C> = {
  readonly [N in keyof C]: [Reserved<N>] extends [never]
    ? [C[N]] extends [Look.Like]
      ? IsUnion<C[N]> extends true
        ? Wrong<Several>
        : C[N]
      : Wrong<"a case is a look: Look.make({ … }), or Look.empty for a case that draws nothing">
    : Reserved<N>;
};

/**
 * A variant a caller may leave out, and then the case named is drawn. The default is on the
 * variant, as `Config.withDefault` and `Schema.withConstructorDefault` put theirs.
 *
 * ```ts
 * variant: Recipe.withDefault(fills, "outline")
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const withDefault = <const C extends Written, const N extends string>(
  cases: C & Looks_<C>,
  // `N` has no bound of the cases: a name that failed one would be inferred as every case, and
  // reported as "one of several".
  name: N &
    (IsUnion<N> extends true
      ? Wrong<"the default is one case: this one is one of several">
      : string extends N
        ? Wrong<"the default is one case, a literal: this one was widened to string">
        : N extends keyof C
          ? unknown
          : Wrong<`"${N}" is not a case of this variant`>),
): Default<C, N> => ({ [DefaultTypeId]: { cases, name } });

/**
 * A variant whose cases draw nothing of their own: names for a compound to select.
 *
 * ```ts
 * orientation: Recipe.literals(["horizontal", "vertical"])
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const literals = <const N extends string>(
  names: ReadonlyArray<N> &
    (string extends N ? Wrong<"the names of a variant's cases are literals"> : unknown),
): { readonly [K in N]: Look.Look<{}> } =>
  // SAFETY: Object.fromEntries forgets its keys. They are `names`.
  Object.fromEntries(names.map((name) => [name, Looks.empty])) as {
    readonly [K in N]: Look.Look<{}>;
  };

type Like<A, L> =
  A extends Optional<unknown>
    ? Optional<L>
    : A extends Default<unknown, infer N>
      ? Default<L, N>
      : L;

/**
 * A variant with the cases of another, and that one's default or optionality, drawn with its own
 * looks: one variant of several elements of a component, declared once.
 *
 * ```ts
 * const variant = Recipe.withDefault(Recipe.literals(["segment", "line"]), "segment")
 *
 * // In each element's recipe:
 * variant: Recipe.like(variant, { segment: well, line: rule })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const like = <A extends Exclude<Axis, Flag<unknown>>, const L extends Cases>(
  variant: A,
  looks: L & Table<NoInfer<A>, L>,
): Like<A, L> =>
  // SAFETY: `Like` is the variant with its cases replaced, which is what `likeOf` makes; the
  // internals read both again when the style module runs.
  likeOf(variant as never, looks as never) as never;

// --- What a recipe says of itself ---------------------------------------------------------------

type PropsOf<V, Dy> = Simplify<
  { readonly [K in Exclude<keyof V, Spare<V>>]: Name<V[K]> } & {
    readonly [K in Spare<V>]?: Name<V[K]> | undefined;
  } & { readonly [K in keyof Dy]: number }
>;

/**
 * The props of a recipe: a prop a variant, with the names of its cases, and a number a dynamic
 * property.
 *
 * @since 0.1.0
 * @category models
 */
export type Props<R> =
  R extends Recipe<unknown, infer D> ? PropsOf<D["variants"], D["dynamic"]> : never;

/**
 * What a caller may put over a recipe's element: an override made for its contract's key that
 * the contract allows, or nothing.
 *
 * @since 0.1.0
 * @category models
 */
export type Override<R> = R extends Recipe<infer P, infer _D> ? OverrideOf<P> : never;

/**
 * What a component takes for one element: the recipe's props, less those the component gives
 * itself, and the caller's override as `style`.
 *
 * ```ts
 * export type ButtonOptions = Recipe.Options<typeof button, "disabled">
 * ```
 *
 * @since 0.1.0
 * @category models
 */
export type Options<R, Own extends keyof Props<R> = never> = Simplify<
  Omit<Props<R>, Own> & { readonly style?: Override<R> }
>;

// --- What a recipe draws, in the types ----------------------------------------------------------

// A look's fields with a pseudo-element's own beside them, as `::after.content`.
type FlatKeys<F> =
  | Exclude<keyof F, Pseudo>
  | { readonly [E in keyof F & Pseudo]: `${E}.${keyof F[E] & string}` }[keyof F & Pseudo];

type Flat<F> = Long<{
  readonly [K in FlatKeys<F>]: K extends `${infer E extends Pseudo}.${infer Q}`
    ? E extends keyof F
      ? Q extends keyof F[E]
        ? F[E][Q]
        : never
      : never
    : K extends keyof F
      ? F[K]
      : never;
}>;

// A group is its longhands, each with the group's value: what the compiler resolves by.
type Long<F> = {
  readonly [
    K in keyof F as K extends `${infer E extends Pseudo}.${infer Q}`
      ? `${E}.${Sets<Q> & string}`
      : K extends Key
        ? Sets<K>
        : K
  ]: F[K];
};

// The case of each variant for some props.
type Chosen<V, Given> = {
  // A prop given as `undefined` is a prop left out, as the runtime's `??` reads it.
  readonly [K in keyof V]: K extends keyof Given
    ? [Exclude<Given[K], undefined>] extends [never]
      ? Left<V[K]>
      : Exclude<Given[K], undefined>
    : Left<V[K]>;
};

// What is drawn for a variant left out.
type Left<A> =
  A extends Default<unknown, infer N> ? N : A extends Flag<unknown> ? false : undefined;

type CaseFields<A, Value> =
  A extends Flag<infer F>
    ? Value extends true
      ? F
      : {}
    : Value extends keyof CasesOf<A>
      ? Look.FieldsOf<CasesOf<A>[Value]>
      : {};

type Holds<Wh, Ch> = false extends {
  readonly [K in keyof Wh]: K extends keyof Ch ? ([Ch[K]] extends [Wh[K]] ? true : false) : false;
}[keyof Wh]
  ? false
  : true;

type RuleFields<R, Ch> =
  Holds<WhenOf<R>, Ch> extends true
    ? R extends { readonly by: infer A extends keyof Ch; readonly looks: infer L }
      ? Ch[A] extends keyof L
        ? Look.FieldsOf<L[Ch[A]]>
        : {}
      : R extends { readonly look: infer L }
        ? Look.FieldsOf<L>
        : {}
    : {};

// Every rule of a recipe with the variants it names and what it sets for the props given.
type Applied<D extends Definition, Ch> = {
  readonly base: { readonly axes: never; readonly fields: Flat<D["base"]> };
} & {
  readonly [A in keyof D["variants"] & string as `variant ${A}`]: {
    readonly axes: A;
    readonly fields: Flat<CaseFields<D["variants"][A], Ch[A & keyof Ch]>>;
  };
} & {
  readonly [N in keyof D["compound"] & string as `compound ${N}`]: {
    readonly axes: RuleAxes<D["compound"][N]>;
    readonly fields: Flat<RuleFields<D["compound"][N], Ch>>;
  };
};

type Entry = { readonly axes: unknown; readonly fields: object };

// Whether another rule that sets the key names more variants.
type Beaten<Rs extends Readonly<Record<string, Entry>>, N extends keyof Rs, K> = true extends {
  readonly [M in Exclude<keyof Rs, N>]: K extends keyof Rs[M]["fields"]
    ? More<Rs[M]["axes"], Rs[N]["axes"]>
    : false;
}[Exclude<keyof Rs, N>]
  ? true
  : false;

type Winner<Rs extends Readonly<Record<string, Entry>>, K> = {
  readonly [N in keyof Rs]: K extends keyof Rs[N]["fields"]
    ? Beaten<Rs, N, K> extends true
      ? never
      : Rs[N]["fields"][K]
    : never;
}[keyof Rs];

type Resolved<Rs extends Readonly<Record<string, Entry>>> = {
  readonly [K in { readonly [N in keyof Rs]: keyof Rs[N]["fields"] }[keyof Rs]]: Winner<Rs, K>;
};

/**
 * The fields a recipe draws for some props, by the rule the compiler applies: each key from the
 * rule that names the most variants. A pseudo-element's fields are beside the element's, as
 * `::after.content`. A field is what was written: a value, a token, or its branches.
 *
 * ```ts
 * type Held = Recipe.Drawn<typeof button, { variant: "solid"; active: true }>["backgroundColor"]
 * ```
 *
 * @since 0.1.0
 * @category models
 */
export type Drawn<R, Given extends Props<R>> =
  R extends Recipe<unknown, infer D>
    ? [Open<D["variants"], Given>] extends [never]
      ? Resolved<Applied<D, Chosen<D["variants"], Given>>>
      : Wrong<`"${Open<D["variants"], Given>}" is one of several cases: Recipe.Drawn reads one case a prop`>
    : never;

// The props given as one of several cases: a union, or a case that may be `undefined`, which is
// the variant's default. Of such props a recipe draws one of several rows.
type Open<V, Given> = {
  readonly [K in keyof Given & keyof V]-?: IsUnion<Given[K]> extends true ? K : never;
}[keyof Given & keyof V] &
  string;

/**
 * The contract of a recipe's element: what `Part.override` and `Part.narrow` take, for a caller
 * that has the recipe and not the contract it was made with.
 *
 * @since 0.1.0
 * @category getters
 */
export const part = <P, D extends Definition>(self: Recipe<P, D>): P => {
  // What is no object is no key of the map: it is met as a recipe not made here.
  const held = recipeIn(self)?.part;

  if (held === undefined) {
    throw new InvalidValue({
      where: "Recipe.part",
      value: shown(self),
      takes:
        "It takes a recipe made while styles are built. A compiled recipe does not hold its contract: export the contract from the style module that makes it.",
    });
  }

  // SAFETY: `make` held the contract under the recipe it returned, whose type says it is `P`.
  return held as P;
};
