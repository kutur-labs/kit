/**
 * The faces of a font family: `@font-face`.
 *
 * ```ts
 * // fonts.css.ts
 * export const inter = FontFace.family(
 *   FontFace.make({
 *     sources: [FontFace.source(Css.url("/fonts/inter.woff2"), { format: "woff2" })],
 *     weight: [100, 900],
 *     display: "swap",
 *   }),
 *   FontFace.make({
 *     sources: [FontFace.source(Css.url("/fonts/inter-italic.woff2"), { format: "woff2" })],
 *     weight: [100, 900],
 *     style: "italic",
 *     display: "swap",
 *   }),
 * )
 *
 * export const body = Look.make({ fontFamily: Css.fontStack(inter, "system-ui", "sans-serif") })
 * ```
 *
 * A family is a value of `fontFamily`, alone or first in `Css.fontStack`. It is named by its
 * faces, so no author names it and two families never share a name; a build gives it a short
 * one. The stylesheet has its `@font-face` rules where a class reads the family, and a family
 * no look reads is in no stylesheet, so its files are never asked for.
 *
 * A style module imports this module.
 *
 * @since 0.1.0
 */

import type { In, List, Str, Value } from "./Css.ts";
import type {
  Checked as CheckedNumber,
  CompareHex,
  Hex,
  Longer,
  OutOfRange,
  OutOfRangeText,
  Plain,
} from "./internal/decimal.ts";
import type { OpenTypeTag } from "./internal/ident.ts";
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
  percentOf,
  refuse,
} from "./internal/rule.ts";
import { longhand } from "./internal/table.ts";
import { finite, listOf, quoted, read, type Loose, type Tree } from "./internal/value.ts";

const formats = ["woff2", "woff", "opentype", "truetype", "collection", "svg"] as const;

const displays = ["auto", "block", "swap", "fallback", "optional"] as const;

/**
 * The format of a font's file, as `format()` names it.
 *
 * @since 0.1.0
 * @category models
 */
export type Format = (typeof formats)[number];

declare const SourceId: unique symbol;

declare const FaceId: unique symbol;

declare const FamilyId: unique symbol;

/**
 * Where a face's font comes from: a file, or a font the device has. Opaque.
 *
 * @since 0.1.0
 * @category models
 */
export interface Source {
  readonly [SourceId]: true;
}

/**
 * One face of a family. Opaque: `family` reads it.
 *
 * @since 0.1.0
 * @category models
 */
export interface Face {
  readonly [FaceId]: true;
}

/**
 * A family: a value of `fontFamily`, and a member of `Css.fontStack`.
 *
 * @since 0.1.0
 * @category models
 */
export type Family = Value<"fontFamily", never> & { readonly [FamilyId]: true };

const sourceKey = "~strict-css/FontFace/source";

const faceKey = "~strict-css/FontFace/face";

interface HeldSource {
  readonly [sourceKey]: Tree;
}

interface HeldFace {
  readonly [faceKey]: ReadonlyArray<readonly [descriptor: string, value: Tree]>;
}

const techs = [
  "features-opentype",
  "features-aat",
  "features-graphite",
  "color-COLRv0",
  "color-COLRv1",
  "color-SVG",
  "color-sbix",
  "color-CBDT",
  "variations",
  "palettes",
] as const;

/**
 * A technology a font's file needs, as `tech()` names it.
 *
 * @since 0.1.0
 * @category models
 */
export type Tech = (typeof techs)[number];

/**
 * What a source says of its file beside its address.
 *
 * - `format`: where the address does not say it. A browser skips a source whose format it
 *   cannot read without asking for the file.
 * - `tech`: the technologies the file needs. A browser skips a source that needs one it lacks.
 *
 * Every engine asks for a file in `woff2`, `woff`, `opentype` and `truetype`, and for one that
 * needs `features-opentype`, `features-aat`, `color-COLRv0`, `variations` or `palettes`. Of the
 * rest, Chromium alone asks for `collection` and `color-CBDT`, WebKit alone for `svg`, Firefox
 * alone for `features-graphite`; two engines for `color-COLRv1`, `color-SVG` and `color-sbix`.
 * The build's `engines` holds a source to them. No engine asks for `embedded-opentype` or
 * `incremental`, and neither is taken.
 *
 * @since 0.1.0
 * @category models
 */
export interface SourceOptions {
  readonly format?: Format | undefined;
  readonly tech?: readonly [Tech, ...ReadonlyArray<Tech>] | undefined;
}

