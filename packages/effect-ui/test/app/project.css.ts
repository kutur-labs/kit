// A style module: the looks of the page in project.ts.
import * as Look from "@kutur-kit/strict-css/Look";

import { space } from "../../src/design/tokens.css.ts";

export const s = {
  // Room around the control: effect/ui/kit keeps a popup off the viewport's edges, and lays a
  // list over its trigger only where the trigger is clear of them.
  page: Look.make({
    display: "grid",
    justifyItems: "start",
    gap: space.x2,
    paddingBlock: "8rem",
    paddingInline: space.x6,
  }),
};
