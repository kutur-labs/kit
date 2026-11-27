// @effect/ui-kit's ScrollArea, styled by the theme, with `restyle`.
import { ScrollArea as UiScrollArea } from "@effect/ui-kit/ScrollArea";
import { ScrollAreaStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { themed } from "./internal/themed.ts";
import { color, motion, size } from "./tokens.stylex.ts";

// A scrollbar's thickness, five eighths of a mark, so it follows a preset that resizes the marks:
// 10px at the default size.mark, of which the thumb takes 6.
const thickness = `calc(${size.mark} * 0.625)`;

const styles = stylex.create({
  // As a grid or flex item it may be narrower than what it holds, which is what it scrolls: an
  // item is otherwise at least as wide as its content.
  root: { minInlineSize: 0 },
  // Fills the root, which the app sizes. Scrolling to its end leaves the page still. The keyboard
  // focuses it while it scrolls; the ring is drawn inside, where the root cannot clip it.
  viewport: { blockSize: "100%", outlineOffset: -2, overscrollBehavior: "contain" },
  // Shows while the pointer is over the area or the viewport scrolls, and fades out after: a
  // transition takes the duration of the style it runs to. @effect/ui-kit keeps the thumb inside
  // this padding. A flex container along its orientation, so the thumb, whose length
  // @effect/ui-kit sets, is as thick as the room inside the padding.
  scrollbar: {
    display: "flex",
    boxSizing: "border-box",
    padding: 2,
    opacity: 0,
    transitionDuration: motion.slow,
    transitionProperty: "opacity",
    transitionTimingFunction: motion.easing,
  },
  vertical: { flexDirection: "column", inlineSize: thickness },
  horizontal: { blockSize: thickness },
  shown: { opacity: 1, transitionDuration: motion.instant },
  // In color.control, the 3:1 of WCAG 1.4.11 on the surface, which forced colors turn into the
  // text's color.
  thumb: { borderRadius: 9999, backgroundColor: color.control },
});

// A viewport without the browser's scrollbars, and thin round thumbs along its end and bottom
// edges that show under the pointer and while it scrolls.
const look = {
  root: styles.root,
  // The viewport's inset offset comes after the ring's own.
  viewport: [base.focusRing, styles.viewport],
  scrollbar: (state) => [
    styles.scrollbar,
    state.orientation === "vertical" ? styles.vertical : styles.horizontal,
    (state.hovering || state.scrolling) && styles.shown,
  ],
  thumb: styles.thumb,
} satisfies ScrollAreaStyle.Styles;

// `ScrollArea`'s call signature, as @effect/ui-kit types a function that wraps a component.
// Named, so that this package's declarations follow the installed @effect/ui-kit and do not spell
// out the props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiScrollArea<Msg, RV, RF>>[0],
  options: Parameters<typeof UiScrollArea<Msg, RV, RF>>[1],
) => ReturnType<typeof UiScrollArea<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<ScrollAreaStyle.Styles>>(
  ...layers: ScrollAreaStyle.Layers<List, [typeof look]>
): Call => ScrollAreaStyle.styled(UiScrollArea, look, ...layers);

/**
 * @effect/ui-kit's `ScrollArea`, styled by the theme: call it in a view as you would
 * `ScrollArea`, and keep `ScrollArea` from `@effect/ui-kit` for what names the component. Give
 * the root a height, with a class of your own or a layer: the viewport fills it. The scrollbars
 * show while the pointer is over the area or it scrolls.
 */
export const ScrollArea = themed(restyle, {});