// A format or a technology, held to the engines that ask for a file that says it.
const saidOf = <const W extends string>(
  where: string,
  given: Loose,
  known: ReadonlyArray<W>,
  as: "format" | "tech",
): W => {
  const one = oneOf(where, given, known);

  heldTo(
    where,
    as === "format" ? `@font-face|src|format("${one}")` : `@font-face|src|tech(${one})`,
  );

  return one;
};

/**
 * A font's file, and what it needs: `url("/a.woff2") format("woff2") tech(variations)`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const source = (file: In["url"], options: SourceOptions = {}): Source => {
  const where = "FontFace.source";
  const at = read(where, { kinds: ["url"], words: [] }, file);
  const given = optionsOf(where, options);

  onlyOptions(where, given, ["format", "tech"]);

  const tech = given["tech"] === undefined ? [] : listOf(given["tech"]);

  if (given["tech"] !== undefined && tech.length === 0) {
    refuse(`${where}: tech`, shown(given["tech"]), "It takes a list of one technology or more.");
  }

  const held: HeldSource = Object.freeze({
    [sourceKey]: [
      ...at.tree,
      ...(given["format"] === undefined
        ? []
        : [` format("${saidOf(`${where}: format`, given["format"], formats, "format")}")`]),
      ...(tech.length === 0
        ? []
        : [` tech(${tech.map((one) => saidOf(`${where}: tech`, one, techs, "tech")).join(",")})`]),
    ],
  });

  // SAFETY: a source is opaque: `make` reads it back by its key.
  return held as never;
};

/**
 * A font the device has, by its full name or its PostScript name: `local("Inter")`. Written
 * before a file, the file is not asked for where the font is installed.
 *
 * @since 0.1.0
 * @category constructors
 */
export const local = <const N extends string>(
  name: N &
    (string extends N
      ? Wrong<"a font's name is written out: this one was widened to string">
      : unknown) &
    (N extends "" ? Wrong<"a font's name is not empty"> : unknown),
): Source => {
  if (!Predicate.isString(name) || name === "") {
    refuse("FontFace.local", shown(name), "It takes the name of a font.");
  }

  const held: HeldSource = Object.freeze({ [sourceKey]: [`local(${quoted(name)})`] });

  // SAFETY: as `source`.
  return held as never;
};

const stretches = [
  "normal",
  "ultra-condensed",
  "extra-condensed",
  "condensed",
  "semi-condensed",
  "semi-expanded",
  "expanded",
  "extra-expanded",
  "ultra-expanded",
] as const;

/**
 * A weight a face holds: a number from 1 to 1000, `"normal"` (400) or `"bold"` (700).
 *
 * @since 0.1.0
 * @category models
 */
export type Weight = number | "normal" | "bold";

/**
 * A width a face holds: a percentage of the normal width, 0% or more, or its keyword.
 *
 * @since 0.1.0
 * @category models
 */
export type Stretch = `${number}%` | (typeof stretches)[number];

/**
 * What a face is made of.
 *
 * - `sources`: where the font comes from, the first a browser can read first.
 * - `weight`: the weight the file holds, or the two ends of a variable font's: `[100, 900]`.
 *   `"auto"` is the weights of the file itself (Chromium alone reads it); a range with a keyword
 *   at an end, Firefox alone.
 * - `style`: `"normal"`, `"italic"`, `"oblique"`, a slant (`Css.oblique("12deg")`), or the two
 *   ends of a variable font's slant: `["-12deg", "0deg"]`. `"auto"`: Chromium alone.
 * - `stretch`: the width the file holds, or the two ends of a variable font's. `"auto"`:
 *   Chromium alone; a range of keywords, Firefox alone.
 * - `display`: what is drawn while the file loads.
 * - `unicodeRange`: the characters the file holds, as `"U+0000-00FF"`, `"U+0131"`, `"U+4??"`, up
 *   to U+10FFFF.
 * - `sizeAdjust`: a percentage. `ascentOverride`, `descentOverride`, `lineGapOverride`: a
 *   percentage or `"normal"`. The metrics a fallback is matched with.
 * - `featureSettings`: the OpenType features the face draws with, made by `Css.feature`.
 * - `variationSettings`: the variable axes, made by `Css.axis`. Chromium and Firefox read it.
 * - `languageOverride`: the OpenType language system, made by `Css.str`. Firefox reads it.
 *
 * Ranges are read in either order, as a browser reads them.
 *
 * @since 0.1.0
 * @category models
 */
