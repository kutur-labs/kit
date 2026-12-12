/**
 * A counter style: `@counter-style`, the markers of a list and the text of a counter.
 *
 * ```ts
 * // lists.css.ts
 * export const dagger = CounterStyle.make({
 *   system: "cyclic",
 *   symbols: ["†", "‡"],
 *   suffix: " ",
 * })
 *
 * export const notes = Look.make({ listStyleType: dagger })
 * ```
 *
 * A style is a value of `listStyleType` and of `Css.counter`'s `style`. It is named by its
 * content; a build gives it a short name. The stylesheet has its rule where a class reads it.
 *
 * A style module imports this module.
 *
 * @since 0.1.0
 */

import type { In, Value } from "./Css.ts";
import type { CompareSigned, OutOfRange } from "./internal/decimal.ts";
import type { IsUnion, Wrong } from "./internal/wrong.ts";

import * as Predicate from "effect/Predicate";

import { shown } from "./internal/errors.ts";
import {
  block,
  heldTo,
  named,
  oneOf,
  onlyOptions,
  optionsOf,
  refuse,
  type Options as Options_,
} from "./internal/rule.ts";
import { finite, listOf, quoted, read, type Loose, type Tree } from "./internal/value.ts";

/**
 * A counter style: a value of `listStyleType`.
 *
 * @since 0.1.0
 * @category models
 */
export type CounterStyle = Value<"counterStyle", never>;

/**
 * A symbol of a counter style: text. An image is no symbol: no engine keeps one.
 *
 * @since 0.1.0
 * @category models
 */
export type Symbol = string;

type Symbols = readonly [Symbol, ...ReadonlyArray<Symbol>];

const speaks = ["auto", "bullets", "numbers", "words", "spell-out"] as const;

/** What every system takes beside its symbols. */
interface Shared {
  /** What is written before a negative number, or before and after it. Default `"-"`. */
  readonly negative?: string | readonly [before: string, after: string] | undefined;
  readonly prefix?: string | undefined;
  /** What is written after the marker. Default `". "`. */
  readonly suffix?: string | undefined;
  /**
   * The numbers the style writes, each range its two ends, the lower first: `"infinite"` for no
   * end. `"auto"` is every number the system writes.
   */
  readonly range?:
    | "auto"
    | readonly [
        readonly [from: number | "infinite", to: number | "infinite"],
        ...ReadonlyArray<readonly [from: number | "infinite", to: number | "infinite"]>,
      ]
    | undefined;
  /** The least length of a marker, and the symbol it is filled to it with: `[2, "0"]`. */
  readonly pad?: readonly [length: number, symbol: string] | undefined;
  /** The style that writes a number this one cannot. Default `decimal`. */
  readonly fallback?: In["counterStyle"] | In["ident"] | undefined;
  /**
   * How a screen reader reads the marker: a keyword, or as another style writes it. Chromium and
   * Firefox read it; `"spell-out"`, Chromium alone.
   */
  readonly speakAs?: (typeof speaks)[number] | In["counterStyle"] | In["ident"] | undefined;
}

/**
 * What a counter style is made of, by its system.
 *
 * - `cyclic`, `symbolic`: one symbol or more, repeated.
 * - `numeric`, `alphabetic`: two symbols or more, the digits of a number.
 * - `fixed`: a symbol for each number from `first` (default 1), and the fallback after them.
 * - `additive`: symbols with their weights, the heaviest first, as roman numerals are.
 * - `extends`: another style, with what is given here in place of its own. A style of CSS's own
 *   is named by `Css.ident("decimal")`.
 *
 * @since 0.1.0
 * @category models
 */
export type Options = Shared &
  (
    | { readonly system: "cyclic" | "symbolic"; readonly symbols: Symbols }
    | {
        readonly system: "numeric" | "alphabetic";
        readonly symbols: readonly [Symbol, Symbol, ...ReadonlyArray<Symbol>];
      }
    | { readonly system: "fixed"; readonly first?: number | undefined; readonly symbols: Symbols }
    | {
        readonly system: "additive";
        readonly additiveSymbols: readonly [
          readonly [weight: number, symbol: Symbol],
          ...ReadonlyArray<readonly [weight: number, symbol: Symbol]>,
        ];
      }
    | { readonly system: "extends"; readonly extends: In["counterStyle"] | In["ident"] }
  );

// What is wrong with a whole number of a style: a sentence's end, or never.
type WholeWrong<What extends string, N, Lo extends string> =
  OutOfRange<N, Lo, "", true> extends infer S extends string
    ? [S] extends [never]
      ? never
      : `${What}: ${S}${Lo extends "" ? "" : `, a whole number ${Lo} or more`}`
    : never;

type EndWrong<N> = N extends "infinite" ? never : WholeWrong<"a range's end", N, "">;

// Each range: its ends, the lower first.
type RangeWrong<R> = R extends readonly [infer From, infer To]
  ? [EndWrong<From> | EndWrong<To>] extends [never]
    ? [From, To] extends [number, number]
      ? number extends From | To
        ? never
        : CompareSigned<`${From & number}`, `${To & number}`> extends 1
          ? `the range ${From & number} to ${To & number} falls: a range is its lower end first`
          : never
      : never
    : EndWrong<From> | EndWrong<To>
  : never;

