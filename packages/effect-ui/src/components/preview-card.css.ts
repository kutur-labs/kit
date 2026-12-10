// A style module: everything PreviewCard's elements can be drawn with, a recipe each. A link in
// running text, and a raised card with the surface, the corner and the motion of every popup of
// the package.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { hover } from "../design/conds.css.ts";
import {
  anchored,
  arrowed,
  arrows,
  corner,
  floating,
  focus,
  motion,
  origin,
  popup,
  positioned,
  ringed,
  surface,
} from "../design/looks.css.ts";
import { color, time } from "../design/tokens.css.ts";

/**
 * A link in running text: the text's color and font, underlined. The corner rounds its ring.
 * It stays on one line: the card is placed against the link's box, which a link broken over two
 * lines would cover half of.
 */
export const link = Recipe.make(ringed, {
  base: Look.merge(
    focus.ring,
    corner.item,
    Look.make({
      // The engine draws a link in LinkText where no look sets a color: the build reads this one.
      color: color.fg,
      textDecorationColor: { rest: color.borderStrong, [hover]: "currentColor" },
      textDecorationLine: "underline",
      textUnderlineOffset: "0.2em",
      textWrapMode: "nowrap",
      transitionDuration: time.instant,
      transitionProperty: Css.props("textDecorationColor"),
    }),
  ),
  variants: {
    /** Its card shows: the underline takes the text's color, as it does under the pointer. */
    previewed: Recipe.flag(Look.make({ textDecorationColor: "currentColor" })),
  },
});

/** The layer effect/ui/kit places beside the link. Its place is not an override's to set. */
export const positioner = Recipe.make(positioned, { base: anchored });

/**
 * The raised card: as wide as its content, 20rem at most. It fades and grows from the link and
 * leaves faster.
 */
export const card = Recipe.make(floating, {
  base: Look.merge(surface.raised, popup.panel, origin, motion.pop),
  variants: {
    /** Leaving, or not yet in. */
    away: Recipe.flag(Look.merge(motion.hidden, motion.shrunk)),
    /** A change effect/ui/kit marks as instant, such as Escape: no fade. */
    instant: Recipe.flag(popup.instant),
  },
  compound: {
    // Leaving has its own pace, unless there is none at all.
    brisk: { when: { away: true, instant: false }, look: motion.brisk },
  },
});

/**
 * A diamond on the card's edge that points at the link. effect/ui/kit writes its `left` while
 * the card is above or below the link, and its `top` while it is beside it: a recipe a contract.
 */
export const arrowBlock = Recipe.make(arrowed.block, {
  base: popup.arrow,
  variants: { side: arrows.block },
});

export const arrowInline = Recipe.make(arrowed.inline, {
  base: popup.arrow,
  variants: { side: arrows.inline },
});
