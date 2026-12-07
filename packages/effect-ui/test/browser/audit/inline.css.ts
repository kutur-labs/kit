// A style module: the looks `inlineOverrides` is tested on.
import * as Look from "@kutur-kit/strict-css/Look";

import { hover } from "../../../src/design/conds.css.ts";

/** What a part that effect/ui/kit places is drawn with. */
export const placed = Look.make({
  insetInlineStart: "8px",
  maxBlockSize: "10rem",
  color: "#ff0000",
});

/** A key set under the pointer alone. */
export const hovered = Look.make({ insetBlockStart: { [hover]: "4px" } });
