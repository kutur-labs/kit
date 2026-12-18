/**
 * Forced colors: what an element draws where the user's palette replaces the author's colors
 * (Windows' contrast themes). A look writes no branch under `Cond.forcedColors` of a key that
 * carries a color. The browser normally replaces author colors. A highlight pair keeps
 * HighlightText visible on Highlight, including inside label wrappers. Forced.keep lets
 * a row explicitly retain its own colors.
 *
 * - `Forced.as(value, name)` is a value that the user's palette draws as one of its colors.
 * - `Forced.pair(role)` is the text and fill of a surface under forced colors, given to
 *   `Surface.make` and `Surface.own` as `forced`.
 * - `Forced.edge({ color, inside })` draws an outline at rest where shadows are dropped.
 * - `Forced.keep({ because })` keeps a row's own colors, which the build then checks over any
 *   backdrop.
 *
 * ```ts
 * import * as Forced from "@kutur-kit/strict-css/Forced"
 *
 * const separator = Surface.decor({ fill: Forced.as(color.border, "GrayText") })
 * const icon = Look.make({ color: Forced.as(color.fgMuted, "currentColor") })
 * const item = Surface.make(ground, { label: "item", fill: color.bgHover, ink: color.fg, forced: Forced.pair("highlight") })
 * ```
 *
 * A style module imports this module.
 *
 * @since 0.1.0
 */

import type { ForcedSystemColor, Value } from "./Css.ts";
import type { Entry } from "./internal/branches.ts";
import type { Wrong } from "./internal/wrong.ts";
import type * as Look from "./Look.ts";

import * as Predicate from "effect/Predicate";

import { expanding } from "./internal/branches.ts";
import { InvalidValue, shown } from "./internal/errors.ts";
import { drawnAs, edgeFields, names, PairTypeId, roles } from "./internal/forced.ts";
import { fromFields, fromSlots, lookOf, merged } from "./internal/look.ts";
import { becauseOf, keptSlot, putStatement } from "./internal/statement.ts";
import { forcedSystemColors } from "./internal/value.ts";

const forcedColors = "@forced-colors";

const focusVisible = ":focus-visible";

/**
 * What forced colors draw a value as: one of the 13 system colors the user's palette sets, or
 * `currentColor`, the element's own forced text.
 *
 * @since 0.1.0
 * @category models
 */
export type Name = ForcedSystemColor | "currentColor";

/**
 * A value that forced colors draw as the system color `N`: `V` where the page draws its own
 * colors. It is taken where a field takes `V`, and not inside another value.
 *
 * @since 0.1.0
 * @category models
 */
export type As<V, N extends Name> = (V extends string ? Value<"color", never> : V) & {
  readonly "~ForcedAs": N;
};

/**
 * The keys of text: under forced colors they take `currentColor` alone, and text by name is a
 * surface's `Forced.pair`.
 *
 * @since 0.1.0
 * @category models
 */
export type TextKey =
  | "color"
  | "WebkitTextFillColor"
  | "textDecorationColor"
  | "textEmphasisColor"
  | "caretColor";

// A cast may hand any value: the run reads the name again.
const nameOf = (where: string, given: string): Name => {
  if (Predicate.isString(given) && names.includes(given)) {
    // SAFETY: the name is one of the list just asked.
    return given as Name;
  }

  throw new InvalidValue({
    where,
    value: shown(given),
    takes: `It takes one of the 13 system colors the user's palette sets (${forcedSystemColors.join(", ")}), or currentColor.`,
  });
};

/**
 * A value that forced colors draw as one of the user's colors: `value` where the page draws its
 * own, and `name` under forced colors, as its own `@media (forced-colors:active)` rule. A key of
 * text takes `currentColor` alone: text by name is a surface's `Forced.pair`.
 *
 * `{ rest: Forced.as(a, "CanvasText"), [hover]: Forced.as(b, "Highlight") }` gives an answer in
 * each branch.
 *
 * @since 0.1.0
 * @category constructors
 */
