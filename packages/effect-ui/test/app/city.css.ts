// A style module: the looks of the page in city.ts.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { sizes, themes } from "../../src/design/looks.css.ts";
import { space } from "../../src/design/tokens.css.ts";

export const s = {
  // Room under the field for the list: effect/ui/kit keeps a popup off the viewport's edges.
  /** The page, at the size its controls take. */
  page: Recipe.make(Part.make("test-app/city.page", Part.noFacts, { tokens: themes }), {
    base: Look.make({
      display: "grid",
      gap: space.gap,
      maxInlineSize: "20rem",
      paddingBlockStart: space.x6,
      paddingBlockEnd: "18rem",
      paddingInline: space.x6,
    }),
    variants: { size: Recipe.optional(sizes) },
  }),
};
