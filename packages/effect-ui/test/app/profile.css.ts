// A style module: the looks of the page in profile.ts.
import * as Look from "@kutur-kit/strict-css/Look";

import { space } from "../../src/design/tokens.css.ts";

export const s = {
  page: Look.make({ maxInlineSize: "32rem", paddingBlock: "8rem", paddingInline: space.x6 }),
  text: Look.make({ marginBlock: 0, marginInline: 0 }),
};
