// A style module: the looks of the page in stay.ts.
import * as Look from "@kutur-kit/strict-css/Look";

import { space } from "../../src/design/tokens.css.ts";

export const s = {
  // Under a finger the calendar is 308px wide, which a 320px screen holds with 4px each side.
  page: Look.make({
    display: "grid",
    justifyItems: "start",
    paddingBlock: space.x6,
    paddingInline: space.x1,
  }),
};
