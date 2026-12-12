// A style module: the looks of the page in editor.ts.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { root } from "../../src/components/toolbar.css.ts";
import { space } from "../../src/design/tokens.css.ts";

export const s = {
  page: Look.make({
    display: "grid",
    gap: space.x4,
    maxInlineSize: "40rem",
    paddingInline: space.x4,
  }),
  row: Look.make({ display: "flex", alignItems: "center", gap: space.x2 }),
  /** The toolbar takes the room its row leaves. */
  toolbar: Part.override(Recipe.part(root), Look.make({ flexGrow: 1 })),
};
