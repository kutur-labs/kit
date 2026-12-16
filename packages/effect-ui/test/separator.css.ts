// A style module of the tests: a caller's override of a Separator, made for its contract.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { separator } from "../src/components/separator.css.ts";

/** Replaces a property the look sets. */
export const thick = Part.override(Recipe.part(separator), Look.make({ blockSize: "2px" }));
