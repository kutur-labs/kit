// A style module: everything PreviewCard's elements can be drawn with, a recipe each. A link in
// running text, and a raised card with the surface, the corner and the motion of every popup of
// the package.
import * as Look from "@kutur-kit/strict-css/Look";
import * as Motion from "@kutur-kit/strict-css/Motion";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { hover } from "../design/conds.css.ts";
import * as Facts from "../design/facts.css.ts";
import {
  anchored,
  arrows,
  corner,
  focus,
  layered,
  motion,
  origin,
  popup,
  surface,
  themes,
} from "../design/looks.css.ts";
import { color, time } from "../design/tokens.css.ts";

/** Each element's contract: an override made for one passes to that element alone. */
// The arrow on a block side. Its contract on an inline side is made of it (\`Part.also\`): one
// key, written once.
const arrowOnBlock = Part.make("@kutur-kit/effect-ui/PreviewCard.arrow", Facts.arrow.block, {
  deny: ["display", "insetBlockStart", "insetBlockEnd"],
  tokens: themes,
});

export const parts = {
  link: Part.make("@kutur-kit/effect-ui/PreviewCard.link", Part.noFacts, {
    deny: ["boxShadow"],
    tokens: layered,
  }),
  positioner: Part.make("@kutur-kit/effect-ui/PreviewCard.positioner", Facts.positioner, {
    deny: ["display"],
    tokens: themes,
  }),
  card: Part.make("@kutur-kit/effect-ui/PreviewCard.card", Facts.popup, { tokens: themes }),
  arrowBlock: arrowOnBlock,
  // The arrow's other side: one element, styled with one override, of the key written once.
  arrowInline: Part.also(arrowOnBlock, Facts.arrow.inline, {
    deny: ["display", "insetInlineStart", "insetInlineEnd"],
    tokens: themes,
  }),
};

/**
 * A link in running text: the text's color and font, underlined. The corner rounds its ring.
 * It stays on one line: the card is placed against the link's box, which a link broken over two
 * lines would cover half of.
 */
export const link = Recipe.make(parts.link, {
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
    }),
    Motion.transitions(Motion.fade("textDecorationColor", time.instant)),
  ),
  variants: {
    /** Its card shows: the underline takes the text's color, as it does under the pointer. */
    previewed: Recipe.flag(Look.make({ textDecorationColor: "currentColor" })),
  },
});

/** The layer effect/ui/kit places beside the link. Its place is not an override's to set. */
export const positioner = Recipe.make(parts.positioner, { base: anchored });

/**
 * The raised card: as wide as its content, 20rem at most. It fades and grows from the link and
 * leaves faster.
 */
export const card = Recipe.make(parts.card, {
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
export const arrowBlock = Recipe.make(parts.arrowBlock, {
  base: popup.arrow,
  variants: { side: arrows.block },
});

export const arrowInline = Recipe.make(parts.arrowInline, {
  base: popup.arrow,
  variants: { side: arrows.inline },
});
