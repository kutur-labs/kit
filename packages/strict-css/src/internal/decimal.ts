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
 * number. A number widened to `number` is wrong: no check of the types reads it, and a program
 * the run refuses is a type error where its values are written out.
 */
export type OutOfRange<
  N,
  Lo extends string,
  Hi extends string,
  Whole extends boolean,
> = N extends Checked
  ? Proven<N, Lo, Hi, Whole> extends true
    ? never
    : `is checked by Css.number to other ends than ${Lo extends "" ? "" : `from ${Lo} `}${Hi extends "" ? "" : `to ${Hi}`}${Whole extends true ? ", a whole number" : ""}`
  : N extends number
    ? number extends N
      ? Widened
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

/** The end of a sentence of a number widened to `number`. */
export type Widened =
  "is a number widened to number, which no check reads: write it out, or check it with Css.number";

/**
 * A number `Css.number` checked when the style module ran: from `Min` to `Max`, each a decimal
 * with a sign or `""` for no end, and whole where `Whole` is `true`.
 */
export interface Checked<
  out Min extends string = string,
  out Max extends string = string,
  out Whole extends boolean = boolean,
> {
  readonly "~Checked": readonly [Min, Max, Whole];
}

/**
 * `true` where a number `Css.number` checked is within `Lo` to `Hi` (`""` for no end), and whole
 * where `Whole` asks for a whole number: what was checked proves what is asked.
 */
export type Proven<N, Lo extends string, Hi extends string, Whole extends boolean> =
  N extends Checked<infer Min, infer Max, infer W>
    ? (
        Lo extends ""
          ? true
          : Min extends ""
            ? false
            : CompareSigned<Min, Lo> extends -1
              ? false
              : true
      ) extends true
      ? (
          Hi extends ""
            ? true
            : Max extends ""
              ? false
              : CompareSigned<Max, Hi> extends 1
                ? false
                : true
        ) extends true
        ? [Whole] extends [true]
          ? [W] extends [true]
            ? true
            : false
          : true
        : false
      : false
    : false;

/**
 * As `OutOfRange`, of a number written as text with its sign: the degrees of `"-12.5deg"`. It is
 * plain, as JavaScript prints a number: no exponent, no leading or trailing zero.
 */
export type OutOfRangeText<
  T extends string,
  Lo extends string,
  Hi extends string,
> = string extends T
  ? "is a text widened to string, which no check reads: write it out"
  : Plain<T extends `-${infer U}` ? U : T> extends true
    ? Within<T, Lo, Hi>
    : `${T} is no number as JavaScript prints it: no exponent, no leading or trailing zero`;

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

// --- Sums of plain decimals ---------------------------------------------------------------------

interface DigitOnes {
  readonly "0": [];
  readonly "1": [1];
  readonly "2": [1, 1];
  readonly "3": [1, 1, 1];
  readonly "4": [1, 1, 1, 1];
  readonly "5": [1, 1, 1, 1, 1];
  readonly "6": [1, 1, 1, 1, 1, 1];
  readonly "7": [1, 1, 1, 1, 1, 1, 1];
  readonly "8": [1, 1, 1, 1, 1, 1, 1, 1];
  readonly "9": [1, 1, 1, 1, 1, 1, 1, 1, 1];
}

type Reverse<S extends string> = S extends `${infer H}${infer R}` ? `${Reverse<R>}${H}` : "";

// `S` with `"0"` after it until it is as long as `Like`.
type PadEnd<S extends string, Like extends string> =
  Longer<Like, S> extends 1 ? PadEnd<`${S}0`, Like> : S;

type PadStart<S extends string, Like extends string> =
  Longer<Like, S> extends 1 ? PadStart<`0${S}`, Like> : S;

// Two digits and a carry: the carry out and the digit, as `${carry}${digit}`.
type DigitSum<A extends string, B extends string, C extends string> = A extends keyof DigitOnes
  ? B extends keyof DigitOnes
    ? C extends keyof DigitOnes
      ? `${[...DigitOnes[A], ...DigitOnes[B], ...DigitOnes[C]]["length"] & number}` extends infer T
        ? T extends `${infer Tens}${infer Unit extends Digit}`
          ? `${Tens}${Unit}`
          : `0${T & string}`
        : never
      : never
    : never
  : never;

// Two texts of digits as long as each other, the last digit first: their sum, the last first.
type AddReversed<
  A extends string,
  B extends string,
  C extends string,
> = A extends `${infer X}${infer AR}`
  ? B extends `${infer Y}${infer BR}`
    ? DigitSum<X, Y, C> extends `${infer Carry}${infer Unit}`
      ? `${Unit}${AddReversed<AR, BR, Carry>}`
      : never
    : never
  : C extends "1"
    ? "1"
    : "";

// The first characters of `S`, as many as `Count` has.
type Take<S extends string, Count extends string> = Count extends `${string}${infer CR}`
  ? S extends `${infer H}${infer SR}`
    ? `${H}${Take<SR, CR>}`
    : ""
  : "";

type Drop<S extends string, Count extends string> = Count extends `${string}${infer CR}`
  ? S extends `${string}${infer SR}`
    ? Drop<SR, CR>
    : ""
  : S;

type TrimStart<S extends string> = S extends `0${infer R extends `${Digit}${string}`}`
  ? TrimStart<R>
  : S;

type TrimEnd<S extends string> = S extends `${infer R}0` ? TrimEnd<R> : S;

/** The sum of two plain decimals, as a plain decimal: `Sum<"30.5", "69.75">` is `"100.25"`. */
export type Sum<A extends string, B extends string> =
  Split<A> extends readonly [infer AI extends string, infer AF extends string]
    ? Split<B> extends readonly [infer BI extends string, infer BF extends string]
      ? PadEnd<AF, BF> extends infer F1 extends string
        ? PadEnd<BF, AF> extends infer F2 extends string
          ? PadStart<AI, BI> extends infer I1 extends string
            ? PadStart<BI, AI> extends infer I2 extends string
              ? Reverse<
                  AddReversed<Reverse<`${I1}${F1}`>, Reverse<`${I2}${F2}`>, "0">
                > extends infer All extends string
                ? Reverse<Take<Reverse<All>, F1>> extends infer Fraction extends string
                  ? TrimStart<Reverse<Drop<Reverse<All>, F1>>> extends infer Whole extends string
                    ? TrimEnd<Fraction> extends ""
                      ? Whole
                      : `${Whole}.${TrimEnd<Fraction>}`
                    : never
                  : never
                : never
              : never
            : never
          : never
        : never
      : never
    : never;

// Multiply one digit at a time so a large ratio never needs a tuple the size of its sides.
type IntegerSum<A extends string, B extends string> = TrimStart<
  Reverse<AddReversed<Reverse<PadStart<A, B>>, Reverse<PadStart<B, A>>, "0">>
>;

type Multiple<
  A extends string,
  D extends string,
  N extends string = "0",
  I extends readonly unknown[] = [],
> = `${I["length"]}` extends D
  ? N
  : I["length"] extends 9
    ? never
    : Multiple<A, D, IntegerSum<N, A>, [...I, unknown]>;

export type Product<
  A extends string,
  B extends string,
  N extends string = "0",
> = B extends `${infer D}${infer R}` ? Product<A, R, IntegerSum<`${N}0`, Multiple<A, D>>> : N;
