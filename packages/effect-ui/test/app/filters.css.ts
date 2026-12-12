// A style module: the looks of the page in filters.ts.
import * as Look from "@kutur-kit/strict-css/Look";

import { space } from "../../src/design/tokens.css.ts";

export const s = {
  page: Look.make({
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.x2,
    minBlockSize: "20rem",
    paddingBlock: "4rem",
    paddingInline: space.x6,
  }),
  text: Look.make({ marginBlock: 0, marginInline: 0 }),
};
