/**
 * What a view does with overrides. `Part.override` makes one in a style module; this module is
 * what a view's bundle holds.
 *
 * @since 0.1.0
 */

import type { WrongKeys } from "./internal/wrong.ts";
import type * as Part from "./Part.ts";

// The classes of both. Two that set one key are a type error, and `Drawing.make` refuses them
// where the types were widened (`Denied`).
const joined = (own: string, given: string | undefined): string =>
  given ? `${own} ${given}` : own;

type Apart<A extends string, B extends string> = [Extract<A, B>] extends [never]
  ? unknown
  : WrongKeys<"both overrides set these keys: narrow the contract with Part.narrow", Extract<A, B>>;

type KeysOf<G> = G extends Part.Override<infer _K, infer B, infer _T, infer _N> ? B : never;

type FactsOf<G> = G extends Part.Override<infer _K, infer _B, infer T, infer _N> ? T : never;

// The caller's override is made for a contract `Part.narrow` made of an override of the keys of
// the wrapper's own: the build reads the two together only there. A caller that gives none is
// taken. Of one made for that contract, the two share no key unless the types were widened.
type Joinable<A extends string, G> = [G] extends [undefined]
  ? unknown
  : [NonNullable<G>] extends [Part.Override<infer _K, infer B, infer _T, infer N>]
    ? [Exclude<A, N>] extends [never]
      ? Apart<A, B>
      : Narrowed<A, N>
    : unknown;

type Narrowed<A extends string, N extends string> = [Exclude<A, N>] extends [never]
  ? unknown
  : WrongKeys<
      "the caller's override was not made for a contract Part.narrow made of an override of these keys: make the wrapper's contract with Part.narrow(contract, own), and the caller's override for it",
      Exclude<A, N>
    >;

/**
 * A wrapper's own override and its caller's, as one. Both are made for one contract's key, and
 * the caller's is made for the contract `Part.narrow` gives of an override of the keys the
 * wrapper's own sets: that contract keeps the key and refuses those keys, so the two share none.
 * A caller's override made for any other contract is a type error, as two that set one key are
 * (`Denied` where the types were widened and the override is drawn). The build reads each
 * exported override made for a narrowed contract with every exported override of its key that
 * sets only keys the contract narrowed, as this joins them.
 *
 * The two joined are made for the contract `own` was made for: of a wrapper of a wrapper, whose
 * own override was made for the contract the inner wrapper narrowed, they pass to the inner
 * wrapper's `style`, which composes them with its own in turn.
 *
 * ```ts
 * Button(h, { ...options, style: Override.compose(corner, options.style) })
 * ```
 *
 * @since 0.1.0
 * @category combinators
 */
export const compose: <
  K extends string,
  A extends string,
  S extends string,
  M extends string = never,
  // Every override fits `never` narrowed keys: they are read back by `Joinable`.
  G extends Part.Override<NoInfer<K>, string, string> | undefined = undefined,
>(
  own: Part.Override<K, A, S, M>,
  given: G & NoInfer<Joinable<A, G>>,
) => Part.Override<K, A | KeysOf<G>, S | FactsOf<G>, M> =
  // SAFETY: an override is opaque. It is its classes, so two joined are the classes of both,
  // and `Apart` refuses two that set one longhand, as `joined` does.
  joined as never;
