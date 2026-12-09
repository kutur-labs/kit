// The data of an SVG path, held to its grammar when a style module runs. An engine drops
// `path()` whose data it cannot parse, which nothing reports. The grammar is SVG's: commands of
// one letter, each with its arguments once or more, numbers apart by spaces or one comma or
// nothing where a sign or a point starts the next. What one engine alone lets by is refused: a
// path is held to what every engine reads (test/browser/engines.test.ts): no engine reads a
// number that ends in its point, `M1. 2.`.
//
// `PathData` below is the same grammar in the types, read eight characters a step.

import type { CompareNumber } from "./decimal.ts";

const numberAt = /[+-]?(?:\d+(?:\.\d+)?|\.\d+)(?:[eE][+-]?\d+)?/y;

const flagAt = /[01]/y;

const gapAt = /[\t\n\f\r ]*(?:,[\t\n\f\r ]*)?/y;

const spaceAt = /[\t\n\f\r ]*/y;

// A gap and the start of a number after it: the command's numbers are given again.
const againAt = /[\t\n\f\r ]*(?:,[\t\n\f\r ]*)?[+-]?(?:\d|\.\d)/y;

/** What a command takes each time, by its letter in lower case. */
interface Commands {
  readonly [letter: string]: ReadonlyArray<RegExp>;
}

const numbers = (count: number): ReadonlyArray<RegExp> =>
  Array.from({ length: count }, () => numberAt);

const commands: Commands = {
  m: numbers(2),
  l: numbers(2),
  h: numbers(1),
  v: numbers(1),
  c: numbers(6),
  s: numbers(4),
  q: numbers(4),
  t: numbers(2),
  // Two radii, a rotation, two flags of one digit each, and the point the arc ends at.
  a: [numberAt, numberAt, numberAt, flagAt, flagAt, numberAt, numberAt],
  z: [],
};

// The data and how far it is read.
interface Scan {
  readonly data: string;
  at: number;
}

const follows = (scan: Scan, pattern: RegExp): boolean => {
  pattern.lastIndex = scan.at;

  return pattern.test(scan.data);
};

const take = (scan: Scan, pattern: RegExp): boolean => {
  pattern.lastIndex = scan.at;

  const found = pattern.exec(scan.data);

  if (found === null) return false;

  scan.at += found[0].length;

  return true;
};

// The numbers of one command, once: a gap before each but the first after the letter.
const once = (scan: Scan, patterns: ReadonlyArray<RegExp>, first: boolean): boolean =>
  patterns.every((pattern, index) => {
    if (!(first && index === 0)) take(scan, gapAt);

    return take(scan, pattern);
  });

// One command with its numbers, as often as they are given: what is wrong with it, or
// `undefined`.
const command = (scan: Scan): string | undefined => {
  const letter = scan.data[scan.at] ?? "";
  const patterns = commands[letter.toLowerCase()];

  if (patterns === undefined) {
    return `${JSON.stringify(letter)} at ${scan.at} is no command of a path.`;
  }

  scan.at += 1;
  take(scan, spaceAt);

  let whole = once(scan, patterns, true);

  while (whole && patterns.length > 0 && follows(scan, againAt)) {
    whole = once(scan, patterns, false);
  }

  return whole
    ? undefined
    : `${letter} before ${scan.at} lacks a number: a command of a path takes its numbers in full, once or more.`;
};

/**
 * What is wrong with the data of a path, or `undefined` for data every engine parses: it starts
 * with a move, and every command has the numbers it takes.
 */
export const pathProblem = (data: string): string | undefined => {
  const scan: Scan = { data, at: 0 };

  take(scan, spaceAt);

  if (!follows(scan, /[Mm]/y)) return "It starts with a move: M or m.";

  while (scan.at < data.length) {
    const problem = command(scan);

    if (problem !== undefined) return problem;

    take(scan, spaceAt);
  }

  return numbersOf(data).some(over)
    ? "A number of a path is at most 3.4028234663852886e38, the largest float: Chromium and WebKit drop a path with a larger one."
    : undefined;
};

