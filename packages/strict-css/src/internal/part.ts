// A part while styles are built: its facts, and what its contract lets a caller set. A contract
// is held in the letters classes start with, so `Part.narrow` reads a compiled override, and the
// expression a recipe carries to the page is written from the same lists.

import type * as Part from "../Part.ts";
import type { Slot } from "./look.ts";

import * as Predicate from "effect/Predicate";

import { InvalidValue, shown } from "./errors.ts";
import { groupKey } from "./names.ts";
import { shared } from "./realm.ts";
import { group, longhand, longhands, pseudoLetter } from "./table.ts";

/** The key facts hold their data under. */
export const FactsTypeId = "~strict-css/Part/Facts";

/** What a part's facts come to. */
export interface PartFacts {
  /** A state as `name` or `name=value`, a custom property as `--name`. */
  readonly facts: ReadonlyArray<string>;
  /** The longhands the part writes in its element's inline style. */
  readonly writes: ReadonlyArray<string>;
  /** The names of its states: its element's `data-*` attributes. */
  readonly states: ReadonlyArray<string>;
}

/**
 * What `Part.facts` makes, as the internals read it. Its type says what the part's states and
 * writes are; what it holds under the key is the lists themselves.
 */
export interface Stated {
  readonly [FactsTypeId]: object;
}

const isPartFacts = (held: Stated[typeof FactsTypeId]): held is PartFacts =>
  Predicate.hasProperty(held, "facts") &&
  Predicate.hasProperty(held, "writes") &&
  Predicate.hasProperty(held, "states") &&
  Array.isArray(held.facts);

/** The facts held by what `Part.facts` made, or `InvalidValue`. */
export const factsIn = (where: string, facts: Stated): PartFacts => {
  const held = Predicate.hasProperty(facts, FactsTypeId) ? facts[FactsTypeId] : undefined;

  if (!Predicate.isObject(held) || !isPartFacts(held)) {
    throw new InvalidValue({
      where,
      value: shown(facts),
      takes: "It takes the facts of a part: Part.facts({...}) or Part.noFacts.",
    });
  }

  return held;
};

/** A contract. */
export interface Contract {
  readonly facts: PartFacts;
  /** With `deny`, every longhand but `keys` is the caller's; with `allow`, `keys` alone. */
  readonly mode: "deny" | "allow";
  /** Longhands, by the letters of their classes. */
  readonly keys: ReadonlyArray<string>;
  /** The letters of the pseudo-elements a caller may draw. */
  readonly pseudos: ReadonlyArray<string>;
  /** The letters of the token groups a caller may theme. */
  readonly groups: ReadonlyArray<string>;
  /** Whole class keys a wrapper's own override sets: no longer the caller's. */
  readonly narrowed: ReadonlyArray<string>;
}

const contracts = shared("contracts/1", () => new WeakMap<WeakKey, Contract>());

/** Whether a value is a contract made while styles are built. */
export const isContract = (value: WeakKey): boolean => contracts.has(value);

/** A contract as the opaque value a style module holds. */
export const partOf = <P>(contract: Contract): P => {
  const made = Object.freeze({});

  contracts.set(made, contract);

  // SAFETY: a contract is opaque. While styles are built it is the value that holds its lists.
  return made as P;
};

/** What a contract holds, or `InvalidValue` for what is none of this build. */
export const contractOf = (where: string, part: Part.Any): Contract => {
  // A value that is no object is no key of the map, and is met as a contract not made here.
  const held = contracts.get(part);

  if (held === undefined) {
    throw new InvalidValue({
      where,
      value: shown(part),
      takes: "It takes a contract made while styles are built: Part.make or Part.narrow.",
    });
  }

  return held;
};

const keyOf = (where: string, name: string): string =>
  longhand(name)?.key ??
  (() => {
    throw new InvalidValue({
      where,
      value: shown(name),
      takes: "It takes longhands: the keys a look sets, groups left out.",
    });
  })();

const animation = longhands.animationName.key;

