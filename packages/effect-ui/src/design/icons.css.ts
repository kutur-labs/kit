// A style module: the box of a glyph.
import * as Look from "@kutur-kit/strict-css/Look";

import { glyph } from "./tokens.css.ts";

/**
 * `1lh`: the line box of the text the icon sits by, so the two centre on one line and a
 * control's cap is the same number for both.
 */
export const icon = Look.make({
  display: "block",
  flexShrink: 0,
  inlineSize: glyph,
  blockSize: glyph,
});