export const as = <const V, const N extends Name>(value: V, name: N): As<V, N> => {
  const forced = nameOf("Forced.as", name);

  if (!Predicate.isString(value) && !Predicate.isObject(value)) {
    throw new InvalidValue({
      where: "Forced.as",
      value: shown(value),
      takes: "It takes a value of a key, as the key takes it.",
    });
  }

  // SAFETY: the type is the value's, which a field reads in its place; the run reads the branches
  // it stands for.
  return expanding("Forced.as", {
    rest: value as Entry,
    [forcedColors]: drawnAs(forced) as never,
  }) as never;
};

/**
 * What text and fill a surface draws under forced colors, by the role of the element:
 *
 * - `"canvas"`: CanvasText on Canvas, as the page.
 * - `"link"`: LinkText on Canvas.
 * - `"button"`: ButtonText on ButtonFace.
 * - `"field"`: FieldText on Field.
 * - `"highlight"`: HighlightText on Highlight, a selected or highlighted item.
 * - `"inverse"`: Canvas on CanvasText.
 * - `"inactive"`: GrayText on Canvas, with `contrast: Contrast.inactive`.
 *
 * @since 0.1.0
 * @category models
 */
export type Role = "canvas" | "link" | "button" | "field" | "highlight" | "inverse" | "inactive";

/**
 * A surface's text and fill under forced colors, as `Surface.make` and `Surface.own` take it.
 *
 * @since 0.1.0
 * @category models
 */
export interface Pair<out R extends Role = Role> {
  readonly [PairTypeId]: R;
}

/**
 * The text and fill of a surface under forced colors, by the element's role. A surface takes it
 * as `forced`, by condition too: `{ rest: Forced.pair("highlight"), [Cond.disabled]:
 * Forced.pair("inactive") }`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const pair = <const R extends Role>(role: R): Pair<R> => {
  if (!Predicate.isString(role) || !Object.hasOwn(roles, role)) {
    throw new InvalidValue({
      where: "Forced.pair",
      value: shown(role),
      takes: `It takes one of ${Object.keys(roles).join(", ")}.`,
    });
  }

  // SAFETY: a pair is opaque; a surface reads its role.
  return Object.freeze({ [PairTypeId]: role }) as Pair<R>;
};

/**
 * The system colors an edge is drawn in: each 3:1 or more from Canvas, Field and ButtonFace, what
 * forced colors draw an author's fill as, in Chromium's light and dark palettes and Firefox's
 * (`forcedPalettes` of internal/contrast.ts; round neon M2: Firefox draws Highlight at 2.94:1 on
 * Canvas). test/access.test.ts reads the list off the palettes.
 *
 * @since 0.1.0
 * @category models
 */
export type EdgeColor =
  | "CanvasText"
  | "ButtonBorder"
  | "ButtonText"
  | "FieldText"
  | "GrayText"
  | "LinkText"
  | "VisitedText"
  | "ActiveText";

// A color an edge takes, or the sentence of why another is not (round gemini1: the types said
// only that "Highlight" was not an `EdgeColor`).
type EdgeOf<C> = C extends EdgeColor
  ? unknown
  : Wrong<"an edge lies on an author's fill, which forced colors draw as Canvas, Field or ButtonFace: it takes a system color 3:1 from each in every palette, CanvasText, ButtonBorder, ButtonText, FieldText, GrayText, LinkText, VisitedText or ActiveText (Firefox draws Highlight 2.94:1 on Canvas)">;

/**
 * The system colors an edge is drawn in, as `EdgeColor` names them.
 *
 * @since 0.1.0
 * @category models
 */
export const edgeColors: ReadonlyArray<EdgeColor> = [
  "CanvasText",
  "ButtonBorder",
  "ButtonText",
  "FieldText",
  "GrayText",
  "LinkText",
  "VisitedText",
  "ActiveText",
];

/**
 * The fields an edge under forced colors writes: a solid outline of 1px in a system color, inside
 * the box or on its edge, at rest. Under `:focus-visible` it writes nothing, so the browser's
 * ring, or the focus constructor's, is drawn there. A `Focus` constructor takes it as `edge`.
 *
 * @since 0.1.0
 * @category models
 */
export interface Edge {
  readonly "~strict-css/Forced/edge": {
    readonly color: ForcedSystemColor;
    readonly inside: boolean;
  };
}

