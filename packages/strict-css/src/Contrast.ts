/**
 * What the colors of an element draw, for the build's check of contrast: the `contrast` field
 * of a look. It is a statement, and emits no CSS.
 *
 * The build compares the color of an element (its `color`, or `WebkitTextFillColor` where set)
 * with the fill it is drawn over, in every branch of the page and each scheme the app draws,
 * against WCAG 2.2: 4.5:1 for text, 3:1 for large text (`Contrast.large`) and for a mark. Where `color` is set the element draws
 * text, and says nothing; another statement is written:
 *
 * ```ts
 * import * as Contrast from "@kutur-kit/strict-css/Contrast"
 *
 * const box = Look.make({
 *   color: tone.on,
 *   backgroundColor: { rest: color.field, [checked]: tone.base },
 *   contrast: { rest: Contrast.nothing, [checked]: Contrast.mark },
 * })
 * const disabled = Look.make({ opacity: 0.5, contrast: Contrast.inactive })
 * ```
 *
 * A style module imports this module.
 *
 * @since 0.1.0
 */

import type { Wrong } from "./internal/wrong.ts";
import type * as Look from "./Look.ts";

import * as Predicate from "effect/Predicate";

import { InvalidValue, shown } from "./internal/errors.ts";
import { fromFields, lookOf } from "./internal/look.ts";
import { ContrastTypeId, type ContrastName } from "./internal/statement.ts";

/**
 * A statement of what an element's colors draw. `N` is its name.
 *
 * @since 0.1.0
 * @category models
 */
export interface Contrast<out N extends ContrastName = ContrastName> {
  readonly [ContrastTypeId]: N;
}

/**
 * Any statement.
 *
 * @since 0.1.0
 * @category models
 */
export type Any = Contrast;

const made = <const N extends ContrastName>(name: N): Contrast<N> =>
  // SAFETY: a statement is opaque; a look reads its name and its text as a leaf of a field.
  Object.freeze({ [ContrastTypeId]: name, tree: [name] }) as Contrast<N>;

/**
 * Text: 4.5:1 against its fill (WCAG 2.2 1.4.3). What an element that sets `color` draws, unless
 * it says other. Large text, held to 3:1, is `Contrast.large`.
 *
 * @since 0.1.0
 * @category statements
 */
export const text: Contrast<"text"> = made("text");

/**
 * A mark that says something, such as a check or a radio's dot: 3:1 against its fill (WCAG 2.2
 * 1.4.11).
 *
 * @since 0.1.0
 * @category statements
 */
export const mark: Contrast<"mark"> = made("mark");

/**
 * Nothing to read: a fill with no text on it, a separator, a track. Its colors are not
 * compared.
 *
 * @since 0.1.0
 * @category statements
 */
export const nothing: Contrast<"nothing"> = made("nothing");

/**
 * A component that takes no input: WCAG 2.2 asks no ratio of it (1.4.3, inactive components).
 * Its colors are not compared.
 *
 * @since 0.1.0
 * @category statements
 */
export const inactive: Contrast<"inactive"> = made("inactive");

type Digit = "0" | "1" | "2" | "3" | "4" | "5" | "6" | "7" | "8" | "9";

type NonZero = Exclude<Digit, "0">;

// A whole number of at least two digits, or three.
type Two = `${NonZero}${Digit}`;

type Three = `${NonZero}${Digit}${Digit}${string}`;

// The whole part of a size and its first decimal, for a unit.
type Parts<S, U extends string> = S extends `${infer N}${U}`
  ? N extends `${infer I}.${infer F}`
    ? [I, F]
    : [N, ""]
  : never;

// WCAG 2.2's large text: 24px, or 18.67px at a weight of 700 or more. Read in steps the types
// can compare, as `largeOf` reads them when the module runs: px of 24 and more (19 bold), rem of
// 1.5 and more (1.2 bold), pt of 18 and more (14 bold).
type LargeSize<S, Bold extends boolean> = S extends `${string}px`
  ? Parts<S, "px"> extends [infer I, string]
    ? I extends
        | Three
        | (Bold extends true
            ? "19" | `${Exclude<NonZero, "1">}${Digit}`
            : `2${4 | 5 | 6 | 7 | 8 | 9}` | `${3 | 4 | 5 | 6 | 7 | 8 | 9}${Digit}`)
      ? true
      : false
    : false
  : S extends `${string}rem`
    ? Parts<S, "rem"> extends [infer I, infer F]
      ? I extends Two | Three | Exclude<NonZero, "1">
        ? true
        : I extends "1"
          ? F extends `${Bold extends true ? 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 : 5 | 6 | 7 | 8 | 9}${string}`
            ? true
            : false
          : false
      : false
    : S extends `${string}pt`
      ? Parts<S, "pt"> extends [infer I, string]
        ? I extends
            | Three
            | `${Exclude<NonZero, "1">}${Digit}`
            | (Bold extends true ? `1${4 | 5 | 6 | 7 | 8 | 9}` : `1${8 | 9}`)
          ? true
          : false
        : false
      : false;