// Weights, each a whole number 0 or more, each lighter than the one before.
type WeightsWrong<Ps, Before = never> = Ps extends readonly [
  readonly [infer W, unknown],
  ...infer Rest,
]
  ? [WholeWrong<"a weight", W, "0">] extends [never]
    ? [Before] extends [never]
      ? WeightsWrong<Rest, W>
      : W extends number
        ? Before extends number
          ? number extends W | Before
            ? WeightsWrong<Rest, W>
            : CompareSigned<`${W}`, `${Before}`> extends -1
              ? WeightsWrong<Rest, W>
              : `the weight ${W} follows ${Before}: the weights fall, the heaviest symbol first`
          : never
        : never
    : WholeWrong<"a weight", W, "0">
  : never;

type Said<S> = [S] extends [never] ? unknown : Wrong<S & string>;

// The options a system takes.
type Own<S> = S extends "fixed"
  ? "symbols" | "first"
  : S extends "additive"
    ? "additiveSymbols"
    : S extends "extends"
      ? "extends"
      : "symbols";

/**
 * What `make` says of a style's options: a sentence in place of one that is wrong.
 *
 * @since 0.1.0
 * @category models
 */
export type Checked<O> = {
  readonly [K in keyof O]: K extends
    | keyof Shared
    | "system"
    | Own<O extends { readonly system: infer S } ? S : never>
    ? IsUnion<O[K]> extends true
      ? Wrong<`"${K & string}" is one of several values: an option is one literal`>
      : K extends "first"
        ? Said<WholeWrong<"the first number", O[K], "">>
        : K extends "range"
          ? O[K] extends ReadonlyArray<infer R>
            ? Said<RangeWrong<R>>
            : unknown
          : K extends "pad"
            ? O[K] extends readonly [infer N, unknown]
              ? Said<WholeWrong<"a pad's length", N, "0">>
              : unknown
            : K extends "additiveSymbols"
              ? Said<WeightsWrong<O[K]>>
              : unknown
    : Wrong<`"${K & string}" is no option of this system`>;
};

const systems = [
  "cyclic",
  "symbolic",
  "numeric",
  "alphabetic",
  "fixed",
  "additive",
  "extends",
] as const;

const shared = ["system", "negative", "prefix", "suffix", "range", "pad", "fallback", "speakAs"];

const where = "CounterStyle.make";

// An image is no symbol: no engine keeps one, as a symbol, a prefix or a suffix.
const symbolOf = (given: Loose): Tree =>
  Predicate.isString(given)
    ? [quoted(given)]
    : refuse(`${where}: a symbol`, shown(given), "A symbol is text.");

const textOf = (option: string, given: Loose): string =>
  Predicate.isString(given)
    ? quoted(given)
    : refuse(`${where}: ${option}`, shown(given), "It takes text.");

const wholeOf = (option: string, given: Loose, least: number): string =>
  Predicate.isNumber(given) &&
  Number.isInteger(given) &&
  given >= least &&
  !/e/i.test(String(given))
    ? finite(`${where}: ${option}`, given)
    : refuse(
        `${where}: ${option}`,
        shown(given),
        Number.isFinite(least)
          ? `It takes a whole number, ${least} or more.`
          : "It takes a whole number.",
      );

const styleOf = (option: string, given: Loose): Tree =>
  read(
    `${where}: ${option}`,
    { kinds: ["counterStyle", "ident"], words: [] },
    // SAFETY: `read` refuses what is no counter style.
    given as In["counterStyle"],
  ).tree;

const joined = (parts: ReadonlyArray<Tree>): Tree =>
  parts.flatMap((part, index) => [...(index === 0 ? [] : [" "]), ...part]);

type Descriptor = readonly [name: string, value: Tree];

// The options a system takes beside the ones every system does.
const own: Readonly<Record<(typeof systems)[number], ReadonlyArray<string>>> = {
  cyclic: ["symbols"],
  symbolic: ["symbols"],
  numeric: ["symbols"],
  alphabetic: ["symbols"],
  fixed: ["symbols", "first"],
  additive: ["additiveSymbols"],
  extends: ["extends"],
};

const systemOf = (system: (typeof systems)[number], given: Options_): Descriptor => {
  if (system === "extends")
    return ["system", ["extends ", ...styleOf("extends", given["extends"])]];

  return system === "fixed" && given["first"] !== undefined
    ? ["system", [`fixed ${wholeOf("first", given["first"], Number.NEGATIVE_INFINITY)}`]]
    : ["system", [system]];
};

