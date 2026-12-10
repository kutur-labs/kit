// A style module: the zone of a FileDrop. A well with a dashed edge that centres what it holds.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Token from "@kutur-kit/strict-css/Token";

import { forced } from "../design/conds.css.ts";
import { corner, free, tones } from "../design/looks.css.ts";
import { color, device, font, ground, space, type } from "../design/tokens.css.ts";

/**
 * A dashed edge says files may be dropped here, where a solid one, or a shadow, says a surface.
 * It is the one border of the package, so it is a real one, which forced colors keep. The zone
 * sets the type of what it holds: the size of a control's text, quiet by weight and color.
 */
export const root = Recipe.make(free, {
  base: Look.merge(
    Token.theme(ground, { fill: { rest: color.bgSubtle, [forced]: Css.system("Canvas") } }),
    corner.card,
    Look.make({
      boxSizing: "border-box",
      display: "grid",
      alignContent: "center",
      justifyItems: "center",
      gap: space.x3,
      minBlockSize: "10rem",
      paddingBlock: space.x6,
      paddingInline: space.x6,
      borderWidth: device.hair,
      borderStyle: "dashed",
      borderColor: color.borderStrong,
      backgroundColor: color.bgSubtle,
      color: color.fgMuted,
      fontSize: font.md,
      fontWeight: type.quiet,
      lineHeight: font.lineMd,
      textAlign: "center",
      textWrapStyle: "balance",
    }),
  ),
  variants: {
    /**
     * Files are dragged over it: a solid edge and a tint of the accent, which the eye finds as
     * the pointer brings them in.
     */
    over: Recipe.flag(
      Look.merge(
        tones.accent,
        Look.make({ borderStyle: "solid", backgroundColor: color.toneSoft, color: color.fg }),
      ),
    ),
    /**
     * A disabled zone still takes a drop, so the browser does not open the file: it keeps the
     * pointer, and says it takes nothing. The trigger inside dims itself, so nothing dims twice.
     */
    disabled: Recipe.flag(Look.make({ cursor: "not-allowed" })),
  },
  compound: {
    // The edge takes the ring's color under files, unless the zone is off: then it fades to a
    // hairline.
    lit: { when: { over: true, disabled: false }, look: Look.make({ borderColor: color.ring }) },
    faded: { when: { disabled: true }, look: Look.make({ borderColor: color.border }) },
  },
});
