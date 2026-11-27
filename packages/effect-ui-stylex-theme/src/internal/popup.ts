// Styles the anchored popups share, so that Popover, PreviewCard, Tooltip and DatePicker draw
// their popup, its arrow and its entry and exit alike.
import * as stylex from "@stylexjs/stylex";

import { color, motion, space } from "../tokens.stylex.ts";
import { closing } from "./closing.stylex.ts";

// A side of the diamond, and how far its centre lies inside the popup's edge.
const arrowSize = "0.75rem";

const arrowInset = `calc(100% - ${arrowSize} / 2)`;

// The entry of a part with no transition status: from base.closed's look to the part's own. An
// animation and not `@starting-style`, of which StyleX's runtime injection keeps only the first
// rule a page loads: under Vitest, which injects, a look entered through two of them would lose
// one.
const appear = stylex.keyframes({ from: { opacity: 0, scale: closing.scale } });

const fade = stylex.keyframes({ from: { opacity: 0 } });

export const popup = stylex.create({
  // As wide as its content up to a cap: @effect/ui-kit draws a popover's positioner inside a
  // portal it sizes to nothing, where a popup of automatic width would wrap at every word.
  // Positioned, for the arrow, which @effect/ui-kit places along the popup's edge. Take base.panel
  // and base.transition with it.
  panel: {
    position: "relative",
    inlineSize: "max-content",
    maxInlineSize: "min(20rem, 100vw - 2rem)",
    padding: space.md,
  },
  // @effect/ui-kit says when the trigger is scrolled or clipped out of view. The popup would
  // otherwise stay at the edge it last fitted, pointing at nothing.
  anchorHidden: { visibility: "hidden" },
  // After base.closed or popup.gone: a change @effect/ui-kit marks as instant, such as a popup
  // opened from the keyboard or closed with Escape, skips the fade.
  instant: { animationDuration: "0s", transitionDuration: "0s" },
  // A square turned to a diamond, centred on the popup's edge. Its top and left sides, which the
  // turn makes the two that point at the trigger, carry the popup's edge; the half inside the
  // popup covers the popup's ring between them. The sides take color.border, the ring's color.
  // Physical sides, as the turn is physical. It is 0.75rem across before the turn, so its tip
  // stands about 8.5px out of the popup: a `sideOffset` of 8 or more leaves it room.
  arrow: {
    boxSizing: "border-box",
    inlineSize: arrowSize,
    blockSize: arrowSize,
    borderColor: color.border,
    borderStyle: "solid",
    borderWidth: 0,
    borderTopWidth: 1,
    borderLeftWidth: 1,
    backgroundColor: color.surface,
  },
  // A part that @effect/ui-kit shows and hides without a transition status, such as a tooltip's
  // popup: it plays this animation each time the popover around it shows, and popup.gone is its
  // exit. Under reduced motion it fades at its open scale, as base.closed does.
  appears: {
    animationDuration: motion.fast,
    animationName: { default: appear, "@media (prefers-reduced-motion: reduce)": fade },
    animationTimingFunction: motion.easing,
  },
  // With `!state.open`, after popup.appears: the look the part leaves to, as base.closed.
  gone: {
    opacity: 0,
    scale: { default: closing.scale, "@media (prefers-reduced-motion: reduce)": "none" },
    transitionDuration: motion.instant,
  },
  // On the positioner of such a part, which is the popover the browser hides the moment the
  // component closes: it stays shown for popup.gone's motion.instant, so the exit plays.
  kept: {
    // oxlint-disable-next-line stylex/valid-styles -- the rule's list of properties lacks transition-behavior, which StyleX compiles
    transitionBehavior: "allow-discrete",
    transitionDuration: motion.instant,
    transitionProperty: "display, overlay",
  },
});

// The arrow's place across the popup's edge and its turn, by the side of the trigger the popup is
// on: @effect/ui-kit places it along the edge. On the logical sides the direction says which way
// the tip points.
const arrows = stylex.create({
  bottom: { bottom: arrowInset, rotate: "45deg" },
  top: { top: arrowInset, rotate: "225deg" },
  left: { left: arrowInset, rotate: "135deg" },
  right: { right: arrowInset, rotate: "-45deg" },
  "inline-start": {
    insetInlineStart: arrowInset,
    rotate: { default: "135deg", ":dir(rtl)": "-45deg" },
  },
  "inline-end": {
    insetInlineEnd: arrowInset,
    rotate: { default: "-45deg", ":dir(rtl)": "135deg" },
  },
});

/** An arrow, by the state every anchored popup's arrow has. */
export const arrow = (state: Readonly<{ side: keyof typeof arrows }>) => [
  popup.arrow,
  arrows[state.side],
];
