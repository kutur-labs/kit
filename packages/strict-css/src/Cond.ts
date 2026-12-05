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
import type { Key, PropName, ValueOf } from "./internal/table.ts";
import type { Wrong } from "./internal/wrong.ts";
import type { Facts as Facts_ } from "./Part.ts";

import * as Function from "effect/Function";
import * as Predicate from "effect/Predicate";

import { supports as supported } from "./internal/cond.ts";
import { InvalidValue, shown } from "./internal/errors.ts";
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
  | ":focus-visible"
  | ":focus-within"
  | ":disabled"
  | ":checked"
  | ":placeholder-shown"
  | ":first-child"
  | ":last-child"
  | ":empty"
  | ":dir(rtl)";

type PageAtom =
  | "@reduced-motion"
  | "@forced-colors"
  | "@pointer-coarse"
  | "@hover"
  | "@dark"
  | "@starting-style"
  | `@min-width:${number}${"rem" | "px"}`
  | `@min-resolution:${number}dppx`
  | `@supports:${Key}:${string}`;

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
 * What is wrong with a condition typed by hand, or `unknown`: each of its literals is one this
 * module makes.
 *
 * @since 0.1.0
 * @category models
 */
export type Known<C> = [Exclude<Literals<C>, Atom>] extends [never]
  ? unknown
  : Wrong<`"${Exclude<Literals<C>, Atom> & string}" is no condition of Cond`>;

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
export type Excludes<A, B> = [Negate<A> & B] extends [never]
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
    : true extends Apart<A, B> | Apart<B, A>
      ? true
      : false
  : true;

// --- Widths, ordered ----------------------------------------------------------------------------

type Digit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";

type AllDigits<S extends string> = S extends `${Digit}${infer R}`
  ? R extends ""
    ? true
    : AllDigits<R>
  : false;

// A plain decimal, written one way: no sign, no exponent, no leading zero, no trailing zero.
type Plain<N extends string> = N extends `${infer I}.${infer F}`
  ? AllDigits<I> extends true
    ? AllDigits<F> extends true
      ? I extends `0${Digit}${string}`
        ? false
        : F extends `${string}0`
          ? false
          : true
      : false
    : false
  : AllDigits<N> extends true
    ? N extends `0${Digit}${string}`
      ? false
      : true
    : false;

type After<
  A extends string,
  B extends string,
> = "0123456789" extends `${string}${B}${string}${A}${string}` ? true : false;

// 1 where A is longer, -1 where B is, 0 where neither.
type Longer<A extends string, B extends string> = A extends `${string}${infer AR}`
  ? B extends `${string}${infer BR}`
    ? Longer<AR, BR>
    : 1
  : B extends ""
    ? 0
    : -1;

// Digit by digit; a text that ends first is the smaller.
type Lex<A extends string, B extends string> = A extends `${infer X}${infer AR}`
  ? B extends `${infer Y}${infer BR}`
    ? X extends Y
      ? Lex<AR, BR>
      : After<X, Y> extends true
        ? 1
        : -1
    : 1
  : B extends ""
    ? 0
    : -1;

type Split<N extends string> = N extends `${infer I}.${infer F}`
  ? readonly [I, F]
  : readonly [N, ""];

type CompareNumber<A extends string, B extends string> =
  Split<A> extends readonly [infer AI extends string, infer AF extends string]
    ? Split<B> extends readonly [infer BI extends string, infer BF extends string]
      ? Longer<AI, BI> extends 0
        ? Lex<AI, BI> extends 0
          ? Lex<AF, BF>
          : Lex<AI, BI>
        : Longer<AI, BI>
      : never
    : never;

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
  : A extends `@min-width:${infer WA}`
    ? B extends `@min-width:${infer WB}`
      ? Is<CompareWidth<WA, WB>, 1>
      : false
    : A extends `!@min-width:${infer WA}`
      ? B extends `!@min-width:${infer WB}`
        ? Is<CompareWidth<WA, WB>, -1>
        : false
      : A extends `~min-inline-size(${infer N}):${infer WA}`
        ? B extends `~min-inline-size(${N}):${infer WB}`
          ? Is<CompareWidth<WA, WB>, 1>
          : false
        : false;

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

// At least `WA` wide and narrower than `WB`, where `WA` is not below `WB`.
type Apart<A, B> = A extends `@min-width:${infer WA}`
  ? B extends `!@min-width:${infer WB}`
    ? Is<CompareWidth<WA, WB>, 1> extends true
      ? true
      : never
    : never
  : never;

type Measure<W extends string> =
  Sized<W> extends readonly [infer N extends string, string]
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
    : unknown;

type Shown<L> = [Extract<L, Negate<L>>] extends [never]
  ? true extends Apart<L, L>
    ? "it is at least one width and under a narrower one"
    : "it has two values of one state"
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
  density: D,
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
export function supports<const K extends Key, const V extends Extract<ValueOf<K>, string>>(
  property: K,
  value: V,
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

  supported().set(made, declaration);

  return made;
}

type Named<N> = string extends N
  ? Wrong<"a name is a literal">
  : N extends `${string}&${string}`
    ? Wrong<'a name has no "&"'>
    : unknown;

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

/**
 * Both at once. A conjunction that never holds is a type error: a literal with its negation, or
 * two values of one state.
 *
 * ```ts
 * Cond.and(Cond.hover, Cond.hoverable)        // ":hover&@hover"
 * pipe(Cond.active, Cond.and(calm))
 * ```
 *
 * @since 0.1.0
 * @category combinators
 */
export const and: {
  <const B extends Any>(
    that: B,
  ): <const A extends Any>(self: A & Known<A | B> & Consistent<Literals<A | B>>) => `${A}&${B}`;
  <const A extends Any, const B extends Any>(
    self: A & Known<A>,
    that: B & Known<B> & Consistent<Literals<A | B>>,
  ): `${A}&${B}`;
} = Function.dual(2, (self: string, that: string) => `${self}&${that}`);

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
 * Names an element. The build refuses a second mark of one name (`Refusal.NameTaken`).
 *
 * @since 0.1.0
 * @category marks
 */
export const mark: {
  <const N extends string>(name: N & Named<N>): Mark<N>;
  <const N extends string, S extends string, W extends PropName>(
    name: N & Named<N>,
    facts: Facts_<S, W, unknown, unknown>,
  ): Mark<N, S>;
} = markFrom;

// A state read of the marked element is one of its part.
type Has<L, S extends string> = [Exclude<Facts<L>, S>] extends [never]
  ? unknown
  : Wrong<`the marked element has no state "${Exclude<Facts<L>, S>}": give its facts to Cond.mark`>;

type One<L> = L extends `${string}&${string}` ? Wrong<"a mark is read in one literal"> : unknown;

type Around<R extends string> = {
  <N extends string, S extends string>(mark: Mark<N, S>): `~${R}(${N})`;
  <N extends string, S extends string, const L extends Any>(
    mark: Mark<N, S>,
    when: L & Known<L> & One<L> & Has<L, S>,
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
