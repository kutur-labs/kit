/**
 * A palette of a color font: `@font-palette-values`, the colors a family's glyphs are drawn with.
 *
 * ```ts
 * // type.css.ts
 * const emoji = FontFace.family(
 *   FontFace.make({ sources: [FontFace.source(Css.url("/fonts/emoji.woff2"), { format: "woff2" })] }),
 * )
 *
 * export const muted = FontPalette.make(emoji, { base: "dark", colors: [[0, "#808080"]] })
 *
 * export const label = Look.make({ fontFamily: emoji, fontPalette: muted })
 * ```
 *
 * A palette is a value of `fontPalette`. It is named by its content; a build gives it a short
 * name. The stylesheet has its rule where a class reads it.
 *
 * Every engine reads the rule, its family, a base palette by `"light"`, `"dark"` or its index, and
 * colors written out. Each engine drops the rule's family where it is a generic one, a palette's
 * index below 0 or with a fraction, and a color that reads `currentColor`, `light-dark()` or a
 * custom property: a palette's colors are written in hex.
 *
 * A style module imports this module.
 *
 * @since 0.1.0
 */

import type { Value } from "./Css.ts";
import type { Family } from "./FontFace.ts";
import type { OutOfRange } from "./internal/decimal.ts";
import type { IsUnion, Wrong } from "./internal/wrong.ts";

import * as Predicate from "effect/Predicate";

import { shown } from "./internal/errors.ts";
import { block, named, oneOf, onlyOptions, optionsOf, refuse } from "./internal/rule.ts";
import { finite, isComposed, listOf, type Loose, type Tree } from "./internal/value.ts";

/**
 * A palette: a value of `fontPalette`.
 *
 * @since 0.1.0
 * @category models
 */
export type Palette = Value<"palette", never>;

/**
 * A color of a palette, written in hex: three, four, six or eight digits.
 *
 * @since 0.1.0
 * @category models
 */
export type Color = `#${string}`;

/**
 * What a palette is made of.
 *
 * - `base`: the font's palette the colors replace entries of: `"light"`, `"dark"`, or its index
 *   from 0. The font's first palette where it is left out.
 * - `colors`: the entries replaced, each its index from 0 and its color.
 *
 * @since 0.1.0
 * @category models
 */
export interface Options {
  readonly base?: "light" | "dark" | number | undefined;
  readonly colors?:
    | readonly [
        readonly [index: number, color: Color],
        ...ReadonlyArray<readonly [index: number, color: Color]>,
      ]
    | undefined;
}

type Digit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";

type HexDigit = Digit | ("a" | "b" | "c" | "d" | "e" | "f" | "A" | "B" | "C" | "D" | "E" | "F");

// The digits of a hex color: three, four, six or eight.
type Hex<S extends string, Read extends ReadonlyArray<unknown> = []> = S extends ""
  ? Read["length"] extends 3 | 4 | 6 | 8
    ? true
    : false
  : S extends `${HexDigit}${infer Rest}`
    ? Hex<Rest, readonly [...Read, unknown]>
    : false;

// What is wrong with an index: a sentence's end, or never.
type IndexWrong<What extends string, N> = [OutOfRange<N, "0", "", true>] extends [never]
  ? never
  : `${What}: ${OutOfRange<N, "0", "", true> & string}, a whole number 0 or more`;

type ColorWrong<C> = string extends C
  ? "a color is written out: a text widened to string is read by no check"
  : C extends `#${infer Digits}`
    ? Hex<Digits> extends true
      ? never
      : `"${C & string}" is no color: # and three, four, six or eight hexadecimal digits`
    : never;

type ColorsWrong<Cs> = Cs extends readonly [readonly [infer I, infer C], ...infer Rest]
  ? [IndexWrong<"an index", I> | ColorWrong<C>] extends [never]
    ? ColorsWrong<Rest>
    : IndexWrong<"an index", I> | ColorWrong<C>
  : never;

type Said<S> = [S] extends [never] ? unknown : Wrong<S & string>;

/**
 * What `make` says of a palette's options: a sentence in place of one that is wrong.
 *
 * @since 0.1.0
 * @category models
 */
export type Checked<O> = {
  readonly [K in keyof O]: K extends keyof Options
    ? IsUnion<O[K]> extends true
      ? Wrong<`"${K & string}" is one of several values: an option is one literal`>
      : K extends "base"
        ? O[K] extends number
          ? Said<IndexWrong<"the base palette", O[K]>>
          : unknown
        : Said<ColorsWrong<O[K]>>
    : Wrong<`"${K & string}" is no option of a palette`>;
};

const where = "FontPalette.make";

const hexText = /^#(?:[\dA-Fa-f]{3,4}|[\dA-Fa-f]{6}|[\dA-Fa-f]{8})$/;

const indexOf = (option: string, given: Loose): string =>
  Predicate.isNumber(given) && Number.isInteger(given) && given >= 0 && !/e/i.test(String(given))
    ? finite(`${where}: ${option}`, given)
    : refuse(`${where}: ${option}`, shown(given), "It takes a whole number, 0 or more.");

const baseOf = (given: Loose): string =>
  Predicate.isNumber(given)
    ? indexOf("base", given)
    : oneOf(`${where}: base`, given, ["light", "dark"]);

const colorsOf = (given: Loose): Tree => {
  const entries = listOf(given);

  if (entries.length === 0) {
    refuse(`${where}: colors`, "no color", "It takes a color or more, or is left out.");
  }

  return entries.flatMap((entry, at) => {
    const pair = listOf(entry);
    const [index, color] = pair;

    if (pair.length !== 2 || !Predicate.isString(color) || !hexText.test(color)) {
      return refuse(
        `${where}: colors`,
        shown(entry),
        "It takes an index and a color written in hex, # and three, four, six or eight digits.",
      );
    }

    return [...(at === 0 ? [] : [","]), `${indexOf("colors", index)} ${color.toLowerCase()}`];
  });
};

// The family's tree: the name of a family `FontFace.family` made, which the rule names.
const familyOf = (given: Family): Tree => {
  // SAFETY: what the types say is a family; read here as any value, behind a cast too.
  const loose: Loose = given as Loose;
  const tree = isComposed(given) ? given.tree : undefined;
  const [only] = tree ?? [];

  if (
    tree?.length !== 1 ||
    !Predicate.isTagged(only, "Rule") ||
    !Predicate.hasProperty(only, "kind") ||
    only.kind !== "font-face"
  ) {
    return refuse(where, shown(loose), "A palette is of a family FontFace.family made.");
  }

  return tree;
};

/**
 * A palette of a family's color font.
 *
 * It throws `InvalidValue` for what the types refuse: a family no `FontFace.family` made, a base
 * that is no keyword nor whole number 0 or more, a color that is no hex color, an index that is no
 * whole number 0 or more, an option a palette does not take.
 *
 * @since 0.1.0
 * @category constructors
 */
export const make = <const O extends Options>(family: Family, options: O & Checked<O>): Palette => {
  const given = optionsOf(where, options);

  onlyOptions(where, given, ["base", "colors"]);

  return named("font-palette-values", "palette", [
    block("", [
      { property: "font-family", value: familyOf(family) },
      ...(given["base"] === undefined
        ? []
        : [{ property: "base-palette", value: [baseOf(given["base"])] }]),
      ...(given["colors"] === undefined
        ? []
        : [{ property: "override-colors", value: colorsOf(given["colors"]) }]),
    ]),
  ]);
};
