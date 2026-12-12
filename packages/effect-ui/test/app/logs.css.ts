// A style module: the looks of the page in logs.ts, and its overrides of the drawn elements.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { content, root } from "../../src/components/scroll-area.css.ts";
import { viewport } from "../../src/components/virtual-list.css.ts";
import { surface } from "../../src/design/looks.css.ts";
import { space, textSize, type } from "../../src/design/tokens.css.ts";

export const s = {
  page: Look.make({
    display: "grid",
    gap: space.x6,
    maxInlineSize: "24rem",
    paddingInline: space.x4,
  }),
  /** A scroll area's root as a card of a set height. */
  panel: Part.override(
    Recipe.part(root),
    Look.merge(surface.card, Look.make({ blockSize: "10rem" })),
  ),
  notes: Part.override(
    Recipe.part(content),
    Look.make({ display: "grid", gap: space.x2, paddingBlock: space.x3, paddingInline: space.x4 }),
  ),
  note: Look.make({ marginBlock: 0, marginInline: 0 }),
  log: Look.make({
    marginBlock: 0,
    marginInline: 0,
    paddingBlock: space.x3,
    paddingInline: space.x4,
    fontFamily: type.mono,
    fontSize: textSize.xs,
    // A `<pre>` keeps its lines whole by the browser's own sheet.
    textWrapMode: "nowrap",
  }),
  list: Part.override(Recipe.part(viewport), Look.make({ blockSize: "15rem" })),
};