export interface Options {
  readonly sources: readonly [Source, ...ReadonlyArray<Source>];
  readonly weight?: "auto" | Weight | readonly [from: Weight, to: Weight] | undefined;
  readonly style?:
    | "auto"
    | "normal"
    | "italic"
    | "oblique"
    | Value<"slant", never>
    | readonly [from: `${number}deg`, to: `${number}deg`]
    | undefined;
  readonly stretch?: "auto" | Stretch | readonly [from: Stretch, to: Stretch] | undefined;
  readonly display?: (typeof displays)[number] | undefined;
  readonly unicodeRange?: readonly [string, ...ReadonlyArray<string>] | undefined;
  readonly sizeAdjust?: `${number}%` | undefined;
  readonly ascentOverride?: "normal" | `${number}%` | undefined;
  readonly descentOverride?: "normal" | `${number}%` | undefined;
  readonly lineGapOverride?: "normal" | `${number}%` | undefined;
  readonly featureSettings?:
    | "normal"
    | Value<"feature", never>
    | List<In["feature"], never>
    | undefined;
  readonly variationSettings?:
    | "normal"
    | Value<"axis", never>
    | List<In["axis"], never>
    | undefined;
  readonly languageOverride?: "normal" | Str | undefined;
}

// What is wrong with one number of a face: a sentence's end, or never.
type WeightWrong<W> = W extends number
  ? OutOfRange<W, "1", "1000", false> extends infer S extends string
    ? [S] extends [never]
      ? never
      : `the weight ${S}: a weight is from 1 to 1000`
    : never
  : never;

type SlantWrong<A> = A extends `${infer D}deg`
  ? OutOfRangeText<D, "-90", "90"> extends infer S extends string
    ? [S] extends [never]
      ? never
      : `the slant ${S}: a slant is from -90deg to 90deg`
    : never
  : never;

type PercentWrong<P> = P extends `-${string}%`
  ? `the percentage "${P}" is below 0: it is 0% or more`
  : P extends `${infer T}%`
    ? string extends T
      ? never
      : Plain<T> extends true
        ? never
        : `"${P}" is no percentage as JavaScript prints its number`
    : never;

// One value or each end of a range.
type Ends<V> = V extends readonly [infer A, infer B] ? A | B : V;

// A range with a keyword at an end, where a range of numbers is what every engine reads.
type CharactersWrong<R> = R extends `${"U" | "u"}+${infer Body}`
  ? Body extends `${infer From}-${infer To}`
    ? Hex<From> extends true
      ? Hex<To> extends true
        ? CompareHex<From, To> extends 1
          ? `"${R}" falls: a range is its lower end first`
          : CompareHex<To, "10ffff"> extends 1
            ? `"${R}" ends past U+10FFFF, the last character`
            : never
        : `"${R}" is no range: U+ and one to six hexadecimal digits at each end`
      : `"${R}" is no range: U+ and one to six hexadecimal digits at each end`
    : Body extends `${infer Digits}?${infer Marks}`
      ? Marks extends `${"?" | ""}${"?" | ""}${"?" | ""}${"?" | ""}${"?" | ""}`
        ? (Digits extends "" ? true : Hex<Digits>) extends true
          ? Longer<`${Digits}?${Marks}`, "abcdef"> extends 1
            ? `"${R}" is no range: six characters at most after U+`
            : Longer<`${Digits}?${Marks}`, "abcdef"> extends 0
              ? Lowercase<Digits> extends `0${string}` | `10${string}`
                ? never
                : `"${R}" ends past U+10FFFF, the last character`
              : never
          : `"${R}" is no range: the digits come before the question marks`
        : `"${R}" is no range: the question marks end it`
      : Hex<Body> extends true
        ? CompareHex<Body, "10ffff"> extends 1
          ? `"${R}" is past U+10FFFF, the last character`
          : never
        : `"${R}" is no range: U+ and one to six hexadecimal digits`
  : R extends string
    ? string extends R
      ? "a range of characters is written out: a text widened to string is read by no check"
      : `"${R}" is no range: it starts with U+`
    : never;

type Sentence<S> = [S] extends [never] ? unknown : Wrong<S & string>;

// The OpenType language system of a face, as an engine keeps it.
type TagWrong<T extends string> =
  OpenTypeTag<T> extends true
    ? unknown
    : Wrong<`"languageOverride" takes an OpenType tag: Css.str of 1 to 4 characters of printable ASCII, with no quote or backslash, as Css.str("TRK")`>;

