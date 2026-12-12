// A style module: the looks of the page in editor-bar.ts.
import * as Look from "@kutur-kit/strict-css/Look";

import { space } from "../../src/design/tokens.css.ts";

export const s = {
  page: Look.make({
    display: "grid",
    gap: space.x4,
    paddingBlock: "4rem",
    paddingInline: space.x6,
  }),
};
