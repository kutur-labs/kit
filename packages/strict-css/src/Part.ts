/**
 * Parts: what a headless part does to its element, and what a caller may set on it.
 *
 * ```ts
 * const placed = Part.facts({ states: { "anchor-hidden": true, side: ["top", "bottom"] } })
 *
 * placed.states["anchor-hidden"]    // "[data-anchor-hidden]": a condition
 * placed.states.side.top            // "[data-side=top]"
 *
 * export const button = Part.make("app/Button", Part.noFacts, { deny: ["boxShadow"], tokens: [palette, tone] })
 *
 * export const corner = Part.override(button, Look.make({ position: "absolute" }))
 * ```
 *
 * A contract's key names the element of a component it is made for. An override is made for a
 * key, and only a recipe made with a contract of that key takes it: an override made for one
 * component is a type error on another's, and the build reads it over every row of every recipe
 * of its key.
 *
 * A style module imports this module.
 *
 * @since 0.1.0
 */

import type { In, Kind, Value } from "./Css.ts";
import type { ThemedUnlisted } from "./internal/identity.ts";
import type {
  FixedPseudo,
  GroupName,
  Key as LookKey,
  PropName,
  PseudoName,
  Sets,
} from "./internal/table.ts";
import type { Name, StateName, StateValue, Wrong, WrongKeys } from "./internal/wrong.ts";
import type * as Look from "./Look.ts";
import type { Group, IsConstant } from "./Token.ts";

import * as Predicate from "effect/Predicate";

import { shadowIn, shadowSentence } from "./internal/cond.ts";
import { givenIn } from "./internal/dynamic.ts";
import { InvalidValue, shown } from "./internal/errors.ts";
import { heldBy, isOverride as madeHere, overrideOf } from "./internal/look.ts";
import { running } from "./internal/makers.ts";
import {
  contractFrom,
  contractOf,
  isContract,
  factsIn,
  FactsTypeId,
  leaves,
  partOf,
  type PartFacts,
  type Stated,
} from "./internal/part.ts";
import { listedAlike, putKeyDefinition } from "./internal/statement.ts";
import { kebab, longhand } from "./internal/table.ts";
import { compose, keywordsOf, read, Ref } from "./internal/value.ts";

declare const TypeId: unique symbol;

declare const OverrideTypeId: unique symbol;

/**
 * A contract. `K` is its key, the element of a component it is made for; `S` the facts of the
 * part, `W` the longhands written in its inline style, `R` what a caller's override may set.
 * Opaque: a compiled contract is a string.
 *
 * @since 0.1.0
 * @category models
 */
export interface Part<
  in out K extends string,
  in out S extends string,
  in out W extends PropName,
  in out R extends Rule,
> {
  readonly [TypeId]: { readonly key: K; readonly facts: S; readonly writes: W; readonly rule: R };
}

/**
 * The key of a contract: the element of a component it was made for.
 *
 * @since 0.1.0
 * @category models
 */
export type Key<P> = P extends Part<infer K, infer _S, infer _W, infer _R> ? K : never;

/**
 * The key `Part.make` takes: the key itself where it is written as one string literal, and a
 * sentence for one widened to `string`, a union, a template with a hole (`` `app/${string}` ``),
 * or one left empty: the key is what holds an override to its component, so it is known where it
 * is written. An override is made for its contract's key, and a key that named several components
 * would take an override made for any of them (round contracts1: `` `app/${string}` `` took one
 * made for `"app/A"`). A key typed `any` is refused too (as `never`: a value typed `any` passes to
 * any sentence), as `JSON.parse` gives one (round contracts2).
 *
 * A helper that makes a contract for its caller's key takes the key as `Part.Keyed<K>` and hands
 * it on: the caller's literal is asked where the caller writes it.
 *
 * ```ts
 * const card = <const K extends string>(key: Part.Keyed<K>) =>
 *   Part.make(key, Part.noFacts, { allow: ["color"] })
 *
 * export const cardPart = card("app/Card")
 * ```
 *
 * @since 0.1.0
 * @category models
 */
export type Keyed<K extends string> = KeyedLiteral<K> &
  (0 extends 1 & NoInfer<K> ? never : unknown);

type KeyedLiteral<K extends string> = string extends K
  ? Wrong<"a contract's key is a string literal, written in place: it names the component's element, and an override made for it is held to it by the key">
  : [One<K>] extends [true]
    ? {} extends Record<K, 1>
      ? Wrong<"a contract's key is one string literal: this one has a hole of string or number, so it names many components, and an override made for any of them would pass to its recipes">
      : K extends ""
        ? Wrong<"a contract's key is not empty: it names the component's element, as \"app/Button\"">
        : K
    : Wrong<"a contract's key is one string literal: this one is a union, which names several components, and an override made for any of them would pass to its recipes">;

