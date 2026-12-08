/**
 * The faces of a font family: `@font-face`.
 *
 * ```ts
 * // fonts.css.ts
 * export const inter = FontFace.family(
 *   FontFace.make({
 *     sources: [FontFace.source(Css.url("/fonts/inter.woff2"), "woff2")],
 *     weight: [100, 900],
 *     display: "swap",
 *   }),
 *   FontFace.make({
 *     sources: [FontFace.source(Css.url("/fonts/inter-italic.woff2"), "woff2")],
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

import type { In, Value } from "./Css.ts";
import type { Wrong } from "./internal/wrong.ts";

import * as Predicate from "effect/Predicate";

import { shown } from "./internal/errors.ts";
import { block, named, oneOf, onlyOptions, optionsOf, percentOf, refuse } from "./internal/rule.ts";
import { finite, listOf, quoted, read, type Loose, type Tree } from "./internal/value.ts";

const formats = [
  "woff2",
  "woff",
  "opentype",
  "truetype",
  "collection",
  "embedded-opentype",
  "svg",
] as const;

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
export type Family = Value<"fontFamily", never>;

const sourceKey = "~strict-css/FontFace/source";

const faceKey = "~strict-css/FontFace/face";

interface HeldSource {
  readonly [sourceKey]: Tree;
}

interface HeldFace {
  readonly [faceKey]: ReadonlyArray<readonly [descriptor: string, value: Tree]>;
}

/**
 * A font's file, and its format where the address does not say it: `url("/a.woff2")
 * format("woff2")`. A browser skips a source whose format it cannot read without asking for the
 * file.
 *
 * @since 0.1.0
 * @category constructors
 */
export const source = (file: In["url"], format?: Format): Source => {
  const at = read("FontFace.source", { kinds: ["url"], words: [] }, file);

  const held: HeldSource = Object.freeze({
    [sourceKey]: [
      ...at.tree,
      ...(format === undefined ? [] : [` format("${oneOf("FontFace.source", format, formats)}")`]),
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

/** A whole number of a font's weight: 1 to 1000. */
type Weight = number;

/**
 * What a face is made of.
 *
 * - `sources`: where the font comes from, the first a browser can read first.
 * - `weight`: the weight the file holds, or the two ends of a variable font's: `[100, 900]`.
 * - `style`: `"normal"`, `"italic"`, or the two ends of a variable font's slant in degrees:
 *   `[-12, 0]`.
 * - `stretch`: the width the file holds as a percentage, or the two ends of a variable font's.
 * - `display`: what is drawn while the file loads.
 * - `unicodeRange`: the characters the file holds, as `"U+0000-00FF"`, `"U+0131"`, `"U+4??"`.
 * - `sizeAdjust`, `ascentOverride`, `descentOverride`, `lineGapOverride`: the metrics a
 *   fallback is matched with, each a percentage.
 *
 * @since 0.1.0
 * @category models
 */
export interface Options {
  readonly sources: readonly [Source, ...ReadonlyArray<Source>];
  readonly weight?: Weight | readonly [from: Weight, to: Weight] | undefined;
  readonly style?: "normal" | "italic" | readonly [from: number, to: number] | undefined;
  readonly stretch?: `${number}%` | readonly [from: `${number}%`, to: `${number}%`] | undefined;
  readonly display?: (typeof displays)[number] | undefined;
  readonly unicodeRange?: readonly [string, ...ReadonlyArray<string>] | undefined;
  readonly sizeAdjust?: `${number}%` | undefined;
  readonly ascentOverride?: `${number}%` | undefined;
  readonly descentOverride?: `${number}%` | undefined;
  readonly lineGapOverride?: `${number}%` | undefined;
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
];

// One value, or the two ends of a range in their order.
const ranged = (
  where: string,
  given: Loose,
  one: (part: Loose) => string,
  amount: (text: string) => number,
): string => {
  if (!Array.isArray(given)) return one(given);

  const ends = listOf(given).map(one);
  const [from = "", to = ""] = ends;

  if (ends.length !== 2 || amount(from) > amount(to)) {
    return refuse(where, shown(given), "A range is its two ends, the lower first.");
  }

  return `${from} ${to}`;
};

const weightOf = (given: Loose): string => {
  if (!Predicate.isNumber(given) || !(given >= 1 && given <= 1000)) {
    return refuse("FontFace.make: weight", shown(given), "It takes a number from 1 to 1000.");
  }

  return finite("FontFace.make: weight", given);
};

const slantOf = (given: Loose): string => {
  if (!Predicate.isNumber(given) || !(given >= -90 && given <= 90)) {
    return refuse("FontFace.make: style", shown(given), "A slant is from -90 to 90 degrees.");
  }

  return `${finite("FontFace.make: style", given)}deg`;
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

const styleOf = (where: string, given: Loose): string =>
  Array.isArray(given)
    ? `oblique ${ranged(where, given, slantOf, Number.parseFloat)}`
    : oneOf(where, given, ["normal", "italic"]);

// The characters a face holds: one, a range of them, or the ones that start alike.
const charactersOf = (where: string, given: Loose): string => {
  const ranges = listOf(given);

  if (ranges.length === 0) refuse(where, shown(given), "It takes a list of one range or more.");

  return ranges
    .map((range) =>
      Predicate.isString(range) &&
      /^U\+(?:[\dA-F]{1,6}(?:-[\dA-F]{1,6})?|[\dA-F]{0,5}\?{1,6})$/i.test(range) &&
      range.replace(/^U\+/i, "").replace(/-.*$/, "").length <= 6
        ? range
        : refuse(where, shown(range), 'A range is "U+0131", "U+0000-00FF" or "U+4??".'),
    )
    .join(",");
};

// Each descriptor a face may have beside its sources, by the option that gives it.
const described: ReadonlyArray<
  readonly [option: string, descriptor: string, read: (where: string, given: Loose) => string]
> = [
  ["weight", "font-weight", (where, given) => ranged(where, given, weightOf, Number)],
  ["style", "font-style", styleOf],
  [
    "stretch",
    "font-stretch",
    (where, given) => ranged(where, given, (part) => percentOf(where, part), Number.parseFloat),
  ],
  ["display", "font-display", (where, given) => oneOf(where, given, displays)],
  ["unicodeRange", "unicode-range", charactersOf],
  ["sizeAdjust", "size-adjust", percentOf],
  ["ascentOverride", "ascent-override", percentOf],
  ["descentOverride", "descent-override", percentOf],
  ["lineGapOverride", "line-gap-override", percentOf],
];

/**
 * One face: a file, and what of the family it draws.
 *
 * It throws `InvalidValue` for what the types refuse: no source, a weight outside 1 to 1000, a
 * range whose ends are the wrong way round, a character range a browser does not read.
 *
 * @since 0.1.0
 * @category constructors
 */
export const make = (options: Options): Face => {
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

/**
 * A family of faces: the value of `fontFamily` that draws with them.
 *
 * It throws `InvalidValue` for no face, for what is no face, and for two faces that say the same
 * of the family (one weight, one style, one stretch and one range of characters): a browser
 * would draw with the later one, and the earlier one's file would be dead text.
 *
 * @since 0.1.0
 * @category constructors
 */
export const family = (...faces: readonly [Face, ...ReadonlyArray<Face>]): Family => {
  const where = "FontFace.family";

  if (faces.length === 0) refuse(where, "no face", "A family has a face: FontFace.make.");

  const seen = new Set<string>();

  const blocks = faces.map((face) => {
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

  return named("font-face", "fontFamily", blocks);
};
