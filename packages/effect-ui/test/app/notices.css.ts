// A style module: the looks of the page in notices.ts.
import * as Look from "@kutur-kit/strict-css/Look";

import { space } from "../../src/design/tokens.css.ts";

export const s = {
  page: Look.make({
    display: "flex",
    gap: space.x2,
    paddingBlock: space.x6,
    paddingInline: space.x6,
  }),
};