// --- The size of a number -----------------------------------------------------------------------
//
// Chromium and WebKit read a path's numbers as floats of 32 bits and drop the path where one is
// larger than the largest: `M0 0 L1e39 0`. The types read the same numbers the same way (`Over`
// below), from their text: the digits of a number, and an exponent after them, apart from what
// comes next by any other character or by a sign that follows no exponent.

// The digits of the largest float, 340282346638528859811704183484516925440, with no zero after.
const largest = "34028234663852885981170418348451692544";

/** The numbers of a path's data as text, with no sign: what `Over` reads in the types. */
const numbersOf = (data: string): ReadonlyArray<string> => {
  const found: Array<string> = [];
  let current = "";

  for (const char of data) {
    if (/[\d.]/.test(char)) current += char;
    else if ((char === "e" || char === "E") && current !== "") current += "e";
    else if ((char === "+" || char === "-") && current.endsWith("e")) current += char;
    else {
      found.push(current);
      current = "";
    }
  }

  return [...found, current];
};

// Whether a number's text is larger than the largest float: by where its first digit is, and
// then by its digits.
const over = (text: string): boolean => {
  const [mantissa = "", exponent = ""] = text.split("e");
  const [whole = "", fraction = ""] = mantissa.split(".");
  const lead = whole.replace(/^0+/, "");
  const zeros = lead === "" ? (/^0*/.exec(fraction)?.[0].length ?? 0) : 0;
  const digits = `${lead}${fraction}`.replace(/^0+/, "").replace(/0+$/, "");
  const power = /^[+-]?\d+$/.test(exponent) ? Number(exponent) : 0;
  const place = lead === "" ? power - zeros - 1 : lead.length - 1 + power;

  if (digits === "") return false;

  return place === 38 ? digits > largest : place > 38;
};

// --- The same grammar in the types --------------------------------------------------------------
//
// A machine of states, each a text: `${phase}|${command}|${index}`. It reads a character at a
// time and is `"!"` once the data can be no path. An exponent or a point that is not followed by
// what makes it one is no path either way: what is left is no number and no command.

type Digit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";

type Space = " " | "\t" | "\n" | "\f" | "\r";

type Letter = "m" | "l" | "h" | "v" | "c" | "s" | "q" | "t" | "a" | "z";

// The numbers each command takes, and the next index after each.
interface Arity {
  readonly m: "2";
  readonly l: "2";
  readonly h: "1";
  readonly v: "1";
  readonly c: "6";
  readonly s: "4";
  readonly q: "4";
  readonly t: "2";
  readonly a: "7";
}

interface Next {
  readonly "0": "1";
  readonly "1": "2";
  readonly "2": "3";
  readonly "3": "4";
  readonly "4": "5";
  readonly "5": "6";
  readonly "6": "7";
}

type Index = keyof Next;

type Numbered = keyof Arity;

// The command a letter starts, or `"!"`.
type Enter<Ch extends string> =
  Lowercase<Ch> extends infer L extends Letter
    ? L extends Numbered
      ? `first|${L}|0`
      : "zed"
    : "!";

// After the number at `I` of `C`: the gap before the next, or the set done.
type ArgDone<C extends Numbered, I extends Index> = Next[I] extends Arity[C]
  ? `done|${C}`
  : `gap|${C}|${Next[I]}`;

// The first character of the value at `I` of `C`: an arc's two flags are one digit, 0 or 1.
type Begin<C extends Numbered, I extends Index, Ch extends string> = C extends "a"
  ? I extends "3" | "4"
    ? Ch extends "0" | "1"
      ? ArgDone<C, I>
      : "!"
    : BeginNumber<C, I, Ch>
  : BeginNumber<C, I, Ch>;

type BeginNumber<C extends Numbered, I extends Index, Ch extends string> = Ch extends "+" | "-"
  ? `ns|${C}|${I}`
  : Ch extends Digit
    ? `ni|${C}|${I}`
    : Ch extends "."
      ? `nd|${C}|${I}`
      : "!";

// A character after a number that ends it: read again where the number is done.
type Ended<C extends Numbered, I extends Index, Ch extends string> = Step<ArgDone<C, I>, Ch>;

