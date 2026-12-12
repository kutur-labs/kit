/**
 * What a check in the types says of a program it refuses. One form for the package, and the one
 * effect uses (`HttpApiEndpoint`'s `{ "~missing path params": ... }`): an object type no value
 * has, whose key is the package and whose value is the sentence the author reads.
 *
 * @since 0.1.0
 * @category models
 */
export interface Wrong<out Sentence extends string> {
  readonly "strict-css": Sentence;
}

/**
 * A refusal about some keys: the sentence, and the keys it is about beside it. A sentence that
 * held the keys in its text would be one sentence a key.
 *
 * @since 0.1.0
 * @category models
 */
export interface WrongKeys<out Sentence extends string, out Keys> extends Wrong<Sentence> {
  readonly keys: Keys;
}

/**
 * Whether a type is a union of several. A value whose type is one of several is not known when
 * the types are checked, so a constructor that reads a type exactly refuses it.
 */
export type IsUnion<T, U = T> = [T] extends [never]
  ? false
  : T extends unknown
    ? [U] extends [T]
      ? false
      : true
    : never;

type Lower =
  | ("a" | "b" | "c" | "d" | "e" | "f" | "g" | "h" | "i" | "j" | "k" | "l" | "m")
  | ("n" | "o" | "p" | "q" | "r" | "s" | "t" | "u" | "v" | "w" | "x" | "y" | "z");

type Digit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";

/**
 * Whether a text is longer than 256 characters, read eight a step: the most of a name or of a
 * value written as text. A check that reads a text a character at a time stops at a depth the
 * compiler sets, and reports no sentence, so a longer text is refused first, as the run refuses
 * it.
 */
export type Overlong<
  S extends string,
  K extends ReadonlyArray<unknown> = [],
> = S extends `${string}${string}${string}${string}${string}${string}${string}${string}${infer R}`
  ? K["length"] extends 31
    ? R extends ""
      ? false
      : true
    : Overlong<R, readonly [...K, unknown]>
  : false;

/** Whether every character of a text is one of `C`. */
export type Spelt<S extends string, C extends string> = S extends ""
  ? true
  : S extends `${C}${infer Rest}`
    ? Spelt<Rest, C>
    : false;

/**
 * `unknown` for a name of letters and digits with a lowercase letter first, and a sentence for
 * any other: a group, a token, a dynamic property, a mark and a part's variable are named so,
 * and each is a part of a custom property's or a class's name.
 */
export type Name<N extends string, What extends string> =
  Overlong<N> extends true
    ? Wrong<`${What} is at most 256 characters`>
    : N extends `${Lower}${infer Rest}`
      ? Spelt<Rest, Lower | Uppercase<Lower> | Digit> extends true
        ? unknown
        : Wrong<`${What} is letters and digits, a lowercase letter first: "${N}" is not`>
      : Wrong<`${What} is letters and digits, a lowercase letter first: "${N}" is not`>;

/**
 * The same for a state, which is named as its `data-*` attribute is: lowercase letters and
 * digits, in words joined by one hyphen.
 */
export type StateName<N extends string> =
  Overlong<N> extends true ? Wrong<"a state's name is at most 256 characters"> : StateNameOf<N>;

type StateNameOf<N extends string> = N extends `${Lower}${infer Rest}`
  ? Spelt<Rest, Lower | Digit | "-"> extends true
    ? N extends `${string}--${string}` | `${string}-`
      ? Wrong<`a state is named as its data-* attribute is, in lowercase words joined by a hyphen: "${N}" is not`>
      : unknown
    : Wrong<`a state is named as its data-* attribute is, in lowercase words joined by a hyphen: "${N}" is not`>
  : Wrong<`a state is named as its data-* attribute is, in lowercase words joined by a hyphen: "${N}" is not`>;

/** The same for a state's value: letters, digits, hyphens and underscores, at least one. */
export type StateValue<V extends string> = V extends ""
  ? Wrong<"a state's value is letters, digits, hyphens and underscores: this one is empty">
  : Overlong<V> extends true
    ? Wrong<"a state's value is at most 256 characters">
    : Spelt<V, Lower | Uppercase<Lower> | Digit | "-" | "_"> extends true
      ? unknown
      : Wrong<`a state's value is letters, digits, hyphens and underscores: "${V}" is not`>;
