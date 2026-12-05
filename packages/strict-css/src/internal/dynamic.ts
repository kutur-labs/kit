// What a recipe holds of a dynamic property: its name, the custom property a view's number is
// written to, and the unit the number takes.

import type { Dynamic } from "../Token.ts";

import * as Predicate from "effect/Predicate";

import { InvalidValue, shown } from "./errors.ts";

/** The key `Token.dynamic` holds them under. */
export const setKey = "~strict-css/Token/set";

/**
 * The fact a dynamic property is read as: a look that reads one is drawn where the property is
 * given, which is a recipe that lists it under `dynamic`.
 */
export const given = (name: string): string => `~dynamic:${name}`;

/** The names of the dynamic properties among the facts a look reads. */
export const givenIn = (facts: ReadonlyArray<string>): ReadonlyArray<string> =>
  facts.flatMap((fact) => (fact.startsWith(given("")) ? [fact.slice(given("").length)] : []));

/** A dynamic property's name, custom property and unit. */
export type Set = readonly [name: string, custom: string, unit: string];

const isSet = (held: unknown): held is Set =>
  Array.isArray(held) && held.length === 3 && held.every(Predicate.isString);

/** What `Token.dynamic` held of a dynamic property, or `InvalidValue` for what is none. */
export const writtenBy = (where: string, dynamic: Dynamic<string>): Set => {
  const held = Predicate.hasProperty(dynamic, setKey) ? dynamic[setKey] : undefined;

  if (!isSet(held)) {
    throw new InvalidValue({
      where,
      value: shown(dynamic),
      takes: "It takes a dynamic property made by Token.dynamic.",
    });
  }

  return held;
};