// `true` for one member, `boolean` for a union: each member asked whether the whole is it.
type One<K, All = K> = K extends unknown ? ([All] extends [K] ? true : false) : never;

// What a part's facts hold where it takes focus: no state, and no attribute of its element.
type Focus = "~focusable";

/**
 * `true` for a contract whose part takes focus though its element is no control: its facts say
 * `focusable: true`, where the part gives the element a `tabindex`. `Style.on` asks such an
 * element, as it asks a `<button>`, to show its focus.
 *
 * @since 0.1.0
 * @category models
 */
export type Focusable<P> =
  P extends Part<infer _K, infer S, infer _W, infer _R> ? (Focus extends S ? true : false) : false;

/**
 * The facts of a contract's part and the longhands the part writes inline on it: `never`
 * for the contract of an element no part owns.
 *
 * @since 0.1.0
 * @category models
 */
export type Owned<P> = P extends Part<infer _K, infer S, infer W, infer _R> ? S | W : never;

/**
 * What a contract lets a caller set, as it was written: every property but `D`, and the keys `A`
 * besides (token groups, pseudo-elements, and with `allow` the longhands listed). A contract made
 * with `allow` denies every property. The names are worked out where an override is checked, so
 * an error and a declaration file hold the short list.
 *
 * `L` is the token groups the contract lists, as a union of the groups: a theme key and a token
 * are known by their label (`--palette`), and a group's identity (`Token.Group.Identity`) tells
 * the group listed from another of its label.
 *
 * `N` is the keys a wrapper's own override set where `Part.narrow` made the contract: an override
 * made for it is the one `Override.compose` joins with an override of those keys.
 *
 * @since 0.1.0
 * @category models
 */
export interface Grant<
  out D extends PropName,
  out A extends string,
  out L = unknown,
  out N extends string = never,
> {
  readonly deny: D;
  readonly allow: A;
  readonly groups: L;
  readonly narrowed: N;
}

/**
 * The grant of a contract made with `allow`: the keys `A` and no other. An interface of its own,
 * so an error names the keys allowed and not every property denied.
 *
 * @since 0.1.0
 * @category models
 */
export interface Only<out A extends string, out L = unknown> extends Grant<PropName, A, L> {}

/** Any grant. */
export type Rule = Grant<PropName, string, unknown, string>;

/**
 * The keys a grant allows.
 *
 * @since 0.1.0
 * @category models
 */
export type Allowed<R extends Rule> = Exclude<PropName, R["deny"]> | R["allow"];

/**
 * Any contract.
 *
 * @since 0.1.0
 * @category models
 */
export interface Any {
  // A contract is invariant in its four parameters, so no `Part<…>` takes every contract: this
  // is the widest each member can be. What reads a contract's facts refuses it (`Known`).
  readonly [TypeId]: {
    readonly key: string;
    readonly facts: string;
    readonly writes: PropName;
    readonly rule: Rule;
  };
}

/**
 * `unknown` for a contract whose facts are known, and a sentence for one widened to `Part.Any`:
 * every fact would be one of its part.
 *
 * @since 0.1.0
 * @category models
 */
export type Known<S> = string extends S
  ? Wrong<"this contract was widened to Part.Any: its facts are not known, so nothing can be held to it">
  : unknown;

/**
 * Whether a value is a contract made while styles are built. A contract does not reach a
 * compiled module, so a view has no use for the answer.
 *
 * @since 0.1.0
 * @category guards
 */
export const isPart = (u: unknown): u is Any => Predicate.isObject(u) && isContract(u);

/**
 * Whether a value is an override this build made with `Part.override`.
 *
 * @since 0.1.0
 * @category guards
 */
export const isOverride = (u: unknown): u is Override<string, string, string> =>
  Predicate.isString(u) && madeHere(u);

type States = Readonly<Record<string, true | ReadonlyArray<string>>>;

// A list written where it is given: its members are then what the list holds. A list typed as
// an array may hold fewer than its type names, and a contract made of it would say more than it
// does.
type Listed_<L, What extends string> = number extends (
  L extends ReadonlyArray<unknown> ? L["length"] : 0
)
  ? Wrong<`${What} is a list written in place, or one declared "as const": this one is an array, which may hold fewer than its type names`>
  : unknown;

// A part writes no scheme inline: the build reads every pair in the schemes the app draws and
// the surfaces hold, and a `color-scheme` a part writes would draw its element's text in one no
// check read (#ededed of the dark scheme on a light page's white, 1.17:1). `all` resets it too:
// an inline `all: initial` under a dark root computes `normal`, the light scheme, in Chromium,
// Firefox and WebKit (scratchpad/verify-s2-schemes all-initial).
type Unschemed_<Name> = string extends Name
  ? unknown
  : [Extract<Name, "colorScheme" | "color-scheme" | "all">] extends [never]
    ? unknown
    : Wrong<"a part writes no scheme inline, which no check reads, and all resets it: a surface or a look holds one">;

