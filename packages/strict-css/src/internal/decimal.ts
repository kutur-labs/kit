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

// 1 where A is longer, -1 where B is, 0 where neither.
type Longer<A extends string, B extends string> = A extends `${string}${infer AR}`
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
