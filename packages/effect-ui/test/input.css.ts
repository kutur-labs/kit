// A style module of the tests: a caller's overrides of an Input's box and of its `<input>`.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { frame, input } from "../src/components/input.css.ts";

export const narrow = Part.override(Recipe.part(frame), Look.make({ maxInlineSize: "12rem" }));

export const mono = Part.override(
  Recipe.part(input),
  Look.make({ fontFamily: Css.fontStack("monospace") }),
);
