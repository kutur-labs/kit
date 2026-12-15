// A style module: the zone of a FileDrop. A well with a dashed edge that centres what it holds.
import * as Contrast from "@kutur-kit/strict-css/Contrast";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { corner, surfaces, themes, tones } from "../design/looks.css.ts";
import { color, device, font, space, textSize, type } from "../design/tokens.css.ts";

/** Each element's contract: an override made for one passes to that element alone. */
export const parts = {
  root: Part.make("@kutur-kit/effect-ui/FileDrop.root", Part.noFacts, { tokens: themes }),
};

/**
 * A dashed edge says files may be dropped here, where a solid one, or a shadow, says a surface.
 * It is the one border of the package, so it is a real one, which forced colors keep. The zone
 * sets the type of what it holds: the size of a control's text, quiet by weight and color.
 */
export const root = Recipe.make(parts.root, {
  base: Look.merge(
    surfaces.subtle,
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
      borderColor: color.fgMuted,
      fontSize: textSize.md,
      fontWeight: type.quiet,
      lineHeight: font.lineMd,
      textAlign: "center",
      textWrapStyle: "balance",
    }),
  ),
  variants: {
    /**
     * Files are dragged over it: a solid edge in the accent and the fill of a well under the
     * pointer, which the eye finds as the pointer brings them in. The fill is a surface, opaque,
     * so what lies on it is read over it.
     */
    over: Recipe.flag(
      Look.merge(tones.accent, surfaces.hovered, Look.make({ borderStyle: "solid" })),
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
    faded: {
      when: { disabled: true },
      look: Contrast.decorative(Look.make({ borderColor: color.border }), {
        because: "the disabled zone accepts no files",
      }),
    },
  },
});
