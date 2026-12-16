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
 * const box = Surface.own({
 *   label: "box",
 *   fill: { rest: color.field, [checked]: tone.base },
 *   ink: tone.on,
 *   contrast: { rest: Contrast.nothing({ because: "the box shows its mark alone" }), [checked]: Contrast.mark },
 * })
 * // A case of the variant that disables the control: at rest it is a type error.
 * const disabled = Recipe.flag(Look.make({ opacity: 0.5, contrast: Contrast.inactive }))
 * ```
 *
 * A style module imports this module.
 *
 * @since 0.1.0
 */

import type * as Css from "./Css.ts";
import type { Because } from "./Forced.ts";
import type { Field } from "./internal/branches.ts";
import type { CompareNumber, Plain } from "./internal/decimal.ts";
import type { Single } from "./internal/value.ts";
import type { Wrong } from "./internal/wrong.ts";
import type * as Look from "./Look.ts";

import * as Predicate from "effect/Predicate";

import { InvalidValue, shown } from "./internal/errors.ts";
import { fromFields, fromSlots, heldBy, lookOf, placedAs } from "./internal/look.ts";
import { paintOf } from "./internal/paint.ts";
import {
  becauseOf,
  ContrastTypeId,
  putStatement,
  type ContrastName,
} from "./internal/statement.ts";
import { isComposed } from "./internal/value.ts";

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
 * Exempts the borders and SVG paint of this look from the 3:1 check. Text and focus
 * indicators still have to pass. The build lists the reason in its report.
 *
 * @since 0.1.0
 * @category statements
 */
export const decorative = <L extends Look.Any, const B extends string>(
  look: L,
  statement: { readonly because: B & Because<B> },
): L => {
  const where = "Contrast.decorative";
  const because = becauseOf(where, statement);
  const slots = [...heldBy(where, look).slots.values()];

  if (!slots.some((slot) => paintOf(slot.id) !== undefined)) {
    throw new InvalidValue({
      where,
      value: "a look without a border color, fill or stroke",
      takes: "Give the look that draws the decoration.",
    });
  }

  putStatement({ by: where, because, stack: new Error("at").stack });

  // Longhands from one shorthand must still share a field for the emitter to group them.
  const fields = new Map<Field, Field>();

  return lookOf(
    fromSlots(
      slots.map((slot) => {
        if (paintOf(slot.id) === undefined) return slot;

        const held = fields.get(slot.field);

        if (held !== undefined) return { ...slot, field: held };

        // An override can replace only some branches of a decorative field.
        const field = {
          ...slot.field,
          branches: slot.field.branches.map((branch) => ({ ...branch, decorative: true as const })),
        };

        fields.set(slot.field, field);
        placedAs(field, slot.field);

        return { ...slot, field };
      }),
    ),
  );
};

/**
 * Nothing to read, and why, which the build's report lists: a control's box that shows its mark
 * alone. Its colors are not compared, so any text it holds is the author's claim (round c3 K3: a
 * text of #eeeeee on white was taken at 1.16:1). A fill that holds no text is `Surface.decor`,
 * which states it with no reason.
 *
 * ```ts
 * contrast: { rest: Contrast.nothing({ because: "unchecked, the box draws its edge alone" }), [checked]: Contrast.mark }
 * ```
 *
 * @since 0.1.0
 * @category statements
 */
export const nothing = <const B extends string>(statement: {
  readonly because: B & Because<B>;
}): Contrast<"nothing"> => {
  const because = becauseOf("Contrast.nothing", statement);

  putStatement({ by: "Contrast.nothing", because, stack: new Error("at").stack });

  return made("nothing");
};

/**
 * A component that takes no input: WCAG 2.2 asks no ratio of it (1.4.3, inactive components).
 * Its colors are not compared.
 *
 * @since 0.1.0
 * @category statements
 */
export const inactive: Contrast<"inactive"> = made("inactive");

// The number of a size and its unit, for the units `Contrast.large` reads.
type Measured<S> = S extends `${infer N}rem`
  ? [N, "rem"]
  : S extends `${infer N}px`
    ? [N, "px"]
    : S extends `${infer N}pt`
      ? [N, "pt"]
      : never;

// WCAG 2.2's large text: 24px, or 18.667px at a weight of 700 or more, as `largeOf` reads it when
// the module runs: 24px, 1.5rem or 18pt, and bold 18.667px, 1.1667rem or 14pt (round c2: 18.67px
// and 1.17rem were refused, by a step of 19px and 1.2rem).
interface Least {
  readonly px: readonly ["24", "18.667"];
  readonly rem: readonly ["1.5", "1.1667"];
  readonly pt: readonly ["18", "14"];
}

type LargeSize<S, Bold extends boolean> =
  S extends Css.Least<infer L> ? LargeLiteral<L, Bold> : LargeLiteral<S, Bold>;

// The keywords of a size at the user's 16px that are large: x-large is 24px (round c3: the
// contrast pass read it as 24px, and the statement refused it).
type LargeKeyword = "x-large" | "xx-large" | "xxx-large";

type LargeLiteral<S, Bold extends boolean> = S extends LargeKeyword
  ? true
  : Measured<S> extends [infer N extends string, infer U extends keyof Least]
    ? Plain<N> extends true
      ? CompareNumber<N, Least[U][Bold extends true ? 1 : 0]> extends -1
        ? false
        : true
      : false
    : false;

/**
 * What `Contrast.large` takes: a size of a type scale written as a literal of px, rem or pt, or
 * a `Css.fluid` whose least bound is one, and a weight of 700 or more where it is bold.
 *
 * @since 0.1.0
 * @category models
 */
export type Sized<S, W> = S extends { readonly "~Size": infer L extends string }
  ? string extends L
    ? SizedRead<S, W>
    : SizedRead<L, W>
  : Wrong<"Contrast.large takes a step of a type scale, TypeScale.make(sizes), of 24px or more (18.667px bold): a text size is a step of one, never a literal">;

type SizedRead<S, W> = [Look.UnzoomedField<S>] extends [never]
  ? LargeSize<S, Bold<W>> extends true
    ? unknown
    : Wrong<"Contrast.large needs a text size of at least 24px at any weight, or 18.667px at a fontWeight of 700 or more, that the check can read: a step of a type scale of 24px, 1.5rem or 18pt (18.667px, 1.1667rem or 14pt bold), x-large, or Css.fluid of such a least bound">
  : // A length of the viewport outside Css.fluid may not double under zoom (S10): the text size
    // refuses it, so the statement does too (round c3: the types took Css.clamp of 4vw).
    Wrong<"Contrast.large takes a size that zoom doubles: a length of the viewport or a container is bounded by Css.fluid(min, preferred, max)">;

const units = new Map([
  ["px", 1],
  ["rem", 16],
  ["pt", 4 / 3],
]);

/**
 * Whether a size is large as `Sized` reads it: px of 24 and more (18.667 bold), rem of 1.5 and
 * more (1.1667 bold), pt of 18 and more (14 bold), written as JavaScript prints the number; the
 * keywords from x-large up; or `clamp()` of such a least bound.
 */
const largeOf = (size: Single, bold: boolean): boolean => {
  const written = isComposed(size) && size.tree.every(Predicate.isString) ? size.tree.join("") : "";

  const text = Predicate.isString(size)
    ? size
    : written.startsWith("clamp(")
      ? (/^clamp\(([^,()]+),/.exec(written)?.[1] ?? "")
      : written;

  if (["x-large", "xx-large", "xxx-large"].includes(text.trim())) return true;

  const found = /^((?:0|[1-9]\d*)(?:\.\d*[1-9])?)(px|rem|pt)$/.exec(text.trim());

  if (found === null) return false;

  const [, amount = "", unit = ""] = found;

  const least =
    { px: bold ? 18.667 : 24, rem: bold ? 1.1667 : 1.5, pt: bold ? 14 : 18 }[unit] ?? Infinity;

  return units.has(unit) && Number(amount) >= least;
};

const largeStatement = made("large");

/**
 * Large text: 3:1 against its fill (WCAG 2.2 1.4.3). A look that sets the text's size, a step of a
 * type scale, and its weight where it gives one, and states that the text is large: 24px or more
 * at any weight, or 18.667px or more at a weight of 700 or more. The build reads the size again in
 * each cell of the element, with other looks, overrides and themes, and refuses the statement
 * where the text is drawn smaller, or by a zoom, a scale, a transform or a turn it cannot read
 * (SC114). That no ancestor scales the text down is the author's statement: the build does not
 * see one.
 *
 * ```ts
 * const text = TypeScale.make({ lg: "1.25rem", xl: "1.5rem" })
 * const heading = Look.merge(Contrast.large({ fontSize: text.xl }), Look.make({ color: color.fgSubtle }))
 * const semibold = Contrast.large({ fontSize: text.xl, fontWeight: 600 })
 * const bold = Contrast.large({ fontSize: text.lg, fontWeight: 700 })
 * ```
 *
 * @since 0.1.0
 * @category statements
 */
export const large = <const S, const W extends number = never>(sized: {
  readonly fontSize: S & Sized<S, W>;
  readonly fontWeight?: W & Weight<W>;
}): Look.Look<LargeFields<S, W>> => {
  const where = "Contrast.large";
  const weight: unknown = sized.fontWeight;

  if (
    weight !== undefined &&
    !(Predicate.isNumber(weight) && Number.isInteger(weight) && weight >= 1 && weight <= 1000)
  ) {
    throw new InvalidValue({
      where: `${where}: fontWeight`,
      value: shown(weight),
      takes: "It takes a weight from 1 to 1000, or is left out.",
    });
  }

  const bold = Predicate.isNumber(weight) && weight >= 700;

  // SAFETY: a value of a key, which `fromFields` reads again below.
  const size = sized.fontSize as Single;

  if (!largeOf(size, bold)) {
    throw new InvalidValue({
      where: `${where}: fontSize`,
      value: shown(size),
      takes:
        "Contrast.large needs a text size of at least 24px at any weight, or 18.667px at a fontWeight of 700 or more, that the check can read: a step of a type scale of 24px, 1.5rem or 18pt (18.667px, 1.1667rem or 14pt bold), x-large, or Css.fluid of such a least bound.",
    });
  }

  const fields =
    weight === undefined
      ? { fontSize: size, contrast: largeStatement }
      : { fontSize: size, fontWeight: weight, contrast: largeStatement };

  // SAFETY: the fields are a size, a weight and the statement, as the types hold them.
  return lookOf(fromFields(where, fields as never, unmarked)) as never;
};

/**
 * The fields of `Contrast.large`: the size, the weight where it is given, and the statement.
 *
 * @since 0.1.0
 * @category models
 */
export type LargeFields<S, W> = [W] extends [never]
  ? { readonly fontSize: S; readonly contrast: Contrast<"large"> }
  : { readonly fontSize: S; readonly fontWeight: W; readonly contrast: Contrast<"large"> };

// A weight as `fontWeight` takes it.
type Weight<W> =
  Look.Checked<{ readonly fontWeight: W }, "fontWeight"> extends infer C
    ? "fontWeight" extends keyof C
      ? C["fontWeight"]
      : C
    : never;

// Whether a weight is bold: 700 or more.
type Bold<W> = [W] extends [never]
  ? false
  : W extends number
    ? CompareNumber<`${W}`, "700"> extends -1
      ? false
      : true
    : false;

const unmarked = (): never => {
  throw new InvalidValue({
    where: "Contrast.large",
    value: "a mark",
    takes: "A look of Contrast.large is marked by Look.merge with the look that holds the mark.",
  });
};
