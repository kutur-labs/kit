// How a value written as text is spelt: a number as JavaScript prints it, and the digits of a hex
// color. A key holds the text it is given to them (`Look.make`), and a constructor the text of
// its arguments, as the run reads both.

import type { Overlong, Wrong } from "./wrong.ts";

// `${number}rem` takes every text `Number` reads: "1.rem", "1e3rem", "+1rem", "0x10rem", "1 q".
// A build writes a number as JavaScript prints it, and refuses any other spelling, so the types
// do too: by how the text is spelt, whatever its unit, so a unit added to `Css.In` is held with
// no word here.
// No text `Number` reads starts with a letter or with "#", so a keyword and a hex color are none
// of this. A text that starts as a number does is read a character at a time, so one of more
// than 256 characters is `"long"` first, as the run refuses it.
export type Uncanonical<V> = V extends `${infer First}${string}`
  ? First extends Letter | "#"
    ? never
    : Overlong<V> extends true
      ? "long"
      : Misprinted<V>
  : never;

type Letter =
  | ("a" | "b" | "c" | "d" | "e" | "f" | "g" | "h" | "i" | "j" | "k" | "l" | "m")
  | ("n" | "o" | "p" | "q" | "r" | "s" | "t" | "u" | "v" | "w" | "x" | "y" | "z")
  | ("A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I" | "J" | "K" | "L" | "M")
  | ("N" | "O" | "P" | "Q" | "R" | "S" | "T" | "U" | "V" | "W" | "X" | "Y" | "Z");

// A number with a unit that is not the number as JavaScript prints it: a sign that is a plus, a
// space, no digit before the point or after it, an exponent, another base, a zero before the
// number or after its last decimal, and a zero below zero. Read step by step and not as one
// union of patterns: a pattern with two unions in it is their product, and a union of them was
// a third of what a look cost to check.
type Misprinted<V> = V extends
  | `+${string}`
  | `${string}${" " | "\t" | "\n"}${string}`
  | `${"" | "-"}.${string}`
  ? true
  : V extends `${string}${"e" | "E"}${Digit | "+" | "-"}${string}`
    ? true
    : V extends `${infer Sign extends "" | "-"}0${infer After}`
      ? LedByZero<Sign, After> | Pointed<V>
      : Pointed<V>;

// What follows a zero the text starts with: nothing or a unit ("0", "0px"), a point ("0.5px"),
// a digit ("01px") or the letter of another base ("0x10px"; "0x" alone is no dots to a pixel).
type LedByZero<Sign extends string, After extends string> = After extends `.${string}`
  ? never
  : After extends `${Digit}${string}`
    ? true
    : After extends `${"x" | "X" | "b" | "B" | "o" | "O"}${infer Rest}`
      ? Rest extends ""
        ? BelowZero<Sign>
        : true
      : BelowZero<Sign>;

type BelowZero<Sign extends string> = Sign extends "-" ? true : never;

// A point has a digit after it, and the decimals after a point end in no zero.
type Pointed<V> = V extends `${string}.${infer After}`
  ? After extends `${Digit}${string}`
    ? Decimals<After>
    : true
  : never;

type Decimals<
  S extends string,
  Last extends string = "",
> = S extends `${infer D extends Digit}${infer Rest}`
  ? Decimals<Rest, D>
  : Last extends "0"
    ? true
    : never;

type Digit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";

type HexDigit = Digit | ("a" | "b" | "c" | "d" | "e" | "f" | "A" | "B" | "C" | "D" | "E" | "F");

// The digits of a hex color: three, four, six or eight, read a character at a time with no
// count: a count is a list type made at each step.
export type Hex<S extends string> = [After<After<After<S>>>] extends [infer Three]
  ? Three extends ""
    ? true
    : [After<Three>] extends [infer Four]
      ? Four extends ""
        ? true
        : [After<After<Four>>] extends [infer Six]
          ? Six extends ""
            ? true
            : After<After<Six>> extends ""
              ? true
              : false
          : false
      : false
  : false;

// What follows a first character that is a hex digit, or 0 where none does.
type After<S> = S extends `${infer C}${infer Rest}` ? (C extends HexDigit ? Rest : 0) : 0;

/**
 * Two numbers of a misprinted value's unit as JavaScript prints them, for its sentence: an angle
 * is shown angles (round clash1: `rotate: ".5turn"` was told to write 1rem, 0.5rem).
 */
export type Example<V> = V extends `${string}${"deg" | "grad" | "rad" | "turn"}`
  ? "90deg, 0.5turn"
  : V extends `${string}${"ms" | "s"}`
    ? "0.5s, 120ms"
    : V extends `${string}%`
      ? "50%, 12.5%"
      : "1rem, 0.5rem";

/**
 * A value a constructor is given as text, held as a key holds it: a hex color of three, four,
 * six or eight digits, and a number as JavaScript prints it. A composed value, a number and a
 * keyword pass.
 */
export type Printed<Where extends string, V> = V extends `#${infer Digits}`
  ? Hex<Digits> extends true
    ? unknown
    : Wrong<`${Where}: "${V}" is no hex color: #rgb, #rgba, #rrggbb or #rrggbbaa`>
  : V extends string
    ? string extends V
      ? unknown
      : [Uncanonical<V>] extends [never]
        ? unknown
        : Uncanonical<V> extends "long"
          ? Wrong<`${Where} has a value of more than 256 characters: the types read no more`>
          : Wrong<`${Where}: "${V}" is not a number as JavaScript prints it: write ${Example<V>}`>
    : unknown;

// The texts inside a value: each member of a union, each item of a list and each field of a
// record, down to a composed value, which a constructor made and so held already. Read as one
// union of fields and not a record of them: a mapped type a field was a third of the check.
type Texts<V> = V extends string
  ? V
  : V extends { readonly "~Reads": unknown }
    ? never
    : V extends ReadonlyArray<infer I>
      ? Texts<I>
      : V extends object
        ? Texts<V[keyof V]>
        : never;

// The sentences `Printed` gives them.
type Misprints<Where extends string, T> = T extends string
  ? Printed<Where, T> extends infer P extends Wrong<string>
    ? P
    : never
  : never;

/**
 * Every text a constructor is given inside a list or a record, held as `Printed` holds one, and
 * a union member by member: `unknown` where each is printed, and the first sentence otherwise.
 */
export type PrintedIn<Where extends string, V> = [Misprints<Where, Texts<V>>] extends [never]
  ? unknown
  : Misprints<Where, Texts<V>>;
