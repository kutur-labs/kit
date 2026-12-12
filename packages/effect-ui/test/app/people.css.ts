// A style module: the looks of the page in people.ts.
import * as Look from "@kutur-kit/strict-css/Look";

import { space } from "../../src/design/tokens.css.ts";

export const s = {
  page: Look.make({
    display: "grid",
    gap: space.x6,
    paddingBlock: space.x6,
    paddingInline: space.x6,
  }),
  list: Look.make({
    display: "grid",
    gap: space.x3,
    marginBlock: 0,
    marginInline: 0,
    paddingInline: 0,
    listStyleType: "none",
  }),
  person: Look.make({ display: "flex", alignItems: "center", gap: space.x3 }),
};