/**
 * What `make` says of a face's options: a sentence in place of one that is wrong.
 *
 * @since 0.1.0
 * @category models
 */
export type Checked<O> = {
  readonly [K in keyof O]: K extends "weight"
    ? Sentence<WeightWrong<Ends<O[K]>>>
    : K extends "style"
      ? Sentence<SlantWrong<Ends<O[K]>>>
      : K extends
            | "stretch"
            | "sizeAdjust"
            | "ascentOverride"
            | "descentOverride"
            | "lineGapOverride"
        ? Sentence<PercentWrong<Ends<O[K]>>>
        : K extends "unicodeRange"
          ? O[K] extends ReadonlyArray<infer R>
            ? Sentence<CharactersWrong<R>>
            : unknown
          : K extends "languageOverride"
            ? O[K] extends { readonly "~Text": infer T extends string }
              ? TagWrong<T>
              : unknown
            : K extends keyof Options
              ? IsUnion<O[K]> extends true
                ? Wrong<`"${K}" is one of several values: an option is one literal`>
                : unknown
              : Wrong<`"${K & string}" is no option of a face`>;
};

// What a face says of its family: its weight, style, stretch and characters. Two faces that say
// the same are one face twice.
type Says<O> = [
  O extends { readonly weight: infer W } ? W : "normal",
  O extends { readonly style: infer S } ? S : "normal",
  O extends { readonly stretch: infer T } ? T : "normal",
  O extends { readonly unicodeRange: infer R } ? R : "all",
];

declare const SaysId: unique symbol;

/**
 * A face, and what it says of its family in the types: `family` refuses two faces that say the
 * same.
 *
 * @since 0.1.0
 * @category models
 */
export interface Said<out S> extends Face {
  readonly [SaysId]: S;
}

const known = [
  "sources",
  "weight",
  "style",
  "stretch",
  "display",
  "unicodeRange",
  "sizeAdjust",
  "ascentOverride",
  "descentOverride",
  "lineGapOverride",
  "featureSettings",
  "variationSettings",
  "languageOverride",
];

// A number written as a stylesheet has it, held to a range.
const numberIn = (where: string, given: Loose, low: number, high: number, says: string): string => {
  if (!Predicate.isNumber(given) || !(given >= low && given <= high) || /e/i.test(String(given))) {
    return refuse(where, shown(given), says);
  }

  return finite(where, given);
};

// One value, or the two ends of a range: `form` names the form the engines were asked about.
const ranged = (
  where: string,
  given: Loose,
  one: (part: Loose) => string,
  isWord: (text: string) => boolean,
  descriptor: string,
): string => {
  if (!Array.isArray(given)) return one(given);

  const ends = listOf(given).map(one);

  if (ends.length !== 2) return refuse(where, shown(given), "A range is its two ends.");

  if (ends.some(isWord))
    heldTo(
      where,
      `@font-face|${descriptor}|${descriptor === "font-weight" ? "bold 900" : "condensed expanded"}`,
    );

  return ends.join(" ");
};

const weightOf = (where: string, given: Loose): string => {
  if (given === "auto") {
    heldTo(where, "@font-face|font-weight|auto");

    return given;
  }

  return ranged(
    where,
    given,
    (part) =>
      part === "normal" || part === "bold"
        ? part
        : numberIn(where, part, 1, 1000, 'It takes a number from 1 to 1000, "normal" or "bold".'),
    (text) => text === "normal" || text === "bold",
    "font-weight",
  );
};

const slantOf = (where: string, given: Loose): string => {
  const degrees = Predicate.isString(given)
    ? /^(-?(?:0|[1-9]\d*)(?:\.\d*[1-9])?)deg$/.exec(given)?.[1]
    : undefined;

  if (degrees === undefined || !(Math.abs(Number(degrees)) <= 90)) {
    return refuse(where, shown(given), "A slant is an angle from -90deg to 90deg.");
  }

  return `${degrees}deg`;
};

const styleOf = (where: string, given: Loose): string => {
  if (given === "auto") {
    heldTo(where, "@font-face|font-style|auto");

    return given;
  }

  if (Array.isArray(given)) {
    const ends = listOf(given);

    if (ends.length !== 2) return refuse(where, shown(given), "A range is its two ends.");

    return `oblique ${ends.map((end) => slantOf(where, end)).join(" ")}`;
  }

  if (Predicate.isString(given)) return oneOf(where, given, ["normal", "italic", "oblique"]);

  // SAFETY: `read` refuses what is no slant.
  const slant = read(where, { kinds: ["slant"], words: [] }, given as In["slant"]).tree;

  return slant.filter((piece) => Predicate.isString(piece)).join("");
};