type CheckedStates<St> = [keyof St] extends [never]
  ? unknown
  : {} extends Record<keyof St, 1>
    ? Wrong<"a part's states are literals: these were widened to string">
    : {
        readonly [N in keyof St]-?: {} extends Pick<St, N>
          ? Wrong<`the state "${N & string}" is optional: a part has a state or does not`>
          : StateName<N & string> extends Wrong<infer Said>
            ? Wrong<Said>
            : St[N] extends true
              ? St[N]
              : St[N] extends ReadonlyArray<infer Member>
                ? [Member] extends [never]
                  ? St[N]
                  : {} extends Record<Member & string, 1>
                    ? Wrong<`the values of the state "${N & string}" are literals: these were widened to string`>
                    : Listed_<St[N], `the values of the state "${N & string}"`> extends Wrong<
                          infer Said
                        >
                      ? Wrong<Said>
                      : Valued<St[N]>
                : Wrong<`the state "${N & string}" is true, or a list of its values`>;
      };

// Each value of a state, held to what an attribute's value is spelt with.
type Valued<L> = { readonly [I in keyof L]: L[I] & StateValue<L[I] & string> };

/**
 * A custom property a part writes in some states only: its kind, and the value read where the
 * part writes none, as `var(--anchor-width, 0px)` has one. What it is otherwise is one text of
 * the kind: a length for a length, a keyword of a position for a position.
 *
 * @since 0.1.0
 * @category models
 */
export type Sometimes = {
  readonly [K in Kind]: readonly [kind: K, otherwise: Exclude<In[K], Value<Kind, string>>];
}[Kind];

type KindIn<V> = V extends readonly [infer K extends Kind, unknown] ? K : V & Kind;

type StatesIn<St> = {
  readonly [N in keyof St & string]: St[N] extends ReadonlyArray<infer Member extends string>
    ? `${N}=${Member}`
    : N;
}[keyof St & string];

type StateConds<St> = {
  readonly [N in keyof St & string]: St[N] extends ReadonlyArray<infer Member extends string>
    ? { readonly [M in Member]: `[data-${N}=${M}]` }
    : `[data-${N}]`;
};

/**
 * What a headless part does to its element.
 *
 * - `states`: a condition for each state, to key a branch with. A state with values is a record
 *   of them: `facts.states.side.top`.
 * - `vars`: a value for each custom property the part writes.
 *
 * What `Part.facts` is given beside them says what the part writes in its element's inline
 * style, and a drawn element is built with no other declaration:
 *
 * - `writes`: the longhands it writes in every state. No look sets one, and an inline style may
 *   spell one as a part does: `left` for `insetInlineStart`, `inset`, `-webkit-user-select`.
 * - `sometimes`: what it writes in some states only, or what has no longhand, as the style
 *   attribute spells it: `transform`, `transition-duration`. A look may set what one sets, and
 *   the part's value replaces it while it is written.
 *
 * Neither holds `colorScheme`, nor `all`, which resets it: the build reads every pair in a
 * scheme it sees, and a scheme written inline is one it does not.
 *
 * @since 0.1.0
 * @category models
 */
export interface Facts<in out S extends string, in out W extends PropName, out V = {}, out C = {}> {
  readonly [FactsTypeId]: { readonly facts: (_: S) => S; readonly writes: (_: W) => W };
  readonly vars: V;
  readonly states: C;
}

/**
 * @since 0.1.0
 * @category guards
 */
export const isFacts = (u: unknown): u is Facts<string, PropName, unknown, unknown> =>
  Predicate.hasProperty(u, FactsTypeId);

/**
 * Whether facts say their part takes focus (`focusable: true`): what a test holds against the
 * `tabindex` the part writes.
 *
 * @since 0.1.0
 * @category getters
 */
export const takesFocus = (facts: AnyFacts): boolean =>
  factsIn("Part.takesFocus", facts).focusable === true;

/**
 * Facts of any part, whatever its states and writes.
 *
 * @since 0.1.0
 * @category models
 */
export interface AnyFacts {
  readonly [FactsTypeId]: object;
}

/**
 * Declares the facts of a part.
 *
 * @since 0.1.0
 * @category constructors
 */
export const facts = <
  const St extends States = {},
  const Ws extends ReadonlyArray<PropName> = readonly [],
  const Sm extends ReadonlyArray<string> = readonly [],
  const Vr extends Readonly<Record<string, Kind | Sometimes>> = {},
  const Fo extends true = never,
