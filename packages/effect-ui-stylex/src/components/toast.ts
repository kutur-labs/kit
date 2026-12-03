// Toast: the elements of effect/ui/kit's ToastProvider, drawn. Raised notices in the corner at
// the end of the page's last line, the newest in front. At rest they lie stacked behind it, each
// a step smaller; the pointer or the keyboard on the stack, or a finger's tap on it, spreads them
// into a column, which effect/ui/kit reports as `expanded` and which also holds their timers.

import type { Not, Styled } from "../mechanism/style.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as Toast from "effect/ui/kit/Toast";

import * as stylex from "@stylexjs/stylex";

import { Cross } from "../design/icons.ts";
import { focus, popup, surface } from "../design/looks.ts";
import { color, font, layers, palette, shadow, space, time } from "../design/tokens.stylex.ts";
import { Button } from "./button.ts";

// The component itself is effect/ui/kit's: send `RequestedAdd`, `RequestedUpdate` and
// `RequestedClose` to it from any `update` below it.
export { ToastData, ToastProvider } from "effect/ui/kit/Toast";

export type { ToastItem } from "effect/ui/kit/Toast";

/** What `ToastProvider`'s view gets: its parts, the toasts, and whether the stack is spread. */
export type ToastParts = Component.Headless.Parts<typeof Toast.ToastProvider>;

// The room between two spread toasts, and how far each toast behind the front one peeks out
// above it while they are stacked.
const gap = space.x2;

const peek = "0.625rem";

const still = "@media (prefers-reduced-motion: reduce)";

const s = stylex.create({
  // The browser centres a popover over the page: this puts the stack in the corner at the end of
  // the last line. The toasts lie on its bottom edge and give it no height, so it takes the front
  // toast's, which effect/ui/kit measures: F6 focuses the stack itself, and its ring then
  // surrounds that toast.
  viewport: {
    insetBlock: `auto ${space.x4}`,
    insetInline: `auto ${space.x4}`,
    inlineSize: "min(22rem, 100vw - 2rem)",
    blockSize: "var(--toast-frontmost-height, 0px)",
    margin: 0,
    fontFamily: font.sans,
    fontSize: font.md,
    lineHeight: font.lineMd,
  },
  // Every toast lies on the viewport's bottom edge, the front one over the others. Stacked, each
  // behind it is moved up by a step, shrunk by one and as tall as the front one; spread, each is
  // moved up by the toasts in front of it and keeps its own height, both of which
  // effect/ui/kit measures. A box over the gap above it keeps the pointer on the stack between
  // two spread toasts.
  root: {
    // The surface's shadow as the edge under the ring, and its outline under forced colors,
    // where the ring is the outline.
    [layers.edge]: shadow.popup,
    outlineColor: {
      default: "transparent",
      "@media (forced-colors: active)": { default: "CanvasText", ":focus-visible": "Highlight" },
    },
    outlineOffset: {
      default: 2,
      "@media (forced-colors: active)": { default: -1, ":focus-visible": 2 },
    },
    outlineStyle: {
      default: "none",
      ":focus-visible": "solid",
      "@media (forced-colors: active)": "solid",
    },
    outlineWidth: {
      default: 2,
      "@media (forced-colors: active)": { default: 1, ":focus-visible": 2 },
    },
    position: "absolute",
    insetBlock: "auto 0",
    insetInline: 0,
    // oxlint-disable-next-line stylex/valid-styles -- the rule takes no calc over a custom property here, which StyleX compiles
    zIndex: "calc(1000 - var(--toast-index, 0))",
    display: "grid",
    blockSize: "var(--toast-frontmost-height, auto)",
    paddingBlock: space.x3,
    paddingInline: space.x4,
    overflow: "clip",
    overflowClipMargin: space.x1,
    transformOrigin: "50% 100%",
    translate: `0 calc(-1 * var(--toast-index, 0) * ${peek})`,
    scale: "calc(1 - var(--toast-index, 0) * 0.05)",
    transitionDuration: { default: time.slow, [still]: `${time.slow}, 0s, 0s, 0s, 0s` },
    transitionProperty: "opacity, translate, scale, height, transform",
    transitionTimingFunction: time.out,
    "::after": {
      content: '""',
      position: "absolute",
      insetInline: 0,
      bottom: "100%",
      blockSize: gap,
    },
  },
  // Spread, a toast takes its own height, so text a user spaces wider is never cut off.
  spread: {
    blockSize: "auto",
    translate: `0 calc(-1 * (var(--toast-offset-y, 0px) + var(--toast-index, 0) * ${gap}))`,
    scale: "none",
  },
  // A toast's first frame and its exit: from below its place, and faster out. A transform, which
  // adds to the stack's translate. Under reduced motion it fades where it lies.
  away: {
    opacity: 0,
    transform: { default: "translateY(100%)", [still]: "none" },
    transitionDuration: { default: time.instant, [still]: `${time.instant}, 0s, 0s, 0s, 0s` },
  },
  // A toast past the provider's limit, which effect/ui/kit makes inert.
  limited: { opacity: 0, pointerEvents: "none" },
  // The title over the description, the buttons at the end, centred on both. The content of a
  // toast behind the front one hides while the stack lies stacked; the attribute is the one
  // state the parts object does not carry per toast.
  content: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto auto",
    alignItems: "center",
    columnGap: space.x2,
    rowGap: space.x1,
    opacity: { default: null, ":is([data-behind])": 0 },
    transitionDuration: time.fast,
    transitionProperty: "opacity",
  },
  contentShown: { opacity: 1 },
  title: {
    gridColumnStart: 1,
    margin: 0,
    fontWeight: font.medium,
  },
  // An error's title takes the danger color.
  error: { color: palette.danger },
  description: {
    gridColumnStart: 1,
    margin: 0,
    color: color.fgMuted,
    fontWeight: font.quiet,
    textWrap: "pretty",
  },
  // The buttons stand on the title's line, and span the description's too where there is one,
  // so they centre on the text either way.
  action: { gridColumnStart: "2", gridRowStart: "1" },
  close: { gridColumnStart: "3", gridRowStart: "1" },
  spans: { gridRowEnd: "span 2" },
});

