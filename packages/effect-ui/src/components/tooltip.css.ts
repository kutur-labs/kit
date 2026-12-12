// A style module: everything Tooltip's elements can be drawn with, a recipe each. A short label
// in the text's color beside what it describes: a small control's box, inverted, so it reads as
// a label of the page and not as a surface to act on.
import * as Css from "@kutur-kit/strict-css/Css";
import * as Forced from "@kutur-kit/strict-css/Forced";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";

import { squircle } from "../design/conds.css.ts";
import * as Facts from "../design/facts.css.ts";
import {
  anchored,
  arrows,
  edge,
  motion,
  popup as popups,
  sizes,
  surface,
  themes,
} from "../design/looks.css.ts";
import { box, font, palette, radius, shadow, size, type } from "../design/tokens.css.ts";

// The arrow on a block side. Its contract on an inline side is made of it (\`Part.also\`): one
// key, written once.
const arrowOnBlock = Part.make("@kutur-kit/effect-ui/Tooltip.arrow", Facts.arrow.block, {
  deny: ["display", "insetBlockStart", "insetBlockEnd"],
  tokens: themes,
});

export const parts = {
  // effect/ui/kit places the layer, and writes the `sideOffset` as its padding on the side that
  // faces the trigger. It stays shown for the label's exit, so its transition is its own too.
  positioner: Part.make("@kutur-kit/effect-ui/Tooltip.positioner", Facts.positioner, {
    deny: [
      "display",
      "paddingBlockStart",
      "paddingBlockEnd",
      "paddingInlineStart",
      "paddingInlineEnd",
      "transitionProperty",
      "transitionDuration",
    ],
    tokens: themes,
  }),
  // effect/ui/kit hides a closed popup with a rule any `display` would beat.
  popup: Part.make("@kutur-kit/effect-ui/Tooltip.popup", Part.noFacts, {
    deny: ["display"],
    tokens: themes,
  }),
  arrowBlock: arrowOnBlock,
  // The arrow's other side: one element, styled with one override, of the key written once.
  arrowInline: Part.also(arrowOnBlock, Facts.arrow.inline, {
    deny: ["display", "insetInlineStart", "insetInlineEnd"],
    tokens: themes,
  }),
};

/**
 * The layer effect/ui/kit places beside the trigger: a manual popover, which the browser hides
 * the moment the tooltip closes. It stays shown for the label's exit, so the exit plays.
 */
export const positioner = Recipe.make(parts.positioner, {
  base: Look.merge(surface.topLayer, anchored, popups.kept),
});

/**
 * The label. The box of a small control around its line: a one-line tooltip is as tall as a
 * small button under a mouse, and its text stands a label's inset from its ends. It takes no
 * pointer, so it does not grow to a finger's target. Inverted, with the drop of a filled
 * control; forced colors take the fill away, so there an outline inside it is its edge.
 */
export const label = Recipe.make(parts.popup, {
  base: Look.merge(
    sizes.sm,
    edge.forced,
    Look.merge(
      // Under forced colors the label is the page's pair, CanvasText on Canvas, written as such.
      // The engines force it there without the pair too (computed colors, round c2), but axe-core
      // reads the author's text over the forced fill and fails the gallery's audit without it.
      Surface.own({
        label: "tooltip",
        fill: palette.fg,
        ink: palette.bg,
        forced: Forced.pair("canvas"),
      }),
      Look.make({
        position: "relative",
        boxSizing: "border-box",
        maxInlineSize: Css.min("16rem", Css.minus("100vw", "2rem")),
        paddingBlock: size.labelCap,
        paddingInline: size.labelPad,
        borderRadius: { rest: radius.label, [squircle]: radius.labelSmooth },
        cornerShape: radius.curve,
        boxShadow: shadow.lift,
        fontFamily: type.sans,
        fontSize: box.font,
        fontWeight: font.regular,
        lineHeight: box.line,
        textWrapStyle: "balance",
      }),
    ),
    // effect/ui/kit gives a tooltip no transition status, so its entry is an animation.
    popups.appears,
  ),
  variants: {
    /** Closed: the look it leaves to, while its positioner stays. */
    gone: Recipe.flag(
      Look.merge(motion.hidden, motion.shrunk, Look.replace(motion.pop, motion.brisk)),
    ),
  },
});

/** A diamond on the label's edge that points at the trigger, in the label's fill. */
export const arrowBlock = Recipe.make(parts.arrowBlock, {
  base: popups.arrow,
  variants: { side: arrows.block },
});

export const arrowInline = Recipe.make(parts.arrowInline, {
  base: popups.arrow,
  variants: { side: arrows.inline },
});