>(of: {
  readonly states?: (St & CheckedStates<St>) | undefined;
  readonly focusable?: Fo | undefined;
  readonly writes?: (Ws & Listed_<Ws, "writes"> & Unschemed_<Ws[number]>) | undefined;
  readonly sometimes?: (Sm & Unschemed_<Sm[number]>) | undefined;
  readonly vars?:
    | (Vr &
        ([keyof Vr] extends [never]
          ? unknown
          : {} extends Record<keyof Vr, 1>
            ? Wrong<"a part's variables are literals: these were widened to string">
            : { readonly [N in keyof Vr]: Vr[N] & Name<N & string, "a part's variable"> }))
    | undefined;
}): Facts<
  StatesIn<St> | `--${keyof Vr & string}` | ([Fo] extends [never] ? never : Focus),
  Ws[number],
  { readonly [N in keyof Vr & string]: Value<KindIn<Vr[N]>, `--${N}`> },
  StateConds<St>
> => {
  const names: Array<string> = [];

  const refuse = (value: string, takes: string): never => {
    throw new InvalidValue({ where: "Part.facts", value: shown(value), takes });
  };

  const states = Object.fromEntries(
    Object.entries<true | ReadonlyArray<string>>(of.states ?? {}).map(
      ([name, values]): StateCond => {
        if (name.length > 256 || !/^[a-z][\da-z]*(?:-[\da-z]+)*$/.test(name)) {
          refuse(name, "A state is named as its data-* attribute is, in at most 256 characters.");
        }

        if (values === true) {
          names.push(name);

          return [name, `[data-${name}]`];
        }

        return [
          name,
          Object.freeze(
            Object.fromEntries(
              values.map((value) => {
                if (!/^[\w-]{1,256}$/.test(value)) {
                  refuse(
                    value,
                    "A state's value is at most 256 letters, digits, hyphens and underscores.",
                  );
                }

                names.push(`${name}=${value}`);

                return [value, `[data-${name}=${value}]`];
              }),
            ),
          ),
        ];
      },
    ),
  );

  if (of.focusable !== undefined && of.focusable !== true) {
    refuse(String(of.focusable), "A part that takes focus says focusable: true.");
  }

  const unschemed =
    "A part writes no scheme inline: the build reads none it cannot see. Hold a scheme with a surface: Surface.make(ground, { scheme }), or Surface.page(ground, { scheme }).";

  for (const name of of.writes ?? []) {
    if (longhand(name) === undefined) {
      refuse(name, "A part writes longhands: the keys a look sets, groups left out.");
    }

    if (name === "colorScheme") refuse(name, unschemed);
  }

  for (const name of of.sometimes ?? []) {
    if (!/^-?[a-z]+(?:-[a-z]+)*$/.test(name)) {
      refuse(name, "It is named as an inline style spells it: transform, transition-duration.");
    }

    if (name === "color-scheme") refuse(name, unschemed);

    if (name === "all") refuse(name, `${unschemed} all resets color-scheme with every property.`);
  }

  const vars = Object.fromEntries(
    Object.entries<Kind | Sometimes>(of.vars ?? {}).map(([name, written]) => {
      if (!/^[a-z][\dA-Za-z]{0,255}$/.test(name)) {
        refuse(
          name,
          "A variable is named in camel case, in at most 256 characters: anchorWidth is --anchor-width.",
        );
      }

      const custom = `--${kebab(name)}`;

      names.push(custom);

      if (Predicate.isString(written)) {
        return [name, compose(written, [Ref.Fact({ name: custom })], { reads: [custom] })];
      }

      // What is read where the part writes no value: one text of the variable's kind.
      const [kind, otherwise] = written;

      const { tree } = read("Part.facts", { kinds: [kind], words: keywordsOf(kind) }, otherwise);

      // One text: what reads a token or another fact has no meaning where the part writes none.
      const text = tree.flatMap((piece) => (Predicate.isString(piece) ? [piece] : []));

      if (text.length !== tree.length) {
        refuse(String(otherwise), "What a variable is otherwise is one text of its kind.");
      }

      return [
        name,
        compose(kind, [Ref.Fact({ name: custom, otherwise: text.join("") })], { reads: [custom] }),
      ];
    }),
  );

  const held: PartFacts = {
    facts: names,
    writes: [...(of.writes ?? [])],
    states: Object.keys(of.states ?? {}),
    sometimes: [...(of.sometimes ?? [])],
    focusable: of.focusable === true,
  };

  // SAFETY: facts are opaque. Their type holds the states and the writes; `Part.make` takes the
  // data back by the key set here.
  return Object.freeze({
    [FactsTypeId]: held,
    vars: Object.freeze(vars),
    states: Object.freeze(states),
  }) as never;
};

/**
 * The facts of an element no headless part owns.
 *
 * @since 0.1.0
 * @category constructors
 */
