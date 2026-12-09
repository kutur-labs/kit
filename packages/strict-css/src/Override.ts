/**
 * What a view does with overrides. `Part.override` makes one in a style module; this module is
 * what a view's bundle holds.
 *
 * @since 0.1.0
 */

import type { WrongKeys } from "./internal/wrong.ts";
import type * as Part from "./Part.ts";

import { fail } from "./StyleError.ts";

// Two overrides that set one key are refused here too: the types refuse them, and a program
// whose types were widened would leave the key to the order of the stylesheet. A class of an
// override names its key in the letters between its `O` and its first digit, as a build names
// it (`Oop3auy38`, `Ob0`, `OcoB4d1hh3` under `::before`), and an override has one class a key.
const joined = (own: string, given: string | undefined): string => {
  const both = given ? `${own} ${given}` : own;

  return / (O[A-Za-z]+)\d.* \1\d/.test(` ${both}`) ? fail("Denied", { override: both }) : both;
};

type Apart<A extends string, B extends string> = [Extract<A, B>] extends [never]
  ? unknown
  : WrongKeys<"both overrides set these keys: narrow the contract with Part.narrow", Extract<A, B>>;

/**
 * A wrapper's own override and its caller's, as one. The two set no key in common: the caller's
 * is made for the contract `Part.narrow` gives, which refuses the wrapper's keys. Two that set
 * one key are a type error, and `Denied` where the types were widened.
 *
 * ```ts
 * Button(h, { ...options, style: Override.compose(corner, options.style) })
 * ```
 *
 * @since 0.1.0
 * @category combinators
 */
export const compose: <
  A extends string,
  S extends string,
  B extends string = never,
  T extends string = never,
>(
  own: Part.Override<A, S>,
  given: (Part.Override<B, T> | undefined) & Apart<A, B>,
) => Part.Override<A | B, S | T> =
  // SAFETY: an override is opaque. It is its classes, so two joined are the classes of both,
  // and `Apart` refuses two that set one longhand, as `joined` does.
  joined as never;
