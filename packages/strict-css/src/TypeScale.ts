/**
 * TypeScale: the sizes text is drawn at. A text size is a size of a type scale, or `inherit`:
 * `fontSize` takes nothing else, so every size a page draws text at is checked once, where the
 * scale is made, against what zoom owes a reader (WCAG 2.2 1.4.4): it doubles when the page is
 * zoomed to 500%, at any width of the window.
 *
 * - A size is a length of a unit zoom scales, px, rem, pt, em or %, written as a literal: `"1rem"`,
 *   or a keyword of the reader's own size, `medium` to `xxx-large`.
 * - Or `Css.fluid(min, preferred, max)`, a size that grows with the window between two bounds of
 *   one unit, the largest at most 2.5 times the least, which zoom to 500% still doubles.
 * - Or a calculation of lengths zoom scales, `Css.plus("1rem", "2px")`: no term of the viewport
 *   or a container outside `Css.fluid`, and none against zoom.
 *
 * A look that branches a text size by a width, a height or a density of the window, or a size
 * of a container, draws it within 2.5 times across its branches: zoom moves the window across
 * the condition. The types hold the sizes of one unit to it, and the build every size (SC118).
 *
 * ```ts
 * import * as TypeScale from "@kutur-kit/strict-css/TypeScale"
 *
 * export const text = TypeScale.make({ sm: "0.875rem", md: "1rem", lg: "1.25rem", display: Css.fluid("2rem", Css.plus("1rem", "3vw"), "4rem") })
 *
 * export const body = Look.make({ fontSize: text.md })
 * export const heading = Look.make({ fontSize: { rest: text.lg, [Cond.minWidth("48rem")]: text.display } })
 * ```
 *
 * A token whose default is a size is a size too, and a theme of it gives one:
 * `Token.vars("box", { font: text.md })`, `Token.theme(box, { font: text.sm })`.
 *
 * A style module imports this module.
 *
 * @since 0.1.0
 */

import type * as Css from "./Css.ts";
import type { Uncanonical } from "./internal/printed.ts";
import type { Wrong } from "./internal/wrong.ts";
import type * as Look from "./Look.ts";

import * as Predicate from "effect/Predicate";

import { unzoomed } from "./internal/access.ts";
import { InvalidValue, shown } from "./internal/errors.ts";
import { compose, isComposed, kindOf, type Loose, type Single } from "./internal/value.ts";

/**
 * A size of a type scale, a value of `fontSize`. `L` is the size as written, or the least bound
 * of a `Css.fluid`, which `Contrast.large` and a branch by the window's width read; `M` the size as
 * written, or the largest bound, which a branch by the window's width reads too.
 *
 * @since 0.1.0
 * @category models
 */
export type Size<L extends string = string, M extends string = L> = Css.Value<"length", never> & {
  readonly "~Size": L;
  readonly "~SizeMost": M;
};

// The units of a size: those zoom scales. An em and a percentage are of the size around, which the
// build reads as the reader's own.
type Unit = "px" | "rem" | "pt" | "em" | "%";

// A size written as a literal: a positive number of a unit zoom scales.
type Literal = `${number}${Unit}`;

// The sizes of the reader's own: `medium` is the size they set, and each other a step of it.
type Keyword =
  | "xx-small"
  | "x-small"
  | "small"
  | "medium"
  | "large"
  | "x-large"
  | "xx-large"
  | "xxx-large";

const keywords: ReadonlyArray<string> = [
  "xx-small",
  "x-small",
  "small",
  "medium",
  "large",
  "x-large",
  "xx-large",
  "xxx-large",
] satisfies ReadonlyArray<Keyword>;

// What a scale takes of each size, as a sentence where it takes none.
type SizeOf<V> = V extends Keyword
  ? unknown
  : V extends Literal
    ? [Uncanonical<V>] extends [never]
      ? V extends `-${string}` | `0${Unit}`
        ? Wrong<`a size of a type scale is more than 0: "${V}" draws no text`>
        : unknown
      : Wrong<`"${V}" is not a number as JavaScript prints it: write 1.5rem, 24px`>
    : V extends Css.Value<"length", string>
      ? [Look.UnzoomedField<V>] extends [never]
        ? unknown
        : Wrong<"a size of a type scale doubles when the page is zoomed to 500%: a length of the viewport or a container is bounded by Css.fluid(min, preferred, max), with max at most 2.5 times min, and no term works against zoom">
      : Wrong<'a size of a type scale is a length of px, rem, pt, em or % written as a literal, "1rem", a size keyword, Css.fluid(min, preferred, max) of two bounds within 2.5 times, or a calculation of lengths zoom scales'>;

