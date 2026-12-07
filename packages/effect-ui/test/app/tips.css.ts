// A style module: the looks of the page in tips.ts.
import * as Look from "@kutur-kit/strict-css/Look";

import { space } from "../../src/design/tokens.css.ts";

export const s = {
  // The buttons in the middle of the page, so a label centres over its button whatever font
  // draws it: near the page's edge, effect/ui/kit shifts a label inside it.
  page: Look.make({
    display: "flex",
    justifyContent: "center",
    gap: space.x1,
    paddingBlock: "8rem",
    paddingInline: space.x6,
  }),
};
