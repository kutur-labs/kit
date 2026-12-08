// Decimals as text, compared in the types: the widths of `Cond` and the ranges of `Look`.

type Digit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";

type AllDigits<S extends string> = S extends `${Digit}${infer R}`
  ? R extends ""
    ? true
    : AllDigits<R>
  : false;

/** A plain decimal, written one way: no sign, no exponent, no leading zero, no trailing zero. */
export type Plain<N extends string> = N extends `${infer I}.${infer F}`
  ? AllDigits<I> extends true
    ? AllDigits<F> extends true
      ? I extends `0${Digit}${string}`
        ? false
        : F extends `${string}0`
          ? false
          : true
      : false
    : false
  : AllDigits<N> extends true
    ? N extends `0${Digit}${string}`
      ? false
      : true
    : false;

type After<
  A extends string,
  B extends string,
> = "0123456789" extends `${string}${B}${string}${A}${string}` ? true : false;

/** 1 where A is longer, -1 where B is, 0 where neither. */
export type Longer<A extends string, B extends string> = A extends `${string}${infer AR}`
  ? B extends `${string}${infer BR}`
    ? Longer<AR, BR>
    : 1
  : B extends ""
    ? 0
    : -1;

// Digit by digit; a text that ends first is the smaller.
type Lex<A extends string, B extends string> = A extends `${infer X}${infer AR}`
  ? B extends `${infer Y}${infer BR}`
    ? X extends Y
      ? Lex<AR, BR>
      : After<X, Y> extends true
        ? 1
        : -1
    : 1
  : B extends ""
    ? 0
    : -1;

type Split<N extends string> = N extends `${infer I}.${infer F}`
  ? readonly [I, F]
  : readonly [N, ""];

/** 1 where the first plain decimal is the larger, -1 where the second is, 0 where they are one. */
export type CompareNumber<A extends string, B extends string> =
  Split<A> extends readonly [infer AI extends string, infer AF extends string]
    ? Split<B> extends readonly [infer BI extends string, infer BF extends string]
      ? Longer<AI, BI> extends 0
        ? Lex<AI, BI> extends 0
          ? Lex<AF, BF>
          : Lex<AI, BI>
        : Longer<AI, BI>
      : never
    : never;

type Negated<C> = C extends 1 ? -1 : C extends -1 ? 1 : 0;

/** As `CompareNumber`, of two decimals with a sign: `-12` and `0`. */
export type CompareSigned<A extends string, B extends string> = A extends `-${infer AA}`
  ? B extends `-${infer BB}`
    ? Negated<CompareNumber<AA, BB>>
    : -1
  : B extends `-${string}`
    ? 1
    : CompareNumber<A, B>;

/**
 * What is wrong with a number written where it is given, held to a range: a sentence's end, or
 * never. `Lo` and `Hi` are decimals with a sign, `""` for no end; `Whole` holds it to a whole
 * number. A number widened to `number` is never wrong here: the run holds it.
 */
export type OutOfRange<
  N,
  Lo extends string,
  Hi extends string,
  Whole extends boolean,
> = N extends number
  ? number extends N
    ? never
    : (`${N}` extends `-${infer U}` ? U : `${N}`) extends infer U extends string
      ? Plain<U> extends false
        ? `${N} is no number a stylesheet has as JavaScript prints it: no exponent`
        : Whole extends true
          ? U extends `${string}.${string}`
            ? `${N} is no whole number`
            : Within<`${N}`, Lo, Hi>
          : Within<`${N}`, Lo, Hi>
      : never
  : never;

type Within<T extends string, Lo extends string, Hi extends string> = (
  Lo extends "" ? false : CompareSigned<T, Lo> extends -1 ? true : false
) extends true
  ? Hi extends ""
    ? `${T} is below ${Lo}`
    : `${T} is outside ${Lo} to ${Hi}`
  : Hi extends ""
    ? never
    : CompareSigned<T, Hi> extends 1
      ? Lo extends ""
        ? `${T} is above ${Hi}`
        : `${T} is outside ${Lo} to ${Hi}`
      : never;

type HexDigit = Digit | "a" | "b" | "c" | "d" | "e" | "f";

type HexAfter<
  A extends string,
  B extends string,
> = "0123456789abcdef" extends `${string}${B}${string}${A}${string}` ? true : false;

type HexLex<A extends string, B extends string> = A extends `${infer X}${infer AR}`
  ? B extends `${infer Y}${infer BR}`
    ? X extends Y
      ? HexLex<AR, BR>
      : HexAfter<X, Y> extends true
        ? 1
        : -1
    : 1
  : B extends ""
    ? 0
    : -1;

type Unpadded<S extends string> = S extends `0${infer R}` ? (R extends "" ? "0" : Unpadded<R>) : S;

/** Whether a text is one to six hexadecimal digits, any case. */
export type Hex<S extends string> =
  Lowercase<S> extends `${HexDigit}${infer R}`
    ? R extends ""
      ? true
      : Longer<R, "abcde"> extends 1
        ? false
        : Hex<R>
    : false;

/** 1, 0 or -1, of two texts of hexadecimal digits. */
export type CompareHex<A extends string, B extends string> =
  Unpadded<Lowercase<A>> extends infer X extends string
    ? Unpadded<Lowercase<B>> extends infer Y extends string
      ? Longer<X, Y> extends 0
        ? HexLex<X, Y>
        : Longer<X, Y>
      : never
    : never;
