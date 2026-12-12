// A style module of the tests: a caller's override of a ScrollArea's root, made for its contract.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { root } from "../src/components/scroll-area.css.ts";
import { surface } from "../src/design/looks.css.ts";

/** The root as a card of one height: the app sizes it, and gives it its edge. */
export const panel = Part.override(
  Recipe.part(root),
  Look.merge(surface.card, Look.make({ blockSize: "14rem" })),
);