type Step<S extends string, Ch extends string> = S extends "!"
  ? "!"
  : S extends "start"
    ? Ch extends Space
      ? S
      : Ch extends "M" | "m"
        ? "first|m|0"
        : "!"
    : S extends "zed"
      ? Ch extends Space
        ? S
        : Enter<Ch>
      : S extends `${infer P}|${infer C extends Numbered}|${infer I extends Index}`
        ? P extends "first" | "comma"
          ? Ch extends Space
            ? S
            : Begin<C, I, Ch>
          : P extends "gap"
            ? Ch extends Space
              ? S
              : Ch extends ","
                ? `comma|${C}|${I}`
                : Begin<C, I, Ch>
            : P extends "ns"
              ? Ch extends Digit
                ? `ni|${C}|${I}`
                : Ch extends "."
                  ? `nd|${C}|${I}`
                  : "!"
              : P extends "nd" | "np"
                ? Ch extends Digit
                  ? `nf|${C}|${I}`
                  : "!"
                : P extends "ni"
                  ? Ch extends Digit
                    ? S
                    : Ch extends "."
                      ? `np|${C}|${I}`
                      : Ch extends "e" | "E"
                        ? `ne|${C}|${I}`
                        : Ended<C, I, Ch>
                  : P extends "nf"
                    ? Ch extends Digit
                      ? S
                      : Ch extends "e" | "E"
                        ? `ne|${C}|${I}`
                        : Ended<C, I, Ch>
                    : P extends "ne"
                      ? Ch extends "+" | "-"
                        ? `nes|${C}|${I}`
                        : Ch extends Digit
                          ? `nx|${C}|${I}`
                          : "!"
                      : P extends "nes"
                        ? Ch extends Digit
                          ? `nx|${C}|${I}`
                          : "!"
                        : P extends "nx"
                          ? Ch extends Digit
                            ? S
                            : Ended<C, I, Ch>
                          : "!"
        : S extends `${infer P}|${infer C extends Numbered}`
          ? P extends "done" | "donesp"
            ? Ch extends Space
              ? `donesp|${C}`
              : Ch extends ","
                ? `rep|${C}`
                : Ch extends "+" | "-" | "." | Digit
                  ? BeginNumber<C, "0", Ch>
                  : Enter<Ch>
            : P extends "rep"
              ? Ch extends Space
                ? S
                : BeginNumber<C, "0", Ch>
              : "!"
          : "!";

// Whether the data may end in this state: after a whole set of numbers, or after a close.
type Ends<S extends string> = S extends "zed" | `done|${string}` | `donesp|${string}`
  ? true
  : S extends `${"ni" | "nf" | "nx"}|${infer C extends Numbered}|${infer I extends Index}`
    ? ArgDone<C, I> extends `done|${string}`
      ? true
      : false
    : false;

type Read<D extends string, S extends string> = S extends "!"
  ? false
  : D extends `${infer A}${infer B}${infer C}${infer E}${infer F}${infer G}${infer H}${infer I}${infer R}`
    ? Read<R, Step<Step<Step<Step<Step<Step<Step<Step<S, A>, B>, C>, E>, F>, G>, H>, I>>
    : D extends `${infer A}${infer R}`
      ? Read<R, Step<S, A>>
      : Ends<S>;

// The numbers, as `numbersOf` reads them: the state is the text of the number being read, or
// `"!"` once one is larger than the largest float.
type NumberStep<S extends string, Ch extends string> = S extends "!"
  ? "!"
  : Ch extends Digit | "."
    ? `${S}${Ch}`
    : Ch extends "e" | "E"
      ? S extends ""
        ? Ended_<S>
        : `${S}e`
      : Ch extends "+" | "-"
        ? S extends `${string}e`
          ? `${S}${Ch}`
          : Ended_<S>
        : Ended_<S>;

type Ended_<S extends string> = Over<S> extends true ? "!" : "";

type Large<D extends string, S extends string> = S extends "!"
  ? true
  : D extends `${infer A}${infer B}${infer C}${infer E}${infer R}`
    ? NumberStep<S, A> extends infer S1 extends string
      ? NumberStep<S1, B> extends infer S2 extends string
        ? NumberStep<S2, C> extends infer S3 extends string
          ? NumberStep<S3, E> extends infer S4 extends string
            ? Large<R, S4>
            : never
          : never
        : never
      : never
    : D extends `${infer A}${infer R}`
      ? Large<R, NumberStep<S, A>>
      : Over<S>;

