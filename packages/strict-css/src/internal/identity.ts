/**
 * How the types tell two token groups of one label apart: by their identities
 * (`Token.Group.Identity`), which a token and a theme's value carry. The build tells them apart
 * by their ids, which hold every default as written; an identity holds a default's type.
 *
 * @since 0.1.0
 */

import type { Kind, Value } from "../Css.ts";
import type { Leaves } from "../Look.ts";
import type { Assigned, Group } from "../Token.ts";

/**
 * Whether two identities may be one group's: one is `unknown` (a token typed with no identity,
 * of some group of its label), or the two agree. A union of identities is any of them.
 *
 * @since 0.1.0
 * @category models
 */
export type Alike<I, J> = unknown extends I
  ? true
  : unknown extends J
    ? true
    : true extends (J extends unknown ? ([I, J] extends [J, I] ? true : false) : never)
      ? true
      : false;

/**
 * The tokens of an identity whose default's type holds no value: a value a constructor made, as
 * `Css.plus` or `Css.minus`, which two groups may write with other arguments. `Css.lightDark` holds
 * its two values in its type, `Css.system` its name, and a token its group's identity. Two groups of one label
 * whose identities agree and hold such a token may be two groups to the build.
 *
 * @since 0.1.0
 * @category models
 */
export type Untold<I> = {
  readonly [N in keyof I]: N extends "~made" ? never : true extends Hidden<I[N]> ? N : never;
}[keyof I];

// Whether a default, as an identity holds it, may hide a value: a union of `true` and `false` is
// one that may.
type Hidden<V> = V extends readonly [unknown, infer J]
  ? [Untold<J>] extends [never]
    ? false
    : true
  : HiddenLeaf<Leaves<V>>;

type HiddenLeaf<L> = L extends string | number
  ? false
  : L extends { readonly "~token": string; readonly "~group": infer J }
    ? [Untold<J>] extends [never]
      ? false
      : true
    : L extends { readonly "~colorArguments": infer Args extends ReadonlyArray<unknown> }
      ? HiddenLeaf<Args[number]>
      : L extends { readonly "~written": readonly [infer A, infer B] }
        ? HiddenLeaf<Leaves<A>> | HiddenLeaf<Leaves<B>>
        : L extends { readonly "~System": string }
          ? false
          : true;

/**
 * The groups of `Gs` (a contract's listed groups, a union) of the label `X`.
 *
 * @since 0.1.0
 * @category models
 */
export type ListedOf<Gs, X extends string> = Gs extends Group.Any
  ? X extends Group.Name<Gs>
    ? Gs
    : never
  : never;

// Whether the identity `I` is one of a listed group of `Gs`.
type IsListed<Gs, I> = true extends (Gs extends unknown ? Alike<I, Group.Identity<Gs>> : never)
  ? true
  : false;

/**
 * The keys of the look `F` that theme another group of a label the contract lists among `Gs`:
 * the build reads them as keys the contract does not leave a caller (round tokens2: the types
 * passed such an override by its label).
 *
 * @since 0.1.0
 * @category models
 */
export type ThemedUnlisted<F, Gs> = {
  readonly [K in keyof F & `--${string}`]: K extends `--${infer X}.${string}`
    ? [ListedOf<Gs, X>] extends [never]
      ? never
      : F[K] extends Assigned<string, unknown, infer I>
        ? IsListed<ListedOf<Gs, X>, I> extends true
          ? never
          : K
        : never
    : never;
}[keyof F & `--${string}`];

/**
 * The labels of the tokens among the leaves `L` that an element around can set (their reads
 * hold `~token:label`), of a label the contract lists among `Gs`, and of another group of it.
 * A value Css made holds its reads by label alone, and is not read here.
 *
 * @since 0.1.0
 * @category models
 */
export type Strangers<L, Gs> = L extends Value<Kind, infer R> & {
  readonly "~token": `--${infer X}.${string}`;
  readonly "~group": infer J;
}
  ? `~token:${X}` extends R
    ? [ListedOf<Gs, X>] extends [never]
      ? never
      : IsListed<ListedOf<Gs, X>, J> extends true
        ? never
        : X
    : never
  : never;
