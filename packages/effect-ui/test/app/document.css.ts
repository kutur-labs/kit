// A style module: the looks of the page in document.ts.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import * as Facts from "../../src/design/facts.css.ts";
import { field, themes } from "../../src/design/looks.css.ts";
import { space } from "../../src/design/tokens.css.ts";

export const s = {
  page: Look.make({
    display: "grid",
    justifyItems: "start",
    gap: space.x4,
    paddingBlock: "4rem",
    paddingInline: space.x6,
  }),
  // The area a context menu opens on: a file in a list, which the keyboard reaches.
  file: Recipe.make(Part.make("file", Facts.contextArea, { tokens: themes }), {
    base: Look.replace(field.box, Look.make({ paddingBlock: space.x6, paddingInline: space.x8 })),
  }),
};
