// A style module: everything Popover's elements can be drawn with, a recipe each. A raised panel
// beside its trigger, with the surface, the corner and the motion of every popup of the package.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import * as Facts from "../design/facts.css.ts";
import {
  anchored,
  arrowed,
  arrows,
  free,
  motion,
  origin,
  popup,
  positioned,
  surface,
  themes,
} from "../design/looks.css.ts";
import { ground } from "../design/tokens.css.ts";

const parts = {
  backdrop: Part.make(Facts.backdrop, { tokens: themes }),
  // It reads what its positioner writes, and a caller may set every property.
  popup: Part.make(Facts.popoverPopup, { tokens: themes }),
};

/**
 * A modal popover's layer over the page, which takes the presses outside the popup. A popover
 * dims nothing.
 */
// A box taken out of the flow with no fill names what it lies on: the page (S1.3).
export const backdrop = Recipe.make(parts.backdrop, {
  base: Look.make({ on: [ground], position: "fixed", insetBlock: 0, insetInline: 0 }),
});

/** The layer effect/ui/kit places beside the trigger. Its place is not an override's to set. */
export const positioner = Recipe.make(positioned, { base: anchored });

/**
 * The raised panel: as wide as its content, 20rem at most. It fades and grows from the trigger
 * and leaves faster.
 */
export const panel = Recipe.make(parts.popup, {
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
 * A diamond on the popup's edge that points at the trigger, in the popup's fill and hairline.
 * effect/ui/kit writes the arrow's `left` while the popup is above or below its trigger, and
 * its `top` while it is beside it: a recipe a contract, each with the sides it is drawn on.
 */
export const arrowBlock = Recipe.make(arrowed.block, {
  base: popup.arrow,
  variants: { side: arrows.block },
});

export const arrowInline = Recipe.make(arrowed.inline, {
  base: popup.arrow,
  variants: { side: arrows.inline },
});

/** The heading that names the popover: the size of its text, set off by weight. */
export const title = Recipe.make(free, { base: popup.title });

/** What describes the popover, quiet by weight and color. */
export const description = Recipe.make(free, { base: popup.description });
