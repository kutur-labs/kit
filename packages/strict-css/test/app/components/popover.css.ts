// A style module: everything Popover's elements can be drawn with, a recipe each.
import * as Look from "../../../src/Look.ts";
import * as Part from "../../../src/Part.ts";
import * as Recipe from "../../../src/Recipe.ts";
import * as Facts from "../facts.ts";
import { arrows, free, motion, popup, positioned, surface, themes } from "../looks.css.ts";
import { time } from "../tokens.css.ts";

const parts = {
  backdrop: Part.make(Facts.backdrop, { tokens: themes }),
  popup: Part.make(Facts.popup, { tokens: themes }),
  // One element, two sets of facts. Each contract denies the insets the other's facts write,
  // so the two allow a caller the same keys and one `style` option serves both.
  arrowBlock: Part.make(Facts.arrow.block, {
    deny: ["display", "insetBlockStart", "insetBlockEnd"],
    tokens: themes,
  }),
  arrowInline: Part.make(Facts.arrow.inline, {
    deny: ["display", "insetInlineStart", "insetInlineEnd"],
    tokens: themes,
  }),
};

export const backdrop = Recipe.make(parts.backdrop, {
  base: Look.make({ position: "fixed", insetBlock: 0, insetInline: 0 }),
});

export const positioner = Recipe.make(positioned, { base: popup.positioner });

export const panel = Recipe.make(parts.popup, {
  base: Look.mergeAll(surface.raised, popup.panel, motion.origin, motion.pop),
  variants: {
    /** Leaving, or not yet in. */
    away: Recipe.flag(motion.away),
    /** Opened by the keyboard: no animation. It owns `transitionDuration`. */
    instant: Recipe.flag(Look.make({ animationDuration: "0s", transitionDuration: "0s" })),
  },
  compound: {
    // While `instant` is off, leaving has its own pace. Today the order of a list decides
    // between the two; here a second flag that set `transitionDuration` would be a type error.
    paced: {
      when: { away: true, instant: false },
      look: Look.make({ transitionDuration: time.instant }),
    },
  },
});

// effect/ui/kit writes the arrow's `left` while the popup is above or below its trigger, and
// its `top` while it is beside it: a recipe a contract, each with the sides it is drawn on.
export const arrowBlock = Recipe.make(parts.arrowBlock, {
  base: popup.arrow,
  variants: { side: arrows.block },
});

export const arrowInline = Recipe.make(parts.arrowInline, {
  base: popup.arrow,
  variants: { side: arrows.inline },
});

export const title = Recipe.make(free, { base: popup.title });

export const description = Recipe.make(free, { base: popup.description });