const outlineWrites: ReadonlySet<string> = new Set([
  "outlineStyle",
  "outlineWidth",
  "outlineOffset",
  "outlineColor",
]);

/**
 * An edge under forced colors, where shadows are dropped: a solid outline of 1px in a system
 * color, inside the box (`inside: true`) or on its edge, drawn at rest and never under
 * `:focus-visible`, where the browser's ring is drawn. For an element that takes focus, give it to
 * the `Focus` constructor as `edge`; this look is for one that takes none.
 *
 * @since 0.1.0
 * @category constructors
 */
export const edge = <const C extends string>(values: {
  readonly color: C & EdgeOf<C>;
  readonly inside: boolean;
}): Look.Look<{
  readonly outlineStyle: { readonly "@forced-colors": { readonly "!:focus-visible": "solid" } };
  readonly outlineWidth: { readonly "@forced-colors": { readonly "!:focus-visible": "1px" } };
  readonly outlineOffset: { readonly "@forced-colors": { readonly "!:focus-visible": string } };
  readonly outlineColor: { readonly "@forced-colors": { readonly "!:focus-visible": C } };
}> &
  Edge => {
  const named = nameOf("Forced.edge: color", values.color);
  const color = edgeColors.find((name) => name === named);

  if (color === undefined) {
    throw new InvalidValue({
      where: "Forced.edge: color",
      value: shown(values.color),
      takes: `An edge lies on an author's fill, which forced colors draw as Canvas, Field or ButtonFace: it takes a color 3:1 from each in every palette the build reads, ${edgeColors.join(", ")}.`,
    });
  }

  if (!Predicate.isBoolean(values.inside)) {
    throw new InvalidValue({
      where: "Forced.edge",
      value: shown(values),
      takes: "It takes { color, inside }: a system color, and whether the edge is inside the box.",
    });
  }

  const record = { color, inside: values.inside };

  const fields = Object.fromEntries(
    Object.entries(edgeFields(record)).map(([key, value]) => [
      key,
      { [forcedColors]: { [`!${focusVisible}`]: value } },
    ]),
  );

  const held = fromFields("Forced.edge", fields, unmarked, outlineWrites);

  // SAFETY: an edge is its look, with its color and side for a `Focus` constructor to read.
  return lookOf(held, ["~strict-css/Forced/edge", record as never]) as never;
};

const unmarked = (): never => {
  throw new InvalidValue({
    where: "Forced",
    value: "a mark",
    takes: "A look of Forced is marked by Look.merge with the look that holds the mark.",
  });
};

/**
 * The reason a row keeps its own colors under forced colors, in a look's fields.
 *
 * @since 0.1.0
 * @category models
 */
export interface Kept<out B extends string> {
  readonly "~strict-css/Forced/kept": B;
}

/**
 * Keeps a row's own colors under forced colors (`forced-color-adjust: none`), with the reason. It
 * is the only way to write `forcedColorAdjust`. The build then reads every cell of the row under
 * forced colors as it reads the page's: its text over its own opaque fill, or over any backdrop,
 * since the elements around draw the user's colors. A swatch that shows a theme's own color is
 * one.
 *
 * @since 0.1.0
 * @category constructors
 */
export const keep = <const B extends string>(statement: {
  readonly because: B & Because<B>;
}): Look.Look<{ readonly forcedColorAdjust: "none"; readonly kept: Kept<B> }> => {
  const because = becauseOf("Forced.keep", statement);

  putStatement({ by: "Forced.keep", because, stack: new Error("at").stack });

  const held = fromFields(
    "Forced.keep",
    { forcedColorAdjust: "none" },
    unmarked,
    new Set(["forcedColorAdjust"]),
  );

  return lookOf(merged("Forced.keep", [held, fromSlots([keptSlot(because)])]));
};

/**
 * What a statement's reason takes: a string literal with something in it.
 *
 * @since 0.1.0
 * @category models
 */
export type Because<B extends string> = string extends B
  ? Wrong<"a statement's reason is a string literal: the build's report lists it">
  : B extends "" | ` ${string}`
    ? Wrong<"a statement says why, in a sentence that starts with a word">
    : unknown;