export const noFacts: Facts<never, never> = facts({});

// An animation beats every declaration, so no contract can hold keyframes to what it allows.
type Never = "animationName";

// The keys that set no longhand a part writes: every other longhand, and the groups none of
// whose longhands is written. A longhand sets itself, so the longhands are one `Exclude`; asked
// of every key in turn, each contract cost a type for every key of the table, which was a third
// of what a library of components took to check.
type Free<W extends PropName> =
  | Exclude<PropName, W | Never>
  | {
      // `Extract`, and no intersection: an intersection of two unions is made member by member.
      [G in GroupName]: [Extract<Sets<G>, W | Never>] extends [never] ? G : never;
    }[GroupName];

type Themes<G> = G extends Group.Any ? `--${Group.Name<G>}` : never;

// `Sets`, as an alias of this module. A union an alias makes is printed by the alias's name in a
// declaration file, and `Sets` is exported from a file a package's exports do not reach: a
// library that exports a contract of two allowed keys could not emit its declarations (TS2883).
// An alias no module exports is printed as the union it is.
type Longhands<K> = K extends LookKey ? Sets<K> : never;

// A group whose name is not known would let a caller theme every group.
type Named<G> =
  string extends Group.Name<G>
    ? Wrong<"this group was widened to Token.Group.Any: its name is not known">
    : IsConstant<G> extends true
      ? Wrong<"a group made by Token.consts takes no theme, so no contract lists it: every recipe reads it as it is">
      : G;

