/**
 * What a view does with overrides. `Part.override` makes one in a style module; this module is
 * what a view's bundle holds.
 *
 * @since 0.1.0
 */

import type { WrongKeys } from "./internal/wrong.ts";
import type * as Part from "./Part.ts";

const joined = (own: string, given: string | undefined): string =>
  given ? `${own} ${given}` : own;

type Apart<A extends string, B extends string> = [Extract<A, B>] extends [never]
  ? unknown
  : WrongKeys<"both overrides set these keys: narrow the contract with Part.narrow", Extract<A, B>>;

/**
 * A wrapper's own override and its caller's, as one. The two set no key in common: the caller's
 * is made for the contract `Part.narrow` gives, which refuses the wrapper's keys.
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
  // and `Drawing.make` refuses two of one longhand.
  joined as never;