/** Makes a contract from the lists `Part.make` is given. */
export const contractFrom = (
  facts: PartFacts,
  options: {
    readonly deny?: ReadonlyArray<string> | undefined;
    readonly allow?: ReadonlyArray<string> | undefined;
    readonly tokens: ReadonlyArray<string>;
    readonly pseudos?: ReadonlyArray<string> | undefined;
  },
): Contract => {
  const where = "Part.make";

  if (options.allow !== undefined && options.deny !== undefined) {
    throw new InvalidValue({
      where,
      value: "deny and allow",
      takes: "A contract is made with one of the two.",
    });
  }

  const pseudos = (options.pseudos ?? []).map(
    (name) =>
      pseudoLetter(name) ??
      (() => {
        throw new InvalidValue({
          where,
          value: shown(name),
          takes: "It takes ::before, ::after, ::placeholder or ::backdrop.",
        });
      })(),
  );

  const groups = options.tokens.map(groupKey);
  const written = facts.writes.map((name) => keyOf(where, name));

  if (options.allow === undefined) {
    // An animation beats every declaration, so no contract can hold keyframes to what it allows.
    const denied = [
      ...written,
      ...(options.deny ?? []).map((name) => keyOf(where, name)),
      animation,
    ];

    return { facts, mode: "deny", keys: [...new Set(denied)], pseudos, groups, narrowed: [] };
  }

  const allowed = options.allow.flatMap((name) =>
    (group(name)?.longhands ?? [name]).map((member) => {
      const key = keyOf(where, member);

      if (written.includes(key) || key === animation) {
        throw new InvalidValue({
          where,
          value: shown(name),
          takes:
            key === animation
              ? "A contract allows no animationName: an animation beats every declaration."
              : `effect/ui/kit writes ${member} inline on this part, so no class can set it.`,
        });
      }

      return key;
    }),
  );

  return { facts, mode: "allow", keys: [...new Set(allowed)], pseudos, groups, narrowed: [] };
};

const oneOf = (keys: ReadonlyArray<string>): string => `(?:${[...keys].sort().join("|")})`;

/**
 * The expression one class of a caller's override must match: `O`, a key the contract leaves
 * the caller, a digit and the rest of the class's id. A key is all letters, so the digit ends
 * it, and no key starts with `O`, so no class of a recipe is taken for one of an override.
 */
export const classPattern = (contract: Contract): string => {
  const { mode, keys, pseudos, groups, narrowed } = contract;

  const refused = [
    ...(mode === "deny" ? keys : []),
    ...narrowed,
    // A listed pseudo-element is the caller's whole, but for its animation.
    ...(pseudos.length === 0 ? [] : [`${animation}[${pseudos.join("")}]`]),
  ];

  const taken = [
    ...(mode === "deny" ? ["[a-z]+"] : keys.length === 0 ? [] : [oneOf(keys)]),
    ...(pseudos.length === 0 ? [] : [`[a-z]+[${pseudos.join("")}]`]),
    ...(groups.length === 0 ? [] : [`X${oneOf(groups)}[a-z]{3}`]),
  ];

  const [only = "(?!)", ...others] = taken;

  return `O${refused.length === 0 ? "" : `(?!${oneOf(refused)}\\d)`}${
    // A contract that leaves nothing matches no class.
    others.length === 0 ? only : `(?:${taken.join("|")})`
  }\\d[\\da-z]*`;
};

/** The expression a caller's whole override must match: what a compiled recipe carries. */
export const expression = (contract: Contract): RegExp => {
  const one = classPattern(contract);

  // A class, then the next after one space, to the end: the pattern is written once.
  return new RegExp(`^(?:${one}(?: (?!$)|$))+$`);
};

/** Whether a contract leaves a slot to the caller. */
export const leaves = (contract: Contract, slot: Slot): boolean =>
  new RegExp(`^${classPattern(contract)}$`).test(`O${slot.key}0`);

/** The expression that names a part's state attributes, or `undefined` for a part with none. */
export const statesOf = (facts: PartFacts): RegExp | undefined =>
  facts.states.length === 0
    ? undefined
    : new RegExp(`^data-(?:${[...facts.states].sort().join("|")})$`, "i");
