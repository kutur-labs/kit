/**
 * Parts: what a headless part does to its element, and what a caller may set on it.
 *
 * A part's facts are its states (the `data-*` attributes it writes), the properties it writes in
 * the element's inline style, and the custom properties it writes there. A contract is made of
 * facts and a list: the keys a caller's override may set, or those it may not.
 *
 * ```ts
 * const root = Part.facts({ states: { disabled: true, "popup-open": true } })
 *
 * // Every property but boxShadow, which holds the focus ring.
 * export const button = Part.deny(root, ["boxShadow"], ["--tone"])
 *
 * type ButtonStyle = Part.Override<typeof button>
 * ```
 *
 * A style module imports this module. A view gives the contract to `Style.part`.
 *
 * @since 0.1.0
 */

import type { Kind, Value } from "./Css.ts";
import type { Key, PropName, PseudoName, Sets } from "./internal/table.ts";
import type { Items, Look } from "./Look.ts";

import * as Predicate from "effect/Predicate";

import { InvalidValue, shown } from "./internal/errors.ts";
import { allowing, denying, type PartFacts } from "./internal/names.ts";
import { putPart } from "./internal/registry.ts";
import { kebab, longhand } from "./internal/table.ts";
import { stateName, stateValue } from "./internal/token.ts";
import { compose, Ref } from "./internal/value.ts";

/** A longhand: what a part's facts say it writes, and what a contract denies. */
export type { PropName } from "./internal/table.ts";

declare const PartId: unique symbol;

/**
 * A contract. `S` is the facts of the part: its states, as `name` and `name=value`, and the
 * custom properties it writes, as `--name`. `W` is the longhands written in its inline style,
 * which no class can set. `A` is the keys a caller's override may set.
 *
 * Opaque. `Style.part` takes one.
 */
export interface Part<in out S extends string, in out W extends PropName, in out A extends string> {
  readonly [PartId]: { readonly facts: S; readonly writes: W; readonly allowed: A };
}

/** What a headless part does to its element. `Part.facts` makes them. */
export interface Facts<in out S extends string, in out W extends PropName, out V = {}> {
  readonly "~Facts": { readonly facts: (_: S) => S; readonly writes: (_: W) => W };
  /** The custom properties the part writes inline, to read in a look on this part. */
  readonly vars: V;
}

type StatesIn<St> = {
  readonly [N in keyof St & string]: St[N] extends ReadonlyArray<infer Member extends string>
    ? N | `${N}=${Member}`
    : N;
}[keyof St & string];

// An animation beats every declaration, inline ones included, so no contract can hold keyframes
// to the properties it allows: a caller never sets `animationName`.
type Never = "animationName";

type Extra = `--${string}` | PseudoName;

/** The keys no fact forbids: a property the part does not write, a group none of whose longhands it writes. */
type Free<W extends PropName> = {
  [K in Key]: [Sets<K> & (W | Never)] extends [never] ? K : never;
}[Key];

/** The type of a component's `style` option for a part: looks, holes and lists of them. */
export type Override<P> =
  P extends Part<infer S, infer _W extends PropName, infer A> ? Items<Look<A, S>> : never;

const factsKey = "~strict-css/facts";

interface Stated {
  readonly [factsKey]: PartFacts;
}

const isStated = <S extends string, W extends PropName>(
  value: Facts<S, W, unknown>,
): value is Facts<S, W, unknown> & Stated =>
  Predicate.isObject(value) && Predicate.hasProperty(value, factsKey);

const factsOf = <S extends string, W extends PropName>(
  where: string,
  of: Facts<S, W, unknown>,
): PartFacts => {
  if (isStated(of)) return of[factsKey];

  throw new InvalidValue({
    where,
    value: shown(of),
    takes: "A contract is made of facts: Part.facts({...}) or Part.plain.",
  });
};

// SAFETY: a part is opaque. At runtime it is the two expressions `Style` holds tokens to.
const contract = <S extends string, W extends PropName, A extends string>(
  text: string,
): Part<S, W, A> => putPart(text) as string & Part<S, W, A>;