/**
 * Makes a contract from a part's facts: what a caller's override may set on the element.
 *
 * - `key`: the element of a component the contract is made for, as a string literal. An override
 *   made for it passes only to a recipe made with a contract of the same key, and the build reads
 *   it over every row of each. A library starts its keys with its package's name.
 * - `deny`: every property but these. Or `allow`: these keys and no other. Neither is every
 *   key: `Part.make(facts)` is `Part.make(facts, {})`.
 * - `tokens`: the token groups a caller may theme, as the groups themselves.
 * - `pseudos`: the pseudo-elements a caller may draw.
 *
 * ```ts
 * export const button = Part.make("app/Button", Part.noFacts, { deny: ["boxShadow"], tokens: [palette, tone] })
 * export const arrow = Part.make("app/Popover.arrow", Facts.arrow, { allow: ["color"] })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const make: <
  const K extends string,
  S extends string,
  W extends PropName,
  const D extends ReadonlyArray<string> = never,
  const A extends ReadonlyArray<string> = never,
  const G extends ReadonlyArray<Group.Any> = readonly [],
  const E extends ReadonlyArray<string> = readonly [],
>(
  key: Keyed<K>,
  facts: Facts<S, W, unknown, unknown>,
  options?: Options<W, D, A, G, E>,
) => Contracted<K, S, W, D, A, G, E> =
  // SAFETY: the signature holds each list to more than `Listed` says; `contractFrom` reads every
  // member again when the style module runs.
  ((key: string, facts: Stated, options: Listed = {}): Any => {
    const made = contracted("Part.make", keyIn(key), facts, options);

    // Where the key is written: one key at two places of a package is refused at build
    // (`DuplicateKey`), as two features that each name their card "app/Card" would be one
    // component.
    putKeyDefinition({
      id: key,
      label: undefined,
      stack: new Error("at").stack,
      module: running(),
    });

    return made;
  }) as never;

/**
 * Makes another contract of the key of `contract`, with facts and a grant of its own: one element
 * a part draws in more than one way, as a popup's arrow is drawn with the facts of a block side
 * or of an inline side, and a caller styles with one override. The key is written once, at
 * `Part.make`: a key written at two places of a package is refused at build.
 *
 * ```ts
 * const arrowBlock = Part.make("app/Popover.arrow", Facts.arrow.block, { deny: ["display"] })
 * const arrowInline = Part.also(arrowBlock, Facts.arrow.inline, { deny: ["display"] })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const also: <
  P extends Any,
  S extends string,
  W extends PropName,
  const D extends ReadonlyArray<string> = never,
  const A extends ReadonlyArray<string> = never,
  const G extends ReadonlyArray<Group.Any> = readonly [],
  const E extends ReadonlyArray<string> = readonly [],
>(
  contract: P & Known<FactsOf<P>>,
  facts: Facts<S, W, unknown, unknown>,
  options?: Options<W, D, A, G, E>,
) => Contracted<Key<P>, S, W, D, A, G, E> =
  // SAFETY: as `make`.
  ((contract: Any, facts: Stated, options: Listed = {}): Any =>
    contracted("Part.also", contractOf("Part.also", contract).key, facts, options)) as never;

// What `Part.make` and `Part.also` are given beside the key and the facts.
interface Options<
  W extends PropName,
  D extends ReadonlyArray<string>,
  A extends ReadonlyArray<string>,
  G extends ReadonlyArray<Group.Any>,
  E extends ReadonlyArray<string>,
> {
  readonly deny?: Names<D, PropName, "deny", "is no longhand: a contract denies longhands">;
  readonly allow?: Names<
    A,
    Free<W>,
    "allow",
    "is no key a caller of this part may set: it is no key of a look, or the part writes it inline"
  > &
    ([D] extends [never] ? unknown : Wrong<"a contract has deny or allow, not both">);
  readonly tokens?: { readonly [I in keyof G]: Named<G[I]> } & Listed_<G, "tokens">;
  readonly pseudos?: Names<
    E,
    FixedPseudo,
    "pseudos",
    "is no pseudo-element a contract leaves a caller: one with no argument a look draws"
  >;
}

// The contract `Part.make` and `Part.also` make of their lists.
type Contracted<
  K extends string,
  S extends string,
  W extends PropName,
  D extends ReadonlyArray<string>,
  A extends ReadonlyArray<string>,
  G extends ReadonlyArray<Group.Any>,
  E extends ReadonlyArray<string>,
> = Part<
  K,
  S,
  W,
  [A] extends [never]
    ? Grant<
        W | Extract<D[number], PropName> | Never,
        Themes<G[number]> | (E[number] & PseudoName),
        G[number]
      >
    : Only<Longhands<A[number]> | Themes<G[number]> | (E[number] & PseudoName), G[number]>
>;

const contracted = (where: string, key: string, facts: Stated, options: Listed): Any =>
  partOf(
    contractFrom(key, factsIn(where, facts), {
      ...options,
      tokens: (options.tokens ?? []).map((group) => {
        // What a cast gives in place of a group has no name.
        if (!Predicate.hasProperty(group, groupId) || !Predicate.isString(group[groupId])) {
          throw new InvalidValue({
            where,
            value: shown(group),
            takes: "tokens takes the groups themselves, as Token.vars made them.",
          });
        }

        if (Predicate.hasProperty(group, "~strict-css/Token/Fixed")) {
          throw new InvalidValue({
            where,
            value: `the group ${group[groupId]}`,
            takes:
              "tokens takes the groups a theme sets. A group made by Token.consts takes none, and every recipe reads it as it is.",
          });
        }

        return group[groupId];
      }),
    }),
  );

// Each member of a list written in place, held to what the list takes: a member that is none
// is a sentence that names it, in place of an overload that matched nothing.
type Names<L extends ReadonlyArray<string>, Takes, What extends string, Why extends string> =
  Listed_<L, What> extends Wrong<infer S>
    ? Wrong<S>
    : { readonly [I in keyof L]: L[I] extends Takes ? L[I] : Wrong<`"${L[I] & string}" ${Why}`> };

const groupId = "~strict-css/Token";

// A key as `Part.make` takes it: what a cast gives in its place is refused here.
const keyIn = (key: string): string => {
  if (!Predicate.isString(key) || key.length === 0 || key.length > 256) {
    throw new InvalidValue({
      where: "Part.make",
      value: shown(key),
      takes:
        "Its first argument is the contract's key, a string of 1 to 256 characters that names the component's element: Part.make(\"app/Button\", facts, options).",
    });
  }

  return key;
};

// A state's condition, or the condition of each of its values.
type StateCond = readonly [string, string | Readonly<Record<string, string>>];

// What `make` is given, as its body reads it.
interface Listed {
  readonly deny?: ReadonlyArray<string> | undefined;
  readonly allow?: ReadonlyArray<string> | undefined;
  readonly tokens?: ReadonlyArray<Group.Any | Wrong<string>> | undefined;
  readonly pseudos?: ReadonlyArray<string> | undefined;
}

/**
 * A caller's override: a look held to a contract where it is made. `K` is the contract's key, `A`
 * the keys it sets and `S` the facts it reads, so it fits every contract of that key that allows
 * as much. `N` is the keys a contract `Part.narrow` made leaves to the wrapper: an override made
 * for it fits that contract, and `Override.compose` joins it with the wrapper's own override of
 * those keys. Of a contract no wrapper narrowed, `N` is `never`, and the override fits no
 * contract that one narrowed.
 *
 * Opaque: a compiled override is its classes, in the layer above every recipe's.
 *
 * @since 0.1.0
 * @category models
 */
export interface Override<
  out K extends string,
  out A extends string,
  out S extends string,
  in N extends string = never,
> {
  readonly [OverrideTypeId]: {
    readonly key: K;
    readonly keys: A;
    readonly facts: S;
    readonly narrowed: (_: N) => void;
  };
}

