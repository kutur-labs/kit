// The trigger and the panel a Collapsible and an Accordion's item share: the item's panel is a
// Collapsible's, with custom properties under its own name.
import * as stylex from "@stylexjs/stylex";

import { color, fontSize, lineHeight, motion, size, space } from "../tokens.stylex.ts";
import { base } from "./base.ts";

const styles = stylex.create({
  // A row in the text color: the label at the start and, when the view draws one, a chevron
  // space.sm from the end. The block padding is what centres one line in size.control, so a label
  // that wraps keeps that room. It does not shrink on a press, as base.button does: across a
  // full-width row the edges would visibly jump.
  trigger: {
    justifyContent: "space-between",
    inlineSize: "100%",
    paddingBlock: `calc((${size.control} - ${lineHeight.md}) / 2 - 1px)`,
    paddingInlineEnd: space.sm,
    color: color.text,
    textAlign: "start",
    scale: null,
  },
  // Flat, because it clips its content to its box while it opens and closes. Its text lines up
  // with the trigger's, inside the trigger's edge, which also keeps the focus rings of links and
  // buttons in the panel clear of that clip. It has no block padding, which would keep a closing
  // panel from reaching no height: the room above and below its content is two boxes of its own,
  // which the clip hides with the rest.
  //
  // @effect/ui-kit measures the content and gives its size as a custom property, in pixels while
  // the panel opens and closes and `auto` otherwise, and waits for the transition this style
  // starts. The height's is movement and stops under reduced motion; the fade stays.
  //
  // With `hiddenUntilFound`, @effect/ui-kit keeps `data-starting-style` on the closed panel and
  // removes it in the browser when find-in-page reveals a match, before the view renders again:
  // a closed look that came from the state would leave the match without a size until then. So
  // the first frame's look reads the attribute, and the exit's comes from the state.
  panel: {
    overflow: "hidden",
    paddingInline: `calc(${space.md} + 1px)`,
    color: color.muted,
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
    // oxlint-disable-next-line kit/effect-ui-stylex-condition-key -- a mount removes this attribute in the browser on a find-in-page match, which no state follows
    opacity: { default: null, ":is([data-starting-style])": 0 },
    transitionDuration: {
      default: motion.fast,
      "@media (prefers-reduced-motion: reduce)": `0s, ${motion.fast}`,
    },
    transitionProperty: "height, opacity",
    transitionTimingFunction: motion.easing,
    "::before": { content: '""', display: "block", blockSize: space.xs },
    "::after": { content: '""', display: "block", blockSize: space.md },
  },
  collapsible: {
    // oxlint-disable-next-line kit/effect-ui-stylex-condition-key -- as the panel's opacity
    height: { default: "var(--collapsible-panel-height)", ":is([data-starting-style])": 0 },
  },
  accordion: {
    // oxlint-disable-next-line kit/effect-ui-stylex-condition-key -- as the panel's opacity
    height: { default: "var(--accordion-panel-height)", ":is([data-starting-style])": 0 },
  },
  leaving: { height: 0, opacity: 0 },
});

/** The button that opens and closes a panel: a full-width quiet button, filled on hover. */
export const trigger = (state: Readonly<{ disabled: boolean }>) => [
  base.button,
  base.quietButton,
  base.focusRing,
  styles.trigger,
  state.disabled && base.disabledButton,
];

/**
 * A panel that opens and closes over its height and fades, by the name of the component whose
 * custom properties it reads.
 */
export const panel =
  (owner: "collapsible" | "accordion") =>
  (state: Readonly<{ transitionStatus: "starting" | "ending" | null }>) => [
    styles.panel,
    styles[owner],
    state.transitionStatus === "ending" && styles.leaving,
  ];
