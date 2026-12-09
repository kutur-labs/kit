// The data of an SVG path, held to its grammar when a style module runs. An engine drops
// `path()` whose data it cannot parse, which nothing reports. The grammar is SVG's: commands of
// one letter, each with its arguments once or more, numbers apart by spaces or one comma or
// nothing where a sign or a point starts the next. What no engine reads is refused: no engine
// reads a number that ends in its point, `M1. 2.` (test/browser/engines.test.ts).
//
// `PathData` below is the same grammar in the types, read 128 characters a step.

import { below } from "./baseline.ts";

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

// The data, how far it is read, and the numbers read so far, as written.
interface Scan {
  readonly data: string;
  at: number;
  readonly numbers: Array<string>;
}

const follows = (scan: Scan, pattern: RegExp): boolean => {
  pattern.lastIndex = scan.at;

  return pattern.test(scan.data);
};

const take = (scan: Scan, pattern: RegExp): boolean => {
  pattern.lastIndex = scan.at;

  const found = pattern.exec(scan.data);

  if (found === null) return false;

  if (pattern === numberAt) scan.numbers.push(found[0]);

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

/** The most characters of a path's data: the types read a path of this many and no more. */
export const longest = 32_768;

/**
 * What is wrong with the data of a path, or `undefined` for data an engine parses: it starts
 * with a move, and every command has the numbers it takes. Held to the build's baseline: past
 * one engine, to what Chromium and WebKit parse.
 */
export const pathProblem = (data: string): string | undefined => {
  if (data.length > longest) {
    return `It is at most ${longest} characters: the types read a path of that many.`;
  }

  const scan: Scan = { data, at: 0, numbers: [] };

  take(scan, spaceAt);

  if (!follows(scan, /[Mm]/y)) return "It starts with a move: M or m.";

  while (scan.at < data.length) {
    const problem = command(scan);

    if (problem !== undefined) return problem;

    take(scan, spaceAt);
  }

  if (numbersOf(data).some(over)) return large;

  const lost = scan.numbers.find((number) => !floats(number, false) || !floats(number, true));

  if (lost === undefined) return undefined;

  const kept = [
    floats(lost, false) ? "Chromium" : "",
    "Firefox",
    floats(lost, true) ? "WebKit" : "",
  ]
    .filter((engine) => engine !== "")
    .join(" and ")
    .replace(/ and (?=.* and )/, ", ");

  const few = below(kept);

  return few === undefined ? undefined : `${lost}: ${few}`;
};

const large =
  "A number of a path is below 1e308, in at most 308 digits before its point and with an exponent of at most 308: Firefox reads a number as a double and drops a path with a larger one.";

// --- The size of a number -----------------------------------------------------------------------
//
// Firefox reads a path's numbers as doubles, and drops the path where one is infinite. The rule
// below takes a number below 1e308 with at most 308 digits before its point and an exponent of
// at most 308, which Firefox reads in any spelling, and refuses the rest: a double holds up to
// 1.7976931348623157e308, and between the two what Firefox reads depends on how its arithmetic
// rounds the spelling. The types read the same numbers the same way (`Over` below), from their
// text: the digits of a number, its point, and an exponent after them, apart from what comes
// next by any other character, by a sign that follows no exponent, or by a second point.

/** The numbers of a path's data as text, with no sign: what `Over` reads in the types. */
const numbersOf = (data: string): ReadonlyArray<string> => {
  const found: Array<string> = [];
  let current = "";

  for (const char of data) {
    if (/\d/.test(char) || (char === "." && !/[.e]/.test(current))) current += char;
    else if ((char === "e" || char === "E") && current !== "") current += "e";
    else if ((char === "+" || char === "-") && current.endsWith("e")) current += char;
    else {
      found.push(current);
      current = char === "." ? "." : "";
    }
  }

  return [...found, current];
};

/**
 * Whether a number's text, unsigned, is one Firefox may drop: by the digits before its point
 * and its exponent.
 */
export const over = (text: string): boolean => {
  const [mantissa = "", exponent = ""] = text.split("e");
  const lead = (mantissa.split(".")[0] ?? "").replace(/^0+/, "");
  const power = exponent.startsWith("-") ? "" : exponent.replace(/^\+?0*/, "");
  const raised = power.length > 3 || (power.length === 3 && power > "308");

  return lead.length > 308 || raised || (lead !== "" && lead.length + Number(power) > 308);
};

// --- What Chromium and WebKit keep --------------------------------------------------------------
//
// Chromium and WebKit read a path's number in floats of 32 bits, a digit at a time, and drop the
// path where the number, or the integer before its point, is past the largest float, or where
// the exponent is past 38. Each sum and product rounds to a float, so where the limit falls
// depends on the spelling: `3.4028235e38` is kept and `340282340000000000000000000000000000000`
// is not. WebKit, as Playwright pins it, fuses a product into the sum of the integer's digits
// and rounds once. scripts/engine-path.ts held this to both engines with 3,000 numbers.

const largestFloat = 3.4028234663852886e38;

const finite = (value: number): boolean => value >= -largestFloat && value <= largestFloat;

/** Whether an engine that reads numbers in floats keeps this one: WebKit's where `fused`. */
export const floats = (text: string, fused: boolean): boolean => {
  const [, sign = "", whole = "", fraction = "", signed = "", exponent] =
    /^([+-]?)(\d*)(?:\.(\d+))?(?:[eE]([+-]?)(\d+))?$/.exec(text) ?? [];

  const float = Math.fround;
  let integer = 0;
  let multiplier = 1;

  for (let index = whole.length - 1; index >= 0; index -= 1) {
    const digit = Number(whole[index]);

    integer = fused
      ? float(integer + multiplier * digit)
      : float(integer + float(multiplier * digit));
    multiplier = float(multiplier * 10);
  }

  if (!finite(integer)) return false;

  let decimal = 0;
  let step = 1;

  for (const digit of fraction) {
    step = float(step * float(0.1));
    decimal = float(decimal + float(Number(digit) * step));
  }

  let number = float(integer + decimal) * (sign === "-" ? -1 : 1);

  if (exponent !== undefined) {
    let power = 0;

    for (const digit of exponent) power = float(float(power * 10) + Number(digit));

    if (signed !== "-" && power > 38) return false;

    if (power !== 0) number = float(number * float(Number(`1e${signed}${power}`)));
  }

  return finite(number);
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

// Eight characters through the machine.
type Step8<
  S extends string,
  D extends string,
> = D extends `${infer A}${infer B}${infer C}${infer E}${infer F}${infer G}${infer H}${infer I}`
  ? Step<Step<Step<Step<Step<Step<Step<Step<S, A>, B>, C>, E>, F>, G>, H>, I>
  : S;

// Up to 128 characters of the data through the machine, eight a step, and what is left.
// A step of `Read` is one call of this: a step of a type that calls itself in its result counts
// toward a limit of a thousand, and one that is the condition of another counts once.
type Chunk<
  D extends string,
  S extends string,
  K extends ReadonlyArray<unknown> = [],
> = K["length"] extends 16
  ? readonly [S, D]
  : S extends "!"
    ? readonly ["!", ""]
    : D extends `${infer A}${infer B}${infer C}${infer E}${infer F}${infer G}${infer H}${infer I}${infer R}`
      ? Chunk<R, Step8<S, `${A}${B}${C}${E}${F}${G}${H}${I}`>, readonly [...K, unknown]>
      : readonly [Each<D, S>, ""];

type Each<D extends string, S extends string> = D extends `${infer A}${infer R}`
  ? Each<R, Step<S, A>>
  : S;

type Read<D extends string, S extends string> = S extends "!"
  ? false
  : D extends ""
    ? Ends<S>
    : Chunk<D, S> extends readonly [infer Next extends string, infer Rest extends string]
      ? Read<Rest, Next>
      : false;

// The numbers, as `numbersOf` reads them: the state is the text of the number being read, or
// `"!"` once one is larger than the rule takes. A second point starts a number.
type NumberStep<S extends string, Ch extends string> = S extends "!"
  ? "!"
  : Ch extends Digit
    ? `${S}${Ch}`
    : Ch extends "."
      ? S extends `${string}${"." | "e"}${string}`
        ? Over<S> extends true
          ? "!"
          : "."
        : `${S}.`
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

// Each step is bound before the next: written nested, a step that reads a number's size is
// instantiated inside seven others, past the compiler's depth.
type NumberStep8<
  S extends string,
  D extends string,
> = D extends `${infer A}${infer B}${infer C}${infer E}${infer F}${infer G}${infer H}${infer I}`
  ? NumberStep<S, A> extends infer S1 extends string
    ? NumberStep<S1, B> extends infer S2 extends string
      ? NumberStep<S2, C> extends infer S3 extends string
        ? NumberStep<S3, E> extends infer S4 extends string
          ? NumberStep<S4, F> extends infer S5 extends string
            ? NumberStep<S5, G> extends infer S6 extends string
              ? NumberStep<S6, H> extends infer S7 extends string
                ? NumberStep<S7, I>
                : never
              : never
            : never
          : never
        : never
      : never
    : never
  : S;

type NumberChunk<
  D extends string,
  S extends string,
  K extends ReadonlyArray<unknown> = [],
> = K["length"] extends 16
  ? readonly [S, D]
  : S extends "!"
    ? readonly ["!", ""]
    : D extends `${infer A}${infer B}${infer C}${infer E}${infer F}${infer G}${infer H}${infer I}${infer R}`
      ? NumberChunk<R, NumberStep8<S, `${A}${B}${C}${E}${F}${G}${H}${I}`>, readonly [...K, unknown]>
      : readonly [NumberEach<D, S>, ""];

type NumberEach<D extends string, S extends string> = D extends `${infer A}${infer R}`
  ? NumberEach<R, NumberStep<S, A>>
  : S;

type Large<D extends string, S extends string> = S extends "!"
  ? true
  : D extends ""
    ? Over<S>
    : NumberChunk<D, S> extends readonly [infer Next extends string, infer Rest extends string]
      ? Large<Rest, Next>
      : true;

type NoLead<S extends string> = S extends `0${infer R}` ? NoLead<R> : S;

// Zeros as text, by the digits of a count of at most 308: no list is built, and nothing is
// computed where the module is checked.
type Z10 = "0000000000";

type Z100 = `${Z10}${Z10}${Z10}${Z10}${Z10}${Z10}${Z10}${Z10}${Z10}${Z10}`;

interface Hundreds {
  readonly "0": "";
  readonly "1": Z100;
  readonly "2": `${Z100}${Z100}`;
  readonly "3": `${Z100}${Z100}${Z100}`;
}

interface Tens {
  readonly "0": "";
  readonly "1": Z10;
  readonly "2": `${Z10}${Z10}`;
  readonly "3": `${Z10}${Z10}${Z10}`;
  readonly "4": `${Z10}${Z10}${Z10}${Z10}`;
  readonly "5": `${Z10}${Z10}${Z10}${Z10}${Z10}`;
  readonly "6": `${Z10}${Z10}${Z10}${Z10}${Z10}${Z10}`;
  readonly "7": `${Z10}${Z10}${Z10}${Z10}${Z10}${Z10}${Z10}`;
  readonly "8": `${Z10}${Z10}${Z10}${Z10}${Z10}${Z10}${Z10}${Z10}`;
  readonly "9": `${Z10}${Z10}${Z10}${Z10}${Z10}${Z10}${Z10}${Z10}${Z10}`;
}

interface Units {
  readonly "0": "";
  readonly "1": "0";
  readonly "2": "00";
  readonly "3": "000";
  readonly "4": "0000";
  readonly "5": "00000";
  readonly "6": "000000";
  readonly "7": "0000000";
  readonly "8": "00000000";
  readonly "9": "000000000";
}

type Zeros<P extends string> =
  P extends `${infer H extends keyof Hundreds}${infer T extends Digit}${infer U extends Digit}`
    ? `${Hundreds[H]}${Tens[T]}${Units[U]}`
    : P extends `${infer T extends Digit}${infer U extends Digit}`
      ? `${Tens[T]}${Units[U]}`
      : P extends Digit
        ? Units[P]
        : "";

// Whether a text has 309 characters or more: the digits of a number of 1e308 or more.
type Wide<S extends string> =
  Eights<S> extends `${string}${string}${string}${string}${string}${infer _More}` ? true : false;

// A number's text, as `over` reads it: the digits before its point, and its exponent.
type Over<T extends string> = T extends `${infer M}e${infer X}`
  ? OverAt<M, X extends `-${string}` ? "" : NoLead<X extends `+${infer P}` ? P : X>>
  : OverAt<T, "">;

// An exponent of four digits or more, or of three above 308, is past any double. Each digit is
// read on its own: a pattern of digits written as a union is a union of every number it spells.
// A run of `${string}` takes a character each where an `infer` ends it, and any text where
// nothing does.
type OverAt<
  M extends string,
  P extends string,
> = P extends `${string}${string}${string}${string}${infer _More}`
  ? true
  : P extends `${infer A}${infer B}${infer C}`
    ? C extends ""
      ? Within<M, P>
      : A extends "4" | "5" | "6" | "7" | "8" | "9"
        ? true
        : A extends "3"
          ? B extends "0"
            ? C extends "9"
              ? true
              : Within<M, P>
            : true
          : Within<M, P>
    : Within<M, P>;

// Whether the digits before the point, and the zeros the exponent adds, are 309 or more.
type Within<M extends string, P extends string> =
  LeadOf<M> extends infer Lead extends string
    ? Lead extends ""
      ? false
      : Wide<`${Lead}${Zeros<P>}`>
    : false;

// The digits before a number's point, with no zero first.
type LeadOf<M extends string> = M extends `${infer W}.${string}` ? NoLead<W> : NoLead<M>;

// Whether a text is longer than a path's data may be: past `longest`, 128 characters a step.
type Longer<S extends string, K extends ReadonlyArray<unknown> = []> = K["length"] extends 256
  ? S extends ""
    ? false
    : true
  : Skip<S> extends infer R extends string
    ? R extends S
      ? false
      : Longer<R, readonly [...K, unknown]>
    : false;

// A text less its first 128 characters, or itself where it has fewer.
type Skip<S extends string, K extends ReadonlyArray<unknown> = []> = K["length"] extends 16
  ? S
  : S extends `${string}${string}${string}${string}${string}${string}${string}${string}${infer R}`
    ? Skip<R, readonly [...K, unknown]>
    : K extends []
      ? S
      : "";

/**
 * `true` where `D` is the data of a path as `pathProblem` reads it at the baseline of one
 * engine, `"long"` for data longer than `longest`, and `"large"` for a number Firefox may drop:
 * the types and the run take the same paths.
 */
export type PathData<D extends string> =
  Longer<D> extends true
    ? "long"
    : Read<D, "start"> extends true
      ? Large<Sized<D>, ""> extends true
        ? "large"
        : true
      : false;

// The data where a number in it may be one Firefox drops, or `""`: one with an exponent, or one
// of 304 characters or more, of which a number of 309 digits needs more. Most data has neither,
// and is not read a second time.
type Sized<D extends string> = D extends `${string}${"e" | "E"}${string}`
  ? D
  : Eights<D> extends string
    ? D
    : "";

// A text less 38 times eight characters, or `false` where it has fewer.
type Eights<S extends string, K extends ReadonlyArray<unknown> = []> = K["length"] extends 38
  ? S
  : S extends `${string}${string}${string}${string}${string}${string}${string}${string}${infer R}`
    ? Eights<R, readonly [...K, unknown]>
    : false;
