// A style module: what DateField's input is over an Input's. TimeField's and DatePicker's inputs
// are drawn the same way.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { input } from "./input.css.ts";

/** The digits keep one width, so a date does not shift as it is typed. */
export const digits = Part.override(
  Recipe.part(input),
  Look.make({ fontVariantNumeric: "tabular-nums" }),
);

/** An input's contract, less what `digits` sets: what the `inputStyle` of a date's input takes. */
export const dateInput = Part.narrow(Recipe.part(input), digits);
