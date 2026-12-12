// A style module: the looks of the page in tags.ts.
import * as Look from "@kutur-kit/strict-css/Look";

import { space } from "../../src/design/tokens.css.ts";

export const s = {
  page: Look.make({
    display: "grid",
    gap: space.gap,
    maxInlineSize: "20rem",
    paddingBlockStart: space.x6,
    paddingBlockEnd: "18rem",
    paddingInline: space.x6,
  }),
};