type Held<F, S extends string, A extends string, L> =
  Look.Sole<F> extends Wrong<infer Said>
    ? Wrong<Said>
    : [Exclude<Look.Keys<F>, A>] extends [never]
      ? [ThemedUnlisted<F, L>] extends [never]
        ? HeldFacts<F, S>
        : WrongKeys<
            "this contract lists a token group of the label these keys theme, and the look themes another group of that label: theme the group the contract lists, or give the other one another label",
            ThemedUnlisted<F, L>
          >
      : WrongKeys<"this contract refuses these keys", Exclude<Look.Keys<F>, A>>;

// The facts an override reads, held to the part's.
type HeldFacts<F, S extends string> = [Extract<Look.Facts<F>, `~dynamic:${string}`>] extends [never]
  ? [Exclude<Look.Facts<F>, S>] extends [never]
    ? Look.Unshadowed<F, S>
    : [Exclude<Look.MarkFacts<F>, S>] extends [never]
      ? WrongKeys<"this part does not have these facts", Exclude<Look.Facts<F>, S>>
      : WrongKeys<
          "the mark this look draws promises these facts, which this part does not write: make the mark with this part's facts. Of the states that shadow a condition it may promise more, for another part it is drawn on",
          Exclude<Look.MarkFacts<F>, S>
        >
  : Wrong<"an override reads no dynamic property: its number is the recipe's to give">;

type FactsOf<P> = P extends Part<infer _K, infer S, infer _W, infer _R> ? S : string;

type AllowedOf<P> = P extends Part<infer _K, infer _S, infer _W, infer R> ? Allowed<R> : never;

type GroupsOf<P> = P extends Part<infer _K, infer _S, infer _W, infer R> ? R["groups"] : never;

type NarrowedOf<P> = P extends Part<infer _K, infer _S, infer _W, infer R> ? R["narrowed"] : never;

/**
 * What `Part.override(part)` gives: a function of the look the contract holds.
 *
 * @since 0.1.0
 * @category models
 */
export interface OverrideFor<P> {
  <L>(
    // A look first: of a value that is none, nothing is said of its keys.
    look: L &
      NoInfer<
        Look.Alone<L> extends Wrong<infer Said>
          ? Wrong<Said>
          : Held<Look.FieldsOf<L>, FactsOf<P>, AllowedOf<P>, GroupsOf<P>>
      >,
  ): Override<Key<P>, Look.Keys<Look.FieldsOf<L>>, Look.Facts<Look.FieldsOf<L>>, NarrowedOf<P>>;
}

/**
 * Makes a caller's override for a contract. A key the contract refuses, or a fact the part does
 * not have, is a type error where the override is written.
 *
 * ```ts
 * export const corner = Part.override(button, Look.make({ position: "absolute" }))
 * export const raised = pipe(Look.make({ zIndex: 1 }), Part.override(button))
 *
 * Button(h, { variant: "ghost", style: corner })
 * ```
 *
 * @since 0.1.0
 * @category constructors
 */
export const override: <
  P extends Any,
  const Ls extends readonly [] | readonly [look: Look.Like] = readonly [],
>(
  part: P & Known<FactsOf<P>>,
  ...look: Ls & {
    readonly [I in keyof Ls]: Held<Look.FieldsOf<Ls[I]>, FactsOf<P>, AllowedOf<P>, GroupsOf<P>>;
  }
) => Ls extends readonly [infer L]
  ? // `NoInfer`: where a call stands in a place that says what it takes (`style:` of a
    // component), the compiler would infer the look back from every key the contract allows,
    // a type for each key of the table at each such call: two thirds of the types a library's
    // tests made. The arguments say all there is to infer.
    Override<
      NoInfer<Key<P>>,
      NoInfer<Look.Keys<Look.FieldsOf<L>>>,
      NoInfer<Look.Facts<Look.FieldsOf<L>>>,
      NoInfer<NarrowedOf<P>>
    >
  : OverrideFor<P> =
  // One signature for both forms, as `Look.merge` has. The contract is first in both: with it
  // alone the result is a function of the look, as `Schema.decodeUnknown(schema)` is one of
  // its input.
  // SAFETY: the signature holds the two arguments to more than this says, and `made` reads
  // both again when the style module runs.
  ((
    part: Any,
    ...looks: ReadonlyArray<Look.Any>
  ): Override<string, string, string> | ((look: Look.Any) => Override<string, string, string>) => {
    const [look] = looks;

    // A look given as `undefined`, as JavaScript gives one, is no look: `made` refuses it.
    return looks.length === 0 ? (given: Look.Any) => made(part, given) : made(part, look);
  }) as never;

