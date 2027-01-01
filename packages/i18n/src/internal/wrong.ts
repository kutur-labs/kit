/**
 * Type-level refusal marker carrying a readable sentence under the package key.
 */
export interface Wrong<out Sentence extends string> {
  readonly i18n: Sentence;
}

/**
 * Type-level refusal about a specific set of keys.
 */
export interface WrongKeys<out Sentence extends string, out Keys> extends Wrong<Sentence> {
  readonly keys: Keys;
}

/**
 * True when `T` is a union of two or more members.
 */
export type IsUnion<T, U = T> = [T] extends [never]
  ? false
  : T extends unknown
    ? [U] extends [T]
      ? false
      : true
    : never;