/**
 * What `TypeScale.make` says of its sizes: each a literal of px, rem, pt, em or % more than 0, a
 * size keyword, a `Css.fluid` within 2.5 times, or a calculation of lengths zoom scales.
 *
 * @since 0.1.0
 * @category models
 */
export type CheckedSizes<S> = string extends keyof S
  ? Wrong<"a type scale's names are literals: these were widened to string">
  : [keyof S] extends [never]
    ? Wrong<"a type scale has a size: give it one">
    : { readonly [K in keyof S]: SizeOf<S[K]> };

/**
 * The sizes of a scale, each by its name.
 *
 * @since 0.1.0
 * @category models
 */
export type Scale<S> = {
  readonly [K in keyof S]: S[K] extends string
    ? Size<S[K]>
    : S[K] extends Css.Least<infer L extends string> & Css.Most<infer M extends string>
      ? Size<L, M>
      : S[K] extends Css.Least<infer L extends string>
        ? Size<L, never>
        : Size<string, never>;
};

const literal = /^(?:0|[1-9]\d*)(?:\.\d*[1-9])?(?:px|rem|pt|em|%)$/;

// A size as a value: the literal's text, or the fluid value's tree, held as sized.
const sizeOf = (where: string, given: Loose): Loose => {
  if (
    Predicate.isString(given) &&
    ((literal.test(given) && Number.parseFloat(given) > 0) || keywords.includes(given))
  ) {
    return compose("length", [given], {
      zoom: ["scaled"],
      sized: true,
      percent: given.endsWith("%"),
    });
  }

  // SAFETY: what is no string is asked whether it is a value `Css.fluid` made.
  const made = given as Single;

  // A calculation of lengths zoom scales, `Css.fluid` among them, that reads no fact of a part.
  if (isComposed(made) && kindOf(made) === "length" && made.reads.length === 0 && !unzoomed(made)) {
    return compose("length", made.tree, {
      math: made.math,
      percent: made.percent,
      reads: made.reads,
      held: made.held,
      zoom: made.zoom,
      sized: true,
    });
  }

  throw new InvalidValue({
    where,
    value: shown(given),
    takes:
      'A size is a length of px, rem, pt, em or % written as a literal, "1rem", more than 0, a size keyword from xx-small to xxx-large, Css.fluid(min, preferred, max) of two bounds within 2.5 times, or a calculation of lengths zoom scales that reads no fact of a part. It doubles when the page is zoomed to 500% (WCAG 2.2 1.4.4).',
  });
};

/**
 * A type scale: each size by its name, a value of `fontSize`. A size is a literal of px, rem, pt,
 * em or % more than 0 as JavaScript prints it, a size keyword from `xx-small` to `xxx-large`,
 * `Css.fluid(min, preferred, max)` of two bounds within 2.5 times, or a calculation of lengths
 * zoom scales that reads no fact of a part. `smaller` and `larger` are not taken: a step from the
 * size around is an em, `"1.2em"`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const make = <
  const S extends { readonly [name: string]: string | Css.Value<"length", string> },
>(
  sizes: S & CheckedSizes<S>,
): Scale<S> => {
  if (!Predicate.isObject(sizes) || Array.isArray(sizes) || Object.keys(sizes).length === 0) {
    throw new InvalidValue({
      where: "TypeScale.make",
      value: shown(sizes),
      takes: "It takes an object of names and sizes, with a size or more.",
    });
  }

  // SAFETY: each size is read again by `sizeOf`, which refuses what is none.
  const made = Object.entries(sizes as Readonly<Record<string, Loose>>).map(
    ([name, given]) => [name, sizeOf(`TypeScale.make: ${name}`, given)] as const,
  );

  // SAFETY: each size is a value `sizeOf` made, of the type `Scale` names it by.
  return Object.freeze(Object.fromEntries(made)) as Scale<S>;
};
