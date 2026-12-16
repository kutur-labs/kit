// A style module: what the browser tests draw to read a token as the browser computes it.
import * as Look from "@kutur-kit/strict-css/Look";

import { color, corners, palette, scale, type } from "../../src/design/tokens.css.ts";

/** A color token, on `color`, to compare with an element's computed color. */
export const swatches = {
  bg: Look.make({ color: color.bg }),
  bgHover: Look.make({ color: color.bgHover }),
  bgSubtle: Look.make({ color: color.bgSubtle }),
  border: Look.make({ color: color.border }),
  control: Look.make({ color: color.control }),
  field: Look.make({ color: color.field }),
  fg: Look.make({ color: color.fg }),
  fgMuted: Look.make({ color: color.fgMuted }),
  raised: Look.make({ color: color.raised }),
  surface: Look.make({ color: color.surface }),
  ring: Look.make({ color: color.ring }),
  accent: Look.make({ color: palette.accent }),
  onAccent: Look.make({ color: palette.onAccent }),
  danger: Look.make({ color: palette.danger }),
  onDanger: Look.make({ color: palette.onDanger }),
  // A tint of the tone around the swatch: read it within a toned element.
  toneSoft: Look.make({ color: color.toneSoft }),
  // The tone's label on a tint: read it within a toned element too.
  toneInk: Look.make({ color: color.toneInk }),
};

/** A weight of the type scale, on `fontWeight`. */
export const weights = {
  quiet: Look.make({ fontWeight: type.quiet }),
  text: Look.make({ fontWeight: type.text }),
};

/**
 * The two knobs a control's geometry follows, on properties whose computed value is the knob's:
 * the radius in pixels and the density as a number.
 */
export const knobs = Look.make({
  display: "none",
  flexGrow: scale.density,
  borderRadius: corners.radius,
});
