// A style module: the looks of the page in upload.ts.
import * as Look from "@kutur-kit/strict-css/Look";

import { space } from "../../src/design/tokens.css.ts";

export const s = {
  page: Look.make({
    display: "grid",
    gap: space.x3,
    maxInlineSize: "24rem",
    paddingBlock: space.x6,
    paddingInline: space.x6,
  }),
};