const made = (part: Any, look: Look.Any | undefined): Override<string, string, string> => {
  const contract = contractOf("Part.override", part);
  // SAFETY: `heldBy` refuses what is no look, `undefined` among it.
  const held = heldBy("Part.override", look as Look.Any);
  const slots = [...held.slots.values()];

  // A statement for the check of contrast is no class, and no key a contract holds: the build
  // reads it where it joins the override to the rows of its key's recipes.
  const refused = slots.flatMap((slot) =>
    slot.statement === undefined && !leaves(contract, slot) ? [slot.id] : [],
  );

  const lacking = held.reads.filter((fact) => !contract.facts.facts.includes(fact));

  if (refused.length > 0) {
    // A theme of a group of a label the contract lists, which is another group of it.
    const alike = refused
      .flatMap((id) => /^--([^.]+)\./.exec(id)?.[1] ?? [])
      .map((group) => listedAlike(contract.groups, group))
      .find((pair) => pair !== undefined);

    throw new InvalidValue({
      where: "Part.override",
      value: `a look that sets ${refused.join(", ")}`,
      takes:
        alike === undefined
          ? "This contract refuses these keys."
          : `This contract refuses these keys. It lists the ${alike[1]}, and the look themes the ${alike[0]}, another group of that label: theme the one the contract lists.`,
    });
  }

  const dynamics = givenIn(lacking);

  if (dynamics.length > 0) {
    throw new InvalidValue({
      where: "Part.override",
      value: `a look that reads the dynamic ${dynamics.join(", ")}`,
      takes: "An override reads no dynamic property: its number is the recipe's to give.",
    });
  }

  if (lacking.length > 0) {
    throw new InvalidValue({
      where: "Part.override",
      value: `a look that reads ${lacking.join(", ")}`,
      takes: "This part does not have these facts.",
    });
  }

  const shadow = shadowIn(contract.facts.states, slots);

  if (shadow !== undefined) {
    throw new InvalidValue({
      where: "Part.override",
      value: `a look that reads ${shadow.literals.join(", ")}`,
      takes: shadowSentence(shadow.state),
    });
  }

  // SAFETY: an override is opaque. It is its classes, in the layer above every recipe's, as a
  // compiled one is.
  return overrideOf(slots, contract.key, contract.narrowed) as never;
};

/**
 * What a caller may put over an element with this contract: an override, or nothing.
 *
 * @since 0.1.0
 * @category models
 */
export type OverrideOf<P> =
  P extends Part<infer K, infer S, infer _W, infer R extends Rule>
    ? Fitting<K, R, S> | undefined
    : never;

/**
 * An override a contract takes: one made for its key `K` that sets keys the grant allows and
 * reads facts among `S`. An interface, so an error names the grant as it was written and not
 * every key it allows.
 *
 * @since 0.1.0
 * @category models
 */
export interface Fitting<
  out K extends string,
  in out R extends Rule,
  out S extends string,
> extends Override<K, Allowed<R>, S, R["narrowed"]> {}

type Made<K extends string, A extends string> = [K] extends [never]
  ? Wrong<"this override sets no key, so it narrows nothing: the wrapped part is the contract">
  : [Exclude<K, A>] extends [never]
    ? unknown
    : WrongKeys<"this override was not made for this contract: it sets these keys", Exclude<K, A>>;

/**
 * The contract of a component that wraps another and restyles it: the wrapped part's, of its key,
 * less the keys the wrapper's own override sets. The wrapper takes `Part.OverrideOf<typeof narrowed>` as
 * its `style` and gives `Override.compose(own, style)` to the component it wraps.
 *
 * @since 0.1.0
 * @category constructors
 */
export const narrow = <
  N extends string,
  S extends string,
  W extends PropName,
  R extends Rule,
  K extends string,
  T extends string,
>(
  part: Part<N, S, W, R> & Known<S>,
  own: Override<NoInfer<N>, K, T, R["narrowed"]> & Made<K, Allowed<R>>,
): Part<
  N,
  S,
  W,
  Grant<R["deny"] | Extract<K, PropName>, Exclude<R["allow"], K>, R["groups"], R["narrowed"] | K>
> => {
  const contract = contractOf("Part.narrow", part);
  // A compiled override is its classes, and a class is `O`, its key's letters and an id that
  // starts with a digit.
  // SAFETY: an override is opaque. It is its classes, as `override` made it.
  const given: unknown = own;
  const classes = Predicate.isString(given) ? given.split(" ") : [];
  const keys = classes.flatMap((name) => /^O([A-Za-z]+)\d/.exec(name)?.[1] ?? []);

  if (!Predicate.isString(given) || keys.length !== classes.length) {
    throw new InvalidValue({
      where: "Part.narrow",
      value: shown(own),
      takes: "It takes an override made by Part.override.",
    });
  }

  return partOf({ ...contract, narrowed: [...new Set([...contract.narrowed, ...keys])] });
};
