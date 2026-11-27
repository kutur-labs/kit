import type { Html } from "@effect/ui/html";
// The Dialog look, apart from src/dialog.ts because Dialog, AlertDialog and Drawer draw its parts:
// the styles, the look and the corner button the three share.
import type { DialogStyle } from "@kutur-kit/effect-ui-stylex";

import { sx } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { color, fontSize, fontWeight, lineHeight, size, space } from "../tokens.stylex.ts";
import { base } from "./base.ts";
import { field } from "./field.ts";
import { close } from "./marks.ts";

// From the popup's top and end edges to the corner button's: it centres on the title's first line
// and keeps as far from the end edge as from the top.
const cornerInset = `calc(${space.lg} + (${lineHeight.lg} - ${size.control}) / 2)`;

export const styles = stylex.create({
  backdrop: { backgroundColor: color.overlay },
  // The backdrop covers the page, so it fades without base.closed's scale, which would uncover
  // the page's edges.
  unscaled: { scale: "none" },
  viewport: { display: "grid", placeItems: "center" },
  // A popup taller than the viewport scrolls inside it, and scrolling to its end leaves the page
  // still. Positioned, for the corner button.
  popup: {
    position: "relative",
    display: "grid",
    gap: space.xs,
    inlineSize: "min(28rem, 100vw - 2rem)",
    maxBlockSize: "calc(100dvh - 2rem)",
    padding: space.lg,
    overflowY: "auto",
    overscrollBehavior: "contain",
  },
  // Its end clears the corner button and the button's ring, which sit over the popup's padding.
  title: {
    margin: 0,
    paddingInlineEnd: `calc(${cornerInset} + ${size.control} + ${space.xs} - ${space.lg})`,
    fontSize: fontSize.lg,
    fontWeight: fontWeight.strong,
    letterSpacing: "-0.011em",
    lineHeight: lineHeight.lg,
    textWrap: "balance",
  },
  corner: { position: "absolute", insetBlockStart: cornerInset, insetInlineEnd: cornerInset },
});

/**
 * A centred popup over a dimmed page, both fading in and leaving faster. The backdrop enters as
 * slowly as the popup, because @effect/ui-kit waits for the popup's transitions only. The trigger
 * and each close button take the look of the theme's Button, so `dialog.close(h.button)` is a
 * button like any other in the popup.
 */
export const look = {
  trigger: [base.button, base.focusRing],
  backdrop: (state) => [
    base.transition,
    base.slowTransition,
    styles.backdrop,
    state.transitionStatus !== null && [base.closed, styles.unscaled],
  ],
  viewport: styles.viewport,
  popup: (state) => [
    base.panel,
    base.transition,
    base.slowTransition,
    styles.popup,
    state.transitionStatus !== null && base.closed,
  ],
  title: styles.title,
  description: field.description,
  close: [base.button, base.focusRing],
} satisfies DialogStyle.Styles;

/** The quiet corner button with an X that `Dialog`, `AlertDialog` and `Drawer` share. */
export const closeButton = <Msg>(h: Html.H<Msg>) =>
  h.button
    .class(sx(base.iconButton, base.quietButton, base.hitArea, styles.corner))
    .children(close(h));
