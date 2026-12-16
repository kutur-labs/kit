// A style module: the looks of the page in usage.ts.
import * as Look from "@kutur-kit/strict-css/Look";

import { space } from "../../src/design/tokens.css.ts";

export const s = {
  page: Look.make({
    display: "grid",
    gap: space.x6,
    maxInlineSize: "22rem",
    paddingBlock: space.x6,
    paddingInline: space.x6,
  }),
  row: Look.make({ display: "flex", gap: space.x2 }),
};