const stretchOf = (where: string, given: Loose): string => {
  if (given === "auto") {
    heldTo(where, "@font-face|font-stretch|auto");

    return given;
  }

  return ranged(
    where,
    given,
    (part) =>
      Predicate.isString(part) && stretches.some((word) => word === part)
        ? part
        : percentOf(where, part),
    (text) => !text.endsWith("%"),
    "font-stretch",
  );
};

const overrideOf = (where: string, given: Loose): string =>
  given === "normal" ? given : percentOf(where, given);

// A value of one key of a look, read as that key reads it, less its keywords for every
// property, and with no token: a descriptor reads no custom property.
const keyed =
  (key: string) =>
  (where: string, given: Loose): string => {
    const spec = longhand(key);

    if (spec === undefined) return refuse(where, shown(given), "");

    // SAFETY: `read` refuses what is no value of the key.
    const value = read(
      where,
      { ...spec, words: ["normal"], engines: undefined, some: undefined },
      given as never,
    );

    if (value.reads.length > 0) {
      return refuse(where, "a value that reads a token", "A face reads no custom property.");
    }

    return value.tree.filter((piece) => Predicate.isString(piece)).join("");
  };

const srcOf = (where: string, given: Loose): Tree => {
  const sources = listOf(given);

  if (sources.length === 0) {
    refuse(where, "no source", "A face has a source: FontFace.source or FontFace.local.");
  }

  return sources.flatMap((each, index): Tree => {
    if (!Predicate.hasProperty(each, sourceKey) || !Array.isArray(each[sourceKey])) {
      return refuse(where, shown(each), "A source is made by FontFace.source or FontFace.local.");
    }

    // SAFETY: the key holds the tree `source` and `local` froze under it.
    return [...(index === 0 ? [] : [","]), ...(each[sourceKey] as Tree)];
  });
};

const hexOf = (text: string): number => Number.parseInt(text, 16);

// The characters a face holds: one, a range of them, or the ones that start alike, up to
// U+10FFFF and the lower end first: an engine drops the descriptor otherwise.
const charactersOf = (where: string, given: Loose): string => {
  const ranges = listOf(given);

  if (ranges.length === 0) refuse(where, shown(given), "It takes a list of one range or more.");

  const says =
    'A range is "U+0131", "U+0000-00FF" or "U+4??", up to U+10FFFF, the lower end first.';

  return ranges
    .map((given) => {
      const range = Predicate.isString(given) ? given : "";
      const [, from, to] = /^U\+([\dA-F]{1,6})(?:-([\dA-F]{1,6}))?$/i.exec(range) ?? [];
      const [, digits = "", marks = ""] = /^U\+([\dA-F]{0,5})(\?{1,6})$/i.exec(range) ?? [];
      const wild = marks.length > 0 && digits.length + marks.length <= 6;
      const low = wild ? hexOf(`${digits}${"0".repeat(marks.length)}`) : hexOf(from ?? "");
      const high = wild ? hexOf(`${digits}${"F".repeat(marks.length)}`) : hexOf(to ?? from ?? "");

      return (from !== undefined || wild) && low <= high && high <= 0x10_ff_ff
        ? range
        : refuse(where, shown(given), says);
    })
    .join(",");
};

// Each descriptor a face may have beside its sources, by the option that gives it.
const described: ReadonlyArray<
  readonly [option: string, descriptor: string, read: (where: string, given: Loose) => string]
> = [
  ["weight", "font-weight", weightOf],
  ["style", "font-style", styleOf],
  ["stretch", "font-stretch", stretchOf],
  ["display", "font-display", (where, given) => oneOf(where, given, displays)],
  ["unicodeRange", "unicode-range", charactersOf],
  ["sizeAdjust", "size-adjust", percentOf],
  ["ascentOverride", "ascent-override", overrideOf],
  ["descentOverride", "descent-override", overrideOf],
  ["lineGapOverride", "line-gap-override", overrideOf],
  ["featureSettings", "font-feature-settings", keyed("fontFeatureSettings")],
  [
    "variationSettings",
    "font-variation-settings",
    (where, given) => {
      heldTo(
        where,
        given === "normal"
          ? "@font-face|font-variation-settings|normal"
          : '@font-face|font-variation-settings|"wght" 400',
      );

      return keyed("fontVariationSettings")(where, given);
    },
  ],
  [
    "languageOverride",
    "font-language-override",
    (where, given) => {
      heldTo(
        where,
        given === "normal"
          ? "@font-face|font-language-override|normal"
          : '@font-face|font-language-override|"TRK"',
      );

      return keyed("fontLanguageOverride")(where, given);
    },
  ],
];

