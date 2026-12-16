// A style module: the looks of the pages in measures.ts and choice-measures.ts. A row of cases
// takes a density and, for the choice controls, a size.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Token from "@kutur-kit/strict-css/Token";

import { root as fieldRoot } from "../../src/components/field.css.ts";
import { frame } from "../../src/components/input.css.ts";
import { root as sliderRoot } from "../../src/components/slider.css.ts";
import { sizes, themes } from "../../src/design/looks.css.ts";
import { scale, space } from "../../src/design/tokens.css.ts";

export const page = Look.make({
  display: "grid",
  gap: space.x6,
  paddingBlock: space.x6,
  paddingInline: space.x6,
});

/**
 * The densities a page of cases draws: the package's own, which no theme sets, and two themes
 * over it.
 */
const densities = {
  default: Look.empty,
  regular: Token.theme(scale, { density: 1 }),
  roomy: Token.theme(scale, { density: 1.125 }),
};

/** A row of cases at one density, and at one size where the controls take the row's. */
export const row = Recipe.make(Part.make("test-app/row", Part.noFacts, { tokens: themes }), {
  base: Look.make({ display: "flex", flexWrap: "wrap", alignItems: "start", gap: space.x4 }),
  variants: { density: densities, size: Recipe.optional(sizes) },
});

const fieldWidth = Look.make({ inlineSize: "14rem" });

/** A box as wide as a field, which sets the size of what it holds. */
export const sized = Recipe.make(Part.make("test-app/sized", Part.noFacts, { tokens: themes }), {
  base: fieldWidth,
  variants: { size: sizes },
});

/** The width, as an override of each drawn element that takes it. */
export const width = {
  field: Part.override(Recipe.part(fieldRoot), fieldWidth),
  input: Part.override(Recipe.part(frame), fieldWidth),
  slider: Part.override(Recipe.part(sliderRoot), Look.make({ inlineSize: "12rem" })),
};
