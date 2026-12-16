// A style module: the looks of the Actions page, and a caller's override of a Button.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { button } from "../../src/components/button.css.ts";
import { space } from "../../src/design/tokens.css.ts";

export const page = Look.make({
  display: "grid",
  gap: space.x4,
  paddingBlock: space.x6,
  paddingInline: space.x6,
});

/** Wide enough apart for a finger: 44px targets with room between their centres. */
export const row = Look.make({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap: space.x3,
});

export const wide = Part.override(Recipe.part(button), Look.make({ inlineSize: "100%" }));