/**
 * The facts of a part.
 *
 * - `states`: the `data-*` attributes the element has; `true` for one that is present or absent,
 *   or the list of values it takes.
 * - `writes`: the longhands written in the element's inline style. No class can set them, so no
 *   look on the part may, and no contract allows them.
 * - `vars`: the custom properties written inline on the element or on a part around it, with
 *   their kinds. `facts.vars.anchorWidth` is a value, read as `var(--anchor-width)`.
 *
 * @since 0.1.0
 */
export const facts = <
  const St extends Readonly<Record<string, true | ReadonlyArray<string>>> = {},
  const W extends PropName = never,
  const Vr extends Readonly<Record<string, Kind>> = {},
>(of: {
  readonly states?: St;
  readonly writes?: ReadonlyArray<W>;
  readonly vars?: Vr;
}): Facts<
  StatesIn<St> | `--${keyof Vr & string}`,
  W,
  { readonly [N in keyof Vr & string]: Value<Vr[N], `--${N}`> }
> => {
  const names: Array<string> = [];

  const refuse = (value: string, takes: string): never => {
    throw new InvalidValue({ where: "Part.facts", value: shown(value), takes });
  };

  for (const [name, values] of Object.entries<true | ReadonlyArray<string>>(of.states ?? {})) {
    if (!stateName.test(name)) refuse(name, "A state is named as its data-* attribute is.");
    names.push(name);

    for (const value of values === true ? [] : values) {
      if (!stateValue.test(value))
        refuse(value, "A state's value is letters, digits, hyphens and underscores.");
      names.push(`${name}=${value}`);
    }
  }

  for (const name of of.writes ?? []) {
    if (longhand(name) === undefined)
      refuse(name, "A part writes longhands: the keys a look sets, groups left out.");
  }

  const read = Object.fromEntries(
    Object.entries<Kind>(of.vars ?? {}).map(([name, kind]) => {
      if (!/^[a-z][\dA-Za-z]*$/.test(name))
        refuse(name, "A variable is named in camel case: anchorWidth is --anchor-width.");

      const custom = `--${kebab(name)}`;

      names.push(custom);

      return [name, compose(kind, [Ref.Fact({ name: custom })], { reads: [custom] })];
    }),
  );

  const held: PartFacts = { facts: names, writes: [...(of.writes ?? [])] };

  const made = Object.freeze({ [factsKey]: held, vars: Object.freeze(read) });

  // SAFETY: facts are opaque. Their type holds the states and the writes; `allow` and `deny`
  // take the data back by the key set above.
  return made as typeof made &
    Facts<
      StatesIn<St> | `--${keyof Vr & string}`,
      W,
      { readonly [N in keyof Vr & string]: Value<Vr[N], `--${N}`> }
    >;
};

/**
 * The facts of an element no headless part owns: no state, nothing written.
 *
 * @since 0.1.0
 */
export const plain: Facts<never, never> = facts({});

/**
 * A contract whose caller may set these keys and no other. A key is a longhand, a group, a token
 * group as `--group` or a pseudo-element.
 *
 * @since 0.1.0
 */
export const allow = <S extends string, W extends PropName, const A extends Free<W> | Extra>(
  of: Facts<S, W, unknown>,
  keys: ReadonlyArray<A>,
): Part<S, W, Sets<A> | Extract<A, Extra>> => contract(allowing(factsOf("Part.allow", of), keys));

/**
 * A contract whose caller may set every property but these, and the token groups and
 * pseudo-elements listed in `also`.
 *
 * @since 0.1.0
 */
export const deny = <
  S extends string,
  W extends PropName,
  const D extends PropName,
  const T extends Extra = never,
>(
  of: Facts<S, W, unknown>,
  properties: ReadonlyArray<D>,
  also: ReadonlyArray<T> = [],
): Part<S, W, Exclude<PropName, W | D | Never> | T> =>
  contract(denying(factsOf("Part.deny", of), properties, also));
