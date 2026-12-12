// A style module: the looks of the page in visit.ts.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { sizes, themes } from "../../src/design/looks.css.ts";
import { space } from "../../src/design/tokens.css.ts";

export const s = {
  // Under a finger the calendar is 308px wide, which a 320px screen holds with 4px each side.
  /** The page, at the size its controls take. */
  page: Recipe.make(Part.make("test-app/visit.page", Part.noFacts, { tokens: themes }), {
    base: Look.make({
      display: "grid",
      justifyItems: "start",
      paddingBlock: space.x6,
      paddingInline: space.x1,
    }),
    variants: { size: Recipe.optional(sizes) },
  }),
};
