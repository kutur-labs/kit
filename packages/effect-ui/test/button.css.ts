// A style module of the tests: a caller's overrides of a Button, made for its contract.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { button } from "../src/components/button.css.ts";

export const wide = Part.override(Recipe.part(button), Look.make({ inlineSize: "100%" }));

/** Replaces a property the look sets: an override of a wrapper's caller, which `wide` narrowed. */
export const flush = Part.override(
  Part.narrow(Recipe.part(button), wide),
  Look.make({ paddingInline: 0 }),
);