/**
 * What `Contrast.large` takes: a text size written as a literal of px, rem or pt, and a weight of
 * 700 or more where it is bold.
 *
 * @since 0.1.0
 * @category models
 */
export type Sized<S, W> =
  LargeSize<S, [W] extends [never] ? false : true> extends true
    ? unknown
    : Wrong<"Contrast.large needs a text size of at least 24px, or 18.67px and bold, that the check can read: a px, pt or rem literal of 24px, 1.5rem or 18pt, or 19px, 1.2rem or 14pt at a fontWeight of 700 or more">;

const units = new Map([
  ["px", 1],
  ["rem", 16],
  ["pt", 4 / 3],
]);

/**
 * Whether a size is large by the steps `Sized` reads: px of 24 and more (19 bold), rem of 1.5 and
 * more (1.2 bold), pt of 18 and more (14 bold).
 */
const largeOf = (size: string, bold: boolean): boolean => {
  const found = /^(\d+(?:\.\d+)?)(px|rem|pt)$/.exec(size);

  if (found === null) return false;

  const [, amount = "", unit = ""] = found;
  const least = { px: bold ? 19 : 24, rem: bold ? 1.2 : 1.5, pt: bold ? 14 : 18 }[unit] ?? Infinity;

  return units.has(unit) && Number(amount) >= least;
};

const largeStatement = made("large");

/**
 * Large text: 3:1 against its fill (WCAG 2.2 1.4.3). A look that sets the text's size, and its
 * weight where it is bold, and states that the text is large. The build reads the size again in
 * each cell of the element, with other looks, overrides and themes, and refuses the statement
 * where the text is drawn smaller, or by a zoom, a scale, a transform or a turn it cannot read
 * (SC114). That no ancestor scales the text down is the author's statement: the build does not
 * see one.
 *
 * ```ts
 * const heading = Look.merge(Contrast.large({ fontSize: "1.5rem" }), Look.make({ color: color.fgSubtle }))
 * const bold = Contrast.large({ fontSize: "1.25rem", fontWeight: 700 })
 * ```
 *
 * @since 0.1.0
 * @category statements
 */
export const large = <const S extends string, const W extends 700 | 800 | 900 = never>(sized: {
  readonly fontSize: S & Sized<S, W>;
  readonly fontWeight?: W;
}): Look.Look<{
  readonly fontSize: S;
  readonly fontWeight: W;
  readonly contrast: Contrast<"large">;
}> => {
  const where = "Contrast.large";
  const weight: unknown = sized.fontWeight;
  const bold = weight !== undefined;

  if (bold && !(weight === 700 || weight === 800 || weight === 900)) {
    throw new InvalidValue({
      where: `${where}: fontWeight`,
      value: shown(weight),
      takes: "It takes 700, 800 or 900, or is left out.",
    });
  }

  const size: unknown = sized.fontSize;

  if (!Predicate.isString(size) || !largeOf(size, bold)) {
    throw new InvalidValue({
      where: `${where}: fontSize`,
      value: shown(size),
      takes:
        "Contrast.large needs a text size of at least 24px, or 18.67px and bold, that the check can read: a px, pt or rem literal of 24px, 1.5rem or 18pt, or 19px, 1.2rem or 14pt at a fontWeight of 700 or more.",
    });
  }

  const fields = bold
    ? { fontSize: size, fontWeight: weight, contrast: largeStatement }
    : { fontSize: size, contrast: largeStatement };

  // SAFETY: the fields are a size, a weight and the statement, as the types hold them.
  return lookOf(fromFields(where, fields as never, unmarked)) as never;
};

const unmarked = (): never => {
  throw new InvalidValue({
    where: "Contrast.large",
    value: "a mark",
    takes: "A look of Contrast.large is marked by Look.merge with the look that holds the mark.",
  });
};
