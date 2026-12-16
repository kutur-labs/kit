// A style module: the looks of the page in seats.ts.
import * as Look from "@kutur-kit/strict-css/Look";

import { space } from "../../src/design/tokens.css.ts";

export const s = {
  page: Look.make({
    display: "grid",
    gap: space.x4,
    maxInlineSize: "14rem",
    paddingBlock: space.x6,
    paddingInline: space.x6,
  }),
};
