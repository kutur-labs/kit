// A style module: everything Popover's elements can be drawn with, a recipe each. A raised panel
// beside its trigger, with the surface, the corner and the motion of every popup of the package.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import * as Facts from "../design/facts.css.ts";
import { arrows, motion, origin, popup, reachable, surface, themes } from "../design/looks.css.ts";
import { stray } from "../design/open-in-sight.css.ts";
import { ground } from "../design/tokens.css.ts";

// The arrow on a block side. Its contract on an inline side is made of it (\`Part.also\`): one
// key, written once.
const arrowOnBlock = Part.make("@kutur-kit/ui/Popover.arrow", Facts.arrow.block, {
  deny: ["display", "insetBlockStart", "insetBlockEnd"],
  tokens: themes,
});

export const parts = {
  backdrop: Part.make("@kutur-kit/ui/Popover.backdrop", Facts.backdrop, { tokens: themes }),
  // It reads what its positioner writes, and a caller may set every property.
  popup: Part.make("@kutur-kit/ui/Popover.popup", Facts.popoverPopup, { tokens: themes }),
  positioner: Part.make("@kutur-kit/ui/Popover.positioner", Facts.positioner, {
    deny: ["display"],
    tokens: themes,
  }),
  arrowBlock: arrowOnBlock,
  // The arrow's other side: one element, styled with one override, of the key written once.
  arrowInline: Part.also(arrowOnBlock, Facts.arrow.inline, {
    deny: ["display", "insetInlineStart", "insetInlineEnd"],
    tokens: themes,
  }),
  title: Part.make("@kutur-kit/ui/Popover.title", Part.noFacts, { tokens: themes }),
  description: Part.make("@kutur-kit/ui/Popover.description", Part.noFacts, {
    tokens: themes,
  }),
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
export const positioner = Recipe.make(parts.positioner, { base: Look.empty });

/**
 * The raised panel: as wide as its content, 20rem at most. It fades and grows from the trigger
 * and leaves faster.
 */
export const panel = Recipe.make(parts.popup, {
  base: Look.merge(
    surface.raised,
    Look.replace(popup.panel, Look.make({ position: { rest: "relative", [stray]: "fixed" } })),
    Look.make({ marginInline: { [stray]: "auto" } }),
    origin,
    motion.pop,
    reachable,
  ),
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
export const arrowBlock = Recipe.make(parts.arrowBlock, {
  base: popup.arrow,
  variants: { side: arrows.block },
});

export const arrowInline = Recipe.make(parts.arrowInline, {
  base: popup.arrow,
  variants: { side: arrows.inline },
});

/** The heading that names the popover: the size of its text, set off by weight. */
export const title = Recipe.make(parts.title, { base: popup.title });

/** What describes the popover, quiet by weight and color. */
export const description = Recipe.make(parts.description, { base: popup.description });
