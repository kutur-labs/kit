// A style module: the looks of the page in account.ts.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { button } from "../../src/components/button.css.ts";
import { space } from "../../src/design/tokens.css.ts";

export const s = {
  page: Look.make({
    display: "grid",
    gap: space.x4,
    maxInlineSize: "22rem",
    paddingBlock: space.x6,
    paddingInline: space.x6,
  }),
  /** A caller's override of the button: at the end of its row. */
  end: Part.override(Recipe.part(button), Look.make({ justifySelf: "end" })),
};