// A count of a text of digits, as a list as long: up to 999. An exponent of four digits or
// more is taken as larger than any.
type Tens<T extends ReadonlyArray<unknown>> = [
  ...T,
  ...T,
  ...T,
  ...T,
  ...T,
  ...T,
  ...T,
  ...T,
  ...T,
  ...T,
];

type Ones<
  N extends string,
  Acc extends ReadonlyArray<unknown> = [],
> = N extends `${infer D extends Digit}${infer R}` ? Ones<R, [...Tens<Acc>, ...DigitList[D]]> : Acc;

interface DigitList {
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

type Chars<
  S extends string,
  Acc extends ReadonlyArray<unknown> = [],
> = S extends `${string}${infer R}` ? Chars<R, [...Acc, 1]> : Acc;

type NoLead<S extends string> = S extends `0${infer R}` ? NoLead<R> : S;

type NoTrail<S extends string> = S extends `${infer R}0` ? NoTrail<R> : S;

type Zeros<S extends string> = S extends `0${infer R}` ? [1, ...Zeros<R>] : [];

// A number's text, as `over` reads it: the place of its first digit, then its digits.
type Over<T extends string> = T extends `${infer M}e${infer X}` ? OverAt<M, X> : OverAt<T, "">;

type OverAt<M extends string, X extends string> = (
  M extends `${infer W}.${infer F}` ? readonly [NoLead<W>, F] : readonly [NoLead<M>, ""]
) extends readonly [infer Lead extends string, infer F extends string]
  ? NoTrail<NoLead<`${Lead}${F}`>> extends infer Digits extends string
    ? Digits extends ""
      ? false
      : X extends `${"" | "+"}${Digit}${Digit}${Digit}${Digit}${string}`
        ? true
        : X extends `-${Digit}${Digit}${Digit}${Digit}${string}`
          ? false
          : Placed<
              Lead extends "" ? [] : Chars<Lead> extends [unknown, ...infer P] ? P : [],
              Lead extends "" ? [1, ...Zeros<F>] : [],
              X extends `${"" | "+"}${infer P extends string}`
                ? P extends `-${string}`
                  ? []
                  : Ones<P>
                : [],
              X extends `-${infer Nx extends string}` ? Ones<Nx> : [],
              Digits
            >
    : false
  : false;

// Above where the place is past 38, and at 38 where the digits are the larger.
type Placed<
  Up extends ReadonlyArray<unknown>,
  Down extends ReadonlyArray<unknown>,
  XUp extends ReadonlyArray<unknown>,
  XDown extends ReadonlyArray<unknown>,
  Digits extends string,
> = [...Up, ...XUp] extends infer A extends ReadonlyArray<unknown>
  ? [...Down, ...XDown, ...Ones<"38">] extends infer B extends ReadonlyArray<unknown>
    ? A extends [...B, unknown, ...Array<unknown>]
      ? true
      : B extends [...A, unknown, ...Array<unknown>]
        ? false
        : CompareNumber<Decimal<Digits>, "3.4028234663852885981170418348451692544"> extends 1
          ? true
          : false
    : false
  : false;

type Decimal<D extends string> = D extends `${infer First}${infer Rest}`
  ? Rest extends ""
    ? First
    : `${First}.${Rest}`
  : D;

/**
 * `true` where `D` is the data of a path as `pathProblem` reads it, for data written out: the
 * types and the run take the same paths.
 */
export type PathData<D extends string> =
  Read<D, "start"> extends true ? (Large<Sized<D>, ""> extends true ? false : true) : false;

// The data where a number in it may be larger than a float, or `""`: one with an exponent, or
// one of thirty-nine characters or more, which a number of thirty-nine digits needs. Most data
// has neither, and is not read a second time.
type Sized<D extends string> = D extends `${string}${"e" | "E"}${string}`
  ? D
  : Long<D> extends true
    ? D
    : "";

// Whether a text is thirty-nine characters or more.
type Long<S extends string, Read extends ReadonlyArray<unknown> = []> = Read["length"] extends 39
  ? true
  : S extends `${string}${infer R}`
    ? Long<R, readonly [...Read, unknown]>
    : false;
