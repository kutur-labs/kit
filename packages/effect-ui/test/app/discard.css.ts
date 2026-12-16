// A style module: the looks of the page in discard.ts.
import * as Look from "@kutur-kit/strict-css/Look";

import { space } from "../../src/design/tokens.css.ts";

export const s = {
  page: Look.make({
    display: "grid",
    justifyItems: "start",
    gap: space.x2,
    paddingBlock: "8rem",
    paddingInline: space.x6,
  }),
};
