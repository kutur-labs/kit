// A style module: the looks of the page in trip.ts.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { field, sizes, themes } from "../../src/design/looks.css.ts";
import { space } from "../../src/design/tokens.css.ts";

export const s = {
  page: Look.make({
    display: "grid",
    gap: space.x6,
    maxInlineSize: "18rem",
    paddingBlock: space.x6,
    paddingInline: space.x6,
  }),
  /** A field's stack around the picker, at the size its parts take. */
  picker: Recipe.make(Part.make("test-app/picker", Part.noFacts, { tokens: themes }), {
    base: field.root,
    variants: { size: Recipe.optional(sizes) },
  }),
};
