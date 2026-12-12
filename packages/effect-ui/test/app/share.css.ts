// A style module: the looks of the page in share.ts.
import * as Look from "@kutur-kit/strict-css/Look";

import { space } from "../../src/design/tokens.css.ts";

export const s = {
  page: Look.make({
    display: "grid",
    justifyItems: "start",
    gap: space.x2,
    paddingBlock: "14rem",
    paddingInline: space.x6,
  }),
  actions: Look.make({ display: "flex", justifyContent: "flex-end", gap: space.x2 }),
};