// Symbols with their weights, the heaviest first.
const additiveOf = (given: Loose): Descriptor => {
  const pairs = listOf(given);

  if (pairs.length === 0) {
    refuse(
      `${where}: additiveSymbols`,
      shown(given),
      "It takes a list of [weight, symbol], one or more.",
    );
  }

  const weights = pairs.map((pair) => Number(wholeOf("additiveSymbols", listOf(pair)[0], 0)));

  if (weights.some((weight, index) => index > 0 && weight >= (weights[index - 1] ?? 0))) {
    refuse(
      `${where}: additiveSymbols`,
      shown(weights),
      "The weights fall: the heaviest symbol is first.",
    );
  }

  return [
    "additive-symbols",
    pairs.flatMap((pair, index): Tree => [
      ...(index === 0 ? [] : [","]),
      `${weights[index] ?? 0} `,
      ...symbolOf(listOf(pair)[1]),
    ]),
  ];
};

const symbolsOf = (system: (typeof systems)[number], given: Loose): Descriptor => {
  const symbols = listOf(given);
  const least = system === "numeric" || system === "alphabetic" ? 2 : 1;

  if (symbols.length < least) {
    refuse(
      `${where}: symbols`,
      shown(given),
      `The system ${system} takes ${least === 2 ? "two symbols" : "one symbol"} or more.`,
    );
  }

  return ["symbols", joined(symbols.map(symbolOf))];
};

const endOf = (part: Loose): string =>
  part === "infinite" ? part : wholeOf("range", part, Number.NEGATIVE_INFINITY);

const rangeOf = (given: Loose): Descriptor => {
  if (given === "auto") return ["range", ["auto"]];

  const ranges = listOf(given);

  if (ranges.length === 0) {
    refuse(`${where}: range`, shown(given), "It takes a list of [from, to], one or more.");
  }

  return [
    "range",
    [
      ranges
        .map((each) => {
          const ends = listOf(each);
          const low = endOf(ends[0]);
          const high = endOf(ends[1]);

          const lower = low === "infinite" ? Number.NEGATIVE_INFINITY : Number(low);
          const higher = high === "infinite" ? Number.POSITIVE_INFINITY : Number(high);

          if (ends.length !== 2 || lower > higher) {
            refuse(`${where}: range`, shown(each), "A range is its two ends, the lower first.");
          }

          return `${low} ${high}`;
        })
        .join(","),
    ],
  ];
};

const padOf = (given: Loose): Descriptor => {
  const pad = listOf(given);

  if (pad.length !== 2) refuse(`${where}: pad`, shown(given), "It takes [length, symbol].");

  return ["pad", [`${wholeOf("pad", pad[0], 0)} ${textOf("pad", pad[1])}`]];
};

const negativeOf = (given: Loose): Descriptor => [
  "negative",
  [
    listOf(given).length === 2
      ? listOf(given)
          .map((part) => textOf("negative", part))
          .join(" ")
      : textOf("negative", given),
  ],
];

const speakAsOf = (given: Loose): Descriptor => {
  const option = `${where}: speakAs`;

  const word = Predicate.isString(given) ? oneOf(option, given, speaks) : undefined;
  const said: Tree = word === undefined ? styleOf("speakAs", given) : [word];

  // Each keyword is held by the engines that keep it, and a counter style by those that keep
  // `speak-as: decimal`, the one the step asked (scripts/engines.json).
  heldTo(option, `@counter-style|speak-as|${word ?? "decimal"}`);

  return ["speak-as", said];
};

// What every system takes, each written by the option's own reader where it is given.
const sharedOf = (given: Options_): ReadonlyArray<Descriptor> => {
  const { negative, prefix, suffix, range, pad, fallback, speakAs } = given;

  return [
    ...(negative === undefined ? [] : [negativeOf(negative)]),
    ...(prefix === undefined ? [] : [["prefix", [textOf("prefix", prefix)]] as const]),
    ...(suffix === undefined ? [] : [["suffix", [textOf("suffix", suffix)]] as const]),
    ...(range === undefined ? [] : [rangeOf(range)]),
    ...(pad === undefined ? [] : [padOf(pad)]),
    ...(fallback === undefined ? [] : [["fallback", styleOf("fallback", fallback)] as const]),
    ...(speakAs === undefined ? [] : [speakAsOf(speakAs)]),
  ];
};

/**
 * A counter style.
 *
 * It throws `InvalidValue` for what the types refuse: a system that is none, a numeric or an
 * alphabetic system with one symbol, a symbol that is no text, a number that is no whole number,
 * additive weights that do not fall, a range whose ends are the wrong way round, an option the
 * system does not take; and for `speakAs` where the build's `engines` asks for more engines than
 * read it.
 *
 * @since 0.1.0
 * @category constructors
 */
export const make = <const O extends Options>(options: O & Checked<O>): CounterStyle => {
  const given = optionsOf(where, options);
  const system = oneOf(`${where}: system`, given["system"], systems);

  onlyOptions(where, given, [...shared, ...own[system]]);

  const descriptors: ReadonlyArray<Descriptor> = [
    systemOf(system, given),
    ...(system === "additive" ? [additiveOf(given["additiveSymbols"])] : []),
    ...(system === "additive" || system === "extends" ? [] : [symbolsOf(system, given["symbols"])]),
    ...sharedOf(given),
  ];

  return named("counter-style", "counterStyle", [
    block(
      "",
      descriptors.map(([property, value]) => ({ property, value })),
    ),
  ]);
};
