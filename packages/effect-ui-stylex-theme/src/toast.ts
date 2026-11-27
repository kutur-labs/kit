// @effect/ui-kit's ToastProvider, styled by the theme, with `restyle` and `closeIcon`.
import { ToastProvider as UiToastProvider } from "@effect/ui-kit/Toast";
import { ToastStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { closing } from "./internal/closing.stylex.ts";
import { field } from "./internal/field.ts";
import { close } from "./internal/marks.ts";
import { themed } from "./internal/themed.ts";
import { color, fontSize, fontWeight, lineHeight, motion, size, space } from "./tokens.stylex.ts";

// The room between two toasts.
const gap = space.sm;

// The stack moves over motion.slow and a toast leaves over motion.instant, as a dialog does.
// Under reduced motion a toast still fades, and its place and size change at once: the durations
// follow `transitionProperty`'s order.
const still = "@media (prefers-reduced-motion: reduce)";

const styles = stylex.create({
  // The browser centres a popover over the page: this puts the stack in the corner at the end of
  // the last line instead. The toasts are positioned against its bottom edge and give it no
  // height, so it takes the front toast's, which @effect/ui-kit measures: F6 focuses the stack
  // itself, and its ring then surrounds that toast, not an empty line under it. The ring is
  // further out than a toast's own, which Tab moves to, and inside the room between two toasts.
  viewport: {
    insetBlockStart: "auto",
    insetBlockEnd: space.lg,
    insetInlineStart: "auto",
    insetInlineEnd: space.lg,
    blockSize: "var(--toast-frontmost-height, 0px)",
    inlineSize: "min(22rem, 100vw - 2rem)",
    margin: 0,
    outlineOffset: space.xs,
  },
  // Every toast sits on the viewport's bottom edge, moved up by the height @effect/ui-kit measured
  // of the toasts in front of it, so the newest is at the bottom and the stack slides as toasts
  // come and go. The end padding matches the block padding, so the close button's X sits as far
  // from the end as the text from the start.
  root: {
    position: "absolute",
    insetBlockEnd: 0,
    insetInline: 0,
    paddingBlock: space.xs,
    paddingInlineStart: space.md,
    paddingInlineEnd: space.xs,
    transitionDuration: { default: motion.slow, [still]: `${motion.slow}, 0s, 0s` },
    transitionProperty: "opacity, translate, scale",
    transitionTimingFunction: motion.easing,
    translate: `0 calc(-1 * (var(--toast-offset-y, 0px) + var(--toast-index, 0) * ${gap}))`,
  },
  // A toast's first frame and its exit, as base.closed, whose one duration would also time the
  // slide under reduced motion.
  away: {
    opacity: 0,
    scale: { default: closing.scale, [still]: "none" },
    transitionDuration: { default: motion.instant, [still]: `${motion.instant}, 0s, 0s` },
  },
  // A toast past the provider's limit, which @effect/ui-kit makes inert.
  limited: { opacity: 0, pointerEvents: "none" },
  // The title and the buttons share the first line, at least one control tall, so a one-line
  // toast matches the close button beside it; the description takes a line of its own under them.
  content: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: space.sm,
    minBlockSize: size.control,
  },
  title: {
    flexBasis: 0,
    flexGrow: 1,
    minInlineSize: 0,
    fontSize: fontSize.md,
    fontWeight: fontWeight.medium,
    lineHeight: lineHeight.md,
  },
  error: { color: color.danger },
  // Under the title's line, whatever its place among the content's children.
  description: { order: 1, flexBasis: "100%", paddingBlockEnd: space.xs },
});

// Raised toasts in a column in a corner, the newest at the bottom, each fading in and out, with a
// quiet X to close it. The column always shows in full: `expanded`, which @effect/ui-kit sets
// while the pointer or the keyboard is on the stack, only holds the timers, and takes no look. A
// stack collapsed behind its front toast would leave the toasts behind it, which take focus,
// under that toast where no pointer reaches them.
const look = {
  viewport: [base.focusRing, styles.viewport],
  root: (state) => [
    base.panel,
    styles.root,
    base.focusRing,
    state.transitionStatus !== null && styles.away,
    state.limited && styles.limited,
  ],
  content: styles.content,
  title: (state) => [styles.title, state.type === "error" && styles.error],
  description: [field.description, styles.description],
  action: [base.button, base.focusRing],
  // The hit area squares off the rounded corners, which would otherwise miss the pointer.
  close: [base.button, base.iconButton, base.quietButton, base.hitArea, base.focusRing],
} satisfies ToastStyle.Styles;

// `ToastProvider`'s call signature, as @effect/ui-kit types a function that wraps a component.
// Named, so that this package's declarations follow the installed @effect/ui-kit and do not spell
// out the props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiToastProvider<Msg, RV, RF>>[0],
  options: Parameters<typeof UiToastProvider<Msg, RV, RF>>[1],
) => ReturnType<typeof UiToastProvider<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<ToastStyle.Styles>>(
  ...layers: ToastStyle.Layers<List, [typeof look]>
): Call => ToastStyle.styled(UiToastProvider, look, ...layers);

/**
 * @effect/ui-kit's `ToastProvider`, styled by the theme: call it in a view as you would
 * `ToastProvider`, and keep `ToastProvider` from `@effect/ui-kit` for `$.send`. The toasts are a
 * column in the corner at the end of the page's last line, the newest at the bottom. Draw each
 * toast's parts inside `content`, and its `close` button with `closeIcon`. A toast whose `type`
 * is `"error"` shows its title in `color.danger`.
 */
export const ToastProvider = themed(restyle, {
  /** An X for the `close` button, which needs an `aria-label` of yours. */
  closeIcon: close,
});
