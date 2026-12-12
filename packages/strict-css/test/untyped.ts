// A function of the package as JavaScript calls it. The types refuse the programs a runtime
// refusal is tested with, so each is called through this.
import type { Holder } from "../src/internal/serialize.ts";
import type { Loose } from "../src/internal/value.ts";
import type * as Sheet from "../src/Sheet.ts";

import { Predicate } from "effect";

import * as Surface from "../src/Surface.ts";

/**
 * A look of one longhand of a mask, as `Surface.mask` writes it: `maskSize` by its field `size`.
 * A mask is the author's statement, so a test of a mask's value writes one.
 */
export const maskOf = (name: string, value: Loose): never =>
  untyped(Surface.mask)({
    because: "a probe of a mask's value",
    [`${name.charAt(4).toLowerCase()}${name.slice(5)}`]: value,
  });

/** `f`, taking anything. */
export const untyped = (f: CallableFunction): ((...args: ReadonlyArray<unknown>) => never) =>
  // SAFETY: the tests that use it ask what the function does with what its types refuse.
  f as never;

/**
 * The classes of a look that reads no fact, or of an override: what a compiled one holds. Both
 * are opaque in the types, so a test reads them through this.
 */
export const classOf = (made: Sheet.Made): string => {
  const held: unknown = made;

  if (Predicate.isString(held)) return held;

  return Array.isArray(held) && Predicate.isString(held[0]) ? held[0] : "";
};

/** A style module's exports, as the build reads them. */
export const exported = (values: Readonly<Record<string, Sheet.Made>>): Holder =>
  // SAFETY: the build reads what a module exports as data; looks and recipes are opaque to it.
  values as never;

/** A compiled recipe of one table a variant: its base, and each table's rows by case. */
export const tablesOf = (
  recipe: Sheet.Made,
): readonly [
  base: string,
  allowed: unknown,
  defaults: unknown,
  tables: ReadonlyArray<readonly [ReadonlyArray<string>, Readonly<Record<string, string>>]>,
] =>
  // SAFETY: a recipe is opaque in the types; the tests that read it make recipes of one
  // variant a table, whose rows are its cases.
  recipe as never;