/**
 * One face: a file, and what of the family it draws.
 *
 * It throws `InvalidValue` for what the types refuse: no source, a weight outside 1 to 1000, a
 * slant outside -90deg to 90deg, a percentage below 0, a character range an engine drops, an
 * option a face does not have; and for a form fewer engines read than the build's `engines`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const make = <const O extends Options>(options: O & Checked<O>): Said<Says<O>> => {
  const where = "FontFace.make";
  const given = optionsOf(where, options);

  onlyOptions(where, given, known);

  const descriptors: ReadonlyArray<readonly [string, Tree]> = [
    ["src", srcOf(where, given["sources"])],
    ...described.flatMap(([option, descriptor, read]): ReadonlyArray<readonly [string, Tree]> =>
      given[option] === undefined
        ? []
        : [[descriptor, [read(`${where}: ${option}`, given[option])]]],
    ),
  ];

  const face: HeldFace = Object.freeze({ [faceKey]: Object.freeze(descriptors) });

  // SAFETY: a face is opaque: `family` reads it back by its key.
  return face as never;
};

// The faces of a family that say what an earlier one says, as a sentence, or never.
type Twice<Fs, Seen = never> = Fs extends readonly [infer F, ...infer Rest]
  ? F extends Said<infer S>
    ? Widened<S> extends true
      ? Twice<Rest, Seen>
      : [S] extends [Seen]
        ? "two faces say the same of the family (one weight, style, stretch and range of characters): a browser draws with the later one alone"
        : Twice<Rest, Seen | S>
    : Twice<Rest, Seen>
  : never;

// Whether what a face says was computed: checked by `Css.number`, or widened where a widened
// value is taken. The run alone knows what it is.
type Widened<S> = true extends {
  readonly [I in keyof S]: Ends<S[I]> extends CheckedNumber
    ? true
    : number extends Ends<S[I]>
      ? true
      : string extends Ends<S[I]>
        ? true
        : false;
}[keyof S & number]
  ? true
  : false;

/**
 * A family of faces: the value of `fontFamily` that draws with them.
 *
 * It throws `InvalidValue` for no face, for what is no face, and for two faces that say the same
 * of the family (one weight, one style, one stretch and one range of characters): a browser
 * would draw with the later one, and the earlier one's file would be dead text. The types refuse
 * the two faces where each was made with its options written out.
 *
 * @since 0.1.0
 * @category constructors
 */
export const family = <const Fs extends readonly [Face, ...ReadonlyArray<Face>]>(
  ...faces: Fs & ([Twice<Fs>] extends [never] ? unknown : Wrong<Twice<Fs> & string>)
): Family => {
  const where = "FontFace.family";

  if (faces.length === 0) refuse(where, "no face", "A family has a face: FontFace.make.");

  const seen = new Set<string>();

  const blocks = faces.map((face: Loose) => {
    if (!Predicate.hasProperty(face, faceKey) || !Array.isArray(face[faceKey])) {
      return refuse(where, shown(face), "A face is made by FontFace.make.");
    }

    // SAFETY: the key holds the descriptors `make` froze under it.
    const descriptors = face[faceKey] as HeldFace[typeof faceKey];

    const says = JSON.stringify(
      ["font-weight", "font-style", "font-stretch", "unicode-range"].map(
        (name) => descriptors.find(([descriptor]) => descriptor === name)?.[1],
      ),
    );

    if (seen.has(says)) {
      refuse(
        where,
        "two faces of one weight, style, stretch and range of characters",
        "A browser draws with the later one alone: give each face what it draws of the family.",
      );
    }

    seen.add(says);

    return block(
      "",
      descriptors.map(([property, value]) => ({ property, value })),
    );
  });

  // SAFETY: a family is the value `named` gives, which no other constructor makes: the brand is
  // the types' alone.
  return named("font-face", "fontFamily", blocks) as Family;
};
