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