/**
 * The region the toasts lie in, in the corner at the end of the page's last line. It takes the
 * front toast's height, so F6, which focuses it, rings that toast.
 */
export const ToastViewport = <Msg>(
  h: Html.H<Msg>,
  stack: Pick<ToastParts, "viewport">,
  options: Styled<Not<"boxShadow">> = {},
) =>
  stack.viewport(
    h.div.attrs(stylex.attrs(focus.ring, surface.topLayer, s.viewport, options.style)),
  );

/**
 * One toast: a raised surface, as a popup's. It rises into its place and leaves faster, follows
 * the stack as it spreads and gathers, and takes Tab and Escape.
 */
export const ToastRoot = <Msg>(
  h: Html.H<Msg>,
  stack: Pick<ToastParts, "root" | "expanded">,
  toast: Toast.ToastItem,
  options: Styled<Not<"boxShadow" | "translate" | "scale" | "position">> = {},
) =>
  stack.root({
    element: h.div.attrs(
      stylex.attrs(
        surface.raised,
        // After the surface, whose shadow and forced-colors outline would replace the ring's. The
        // ring's gap is the toast's own fill, which the surface names: a toast lies over any part
        // of the page.
        focus.ring,
        s.root,
        stack.expanded && s.spread,
        toast.transitionStatus !== undefined && s.away,
        toast.limited && s.limited,
        options.style,
      ),
    ),
    toast,
  });

/** What a toast holds: its title over its description, and its buttons at the end. */
export const ToastContent = <Msg>(
  h: Html.H<Msg>,
  stack: Pick<ToastParts, "content" | "expanded">,
  toast: Toast.ToastItem,
  options: Styled = {},
) =>
  stack.content({
    element: h.div.attrs(stylex.attrs(s.content, stack.expanded && s.contentShown, options.style)),
    toast,
  });

/** The toast's title, in the danger color where its `type` is `"error"`. */
export const ToastTitle = <Msg>(
  h: Html.H<Msg>,
  stack: Pick<ToastParts, "title">,
  toast: Toast.ToastItem,
  options: Styled = {},
) =>
  stack.title({
    element: h.div.attrs(
      stylex.attrs(popup.title, s.title, toast.type === "error" && s.error, options.style),
    ),
    toast,
  });

/** The toast's description, under its title: quiet by weight and color. */
export const ToastDescription = <Msg>(
  h: Html.H<Msg>,
  stack: Pick<ToastParts, "description">,
  toast: Toast.ToastItem,
  options: Styled = {},
) =>
  stack.description({
    element: h.div.attrs(stylex.attrs(popup.description, s.description, options.style)),
    toast,
  });

/** A small button for the toast's own action, as "Undo". Chain its label on it. */
export const ToastAction = <Msg>(
  h: Html.H<Msg>,
  stack: Pick<ToastParts, "action">,
  toast: Toast.ToastItem,
  options: Readonly<{ onPress?: Msg | undefined }> = {},
) =>
  stack.action({
    element: Button(h, {
      size: "sm",
      onPress: options.onPress,
      style: [s.action, toast.description !== undefined && s.spans],
    }),
    toast,
  });

/** A quiet small button with a cross, at the toast's end, named `label`. */
export const ToastClose = <Msg>(
  h: Html.H<Msg>,
  stack: Pick<ToastParts, "close">,
  toast: Toast.ToastItem,
  options: Readonly<{ label?: string | undefined }> = {},
) =>
  stack
    .close({
      element: Button(h, {
        variant: "ghost",
        size: "sm",
        icon: "only",
        style: [s.close, toast.description !== undefined && s.spans],
      }),
      toast,
    })
    .attr("aria-label", options.label ?? "Dismiss")
    .children(Cross(h));
