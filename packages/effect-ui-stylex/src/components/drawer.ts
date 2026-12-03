// Drawer: the elements of effect/ui/kit's Drawer, drawn. A modal sheet at an edge of the screen
// that slides in from it and follows a swipe back out, with a Dialog's surface, header, footer
// and corner button. `./drawer-provider` steps the page back while a drawer shows.

import type { Not, Styled } from "../mechanism/style.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as Drawer from "effect/ui/kit/Drawer";

import * as stylex from "@stylexjs/stylex";

import { Cross } from "../design/icons.ts";
import { modal, motion, surface, text } from "../design/looks.ts";
import { color, radius, size, space, time } from "../design/tokens.stylex.ts";
import { Button } from "./button.ts";

// The component itself is effect/ui/kit's. The trigger is behaviour only: it takes a drawn
// `Button`, as `drawer.trigger(Button(h, { active: drawer.open }))`.
export { Drawer } from "effect/ui/kit/Drawer";

/** What `Drawer`'s view gets: its parts, and its state as plain values. */
export type DrawerParts = Component.Headless.Parts<typeof Drawer.Drawer>;

/** The direction a swipe sends a drawer away in, which is the edge it stands at. */
export type DrawerSwipeDirection = DrawerParts["swipeDirection"];

// A drawer crosses more of the screen than a dialog grows by: twice the slow time in, the slow
// time out. effect/ui/kit writes how fast a swipe was as `--drawer-swipe-strength`, 0.1 to 1,
// which shortens the way back to rest.
const entering = `calc(2 * ${time.slow})`;

const settling = `calc(var(--drawer-swipe-strength, 1) * ${entering})`;

// Where the drawer rests: at the snap point effect/ui/kit gives it, moved by the swipe that
// holds it.
const restingY =
  "0 calc(var(--drawer-snap-point-offset, 0px) + var(--drawer-swipe-movement-y, 0px))";

const restingX = "var(--drawer-swipe-movement-x, 0px) 0";

const still = "@media (prefers-reduced-motion: reduce)";

// The modal corner where the sheet faces the page, and none where it meets the screen's edge.
const round = (corners: (r: string) => string) => ({
  default: corners(radius.modal),
  "@supports (corner-shape: squircle)": corners(radius.modalSmooth),
});

const s = stylex.create({
  // The dialog's scrim, which a swipe fades by how far it has moved the drawer.
  backdrop: {
    opacity: "calc(1 - var(--drawer-swipe-progress, 0))",
    transitionDuration: entering,
  },
  // Under the finger, the backdrop follows at once, and so does the popup: effect/ui/kit also
  // turns its transition off inline.
  swiping: { transitionDuration: "0s" },
  // The popup places itself in it, at the edge its swipe direction names.
  viewport: { position: "fixed", inset: 0, display: "grid" },
  // A sheet: its handle over its content. A sheet taller than the screen scrolls inside it.
  // Positioned, for the corner button.
  popup: {
    position: "relative",
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr)",
    alignContent: "start",
    gap: space.x4,
    paddingBlock: space.x6,
    paddingInline: space.x6,
    // oxlint-disable-next-line kit/effect-ui-look-level -- DrawerPopup's `style` excludes overflow
    overflowY: "auto",
    overscrollBehavior: "contain",
    transitionDuration: settling,
    transitionProperty: "translate, opacity",
    transitionTimingFunction: time.out,
  },
  // The exit's time, for the popup and the backdrop alike.
  leaving: { transitionDuration: time.slow },
  // A sheet across the bottom or the top: as wide as the screen, square where it meets the edge
  // and clear of what the device draws over that edge.
  down: {
    alignSelf: "end",
    maxBlockSize: "calc(100dvh - 2rem)",
    paddingBlock: `${space.x3} calc(${space.x6} + env(safe-area-inset-bottom, 0px))`,
    borderRadius: round((r) => `${r} ${r} 0 0`),
    translate: restingY,
  },
  up: {
    alignSelf: "start",
    maxBlockSize: "calc(100dvh - 2rem)",
    paddingBlock: `calc(${space.x6} + env(safe-area-inset-top, 0px)) ${space.x3}`,
    borderRadius: round((r) => `0 0 ${r} ${r}`),
    translate: restingY,
  },
  // A drawer down the left or the right side. Physical sides, as the swipe's direction is.
  left: {
    justifySelf: "left",
    inlineSize: "min(24rem, 100vw - 3rem)",
    borderRadius: round((r) => `0 ${r} ${r} 0`),
    translate: restingX,
  },
  right: {
    justifySelf: "right",
    inlineSize: "min(24rem, 100vw - 3rem)",
    borderRadius: round((r) => `${r} 0 0 ${r}`),
    translate: restingX,
  },
  // The grip of a sheet at the top or the bottom: a short bar centred on its free edge, which
  // tells a finger it can be swiped. It is drawn, not a control.
  handle: {
    justifySelf: "center",
    inlineSize: space.x10,
    blockSize: "0.3125rem",
    borderRadius: radius.full,
    backgroundColor: color.border,
    forcedColorAdjust: "none",
  },
  // The part where a mouse drag selects text and starts no swipe.
  content: { display: "grid", gap: space.x4, minInlineSize: 0 },
  // A strip along the edge the drawer comes from, as thick as a target. effect/ui/kit lets
  // presses through it while it takes no swipe.
  area: { position: "fixed" },
});

// The popup's first frame and its exit, off the edge its swipe direction names. Under reduced
// motion it stays where it rests and fades.
const away = stylex.create({
  down: {
    opacity: { default: null, [still]: 0 },
    translate: { default: "0 100%", [still]: restingY },
  },
  up: {
    opacity: { default: null, [still]: 0 },
    translate: { default: "0 -100%", [still]: restingY },
  },
  left: {
    opacity: { default: null, [still]: 0 },
    translate: { default: "-100% 0", [still]: restingX },
  },
  right: {
    opacity: { default: null, [still]: 0 },
    translate: { default: "100% 0", [still]: restingX },
  },
});

// A swipe area at the edge its swipe moves away from.
const areas = stylex.create({
  // oxlint-disable-next-line kit/effect-ui-look-level -- DrawerSwipeArea takes no `style`
  up: { insetInline: 0, bottom: 0, blockSize: size.target },
  // oxlint-disable-next-line kit/effect-ui-look-level -- DrawerSwipeArea takes no `style`
  down: { insetInline: 0, top: 0, blockSize: size.target },
  // oxlint-disable-next-line kit/effect-ui-look-level -- DrawerSwipeArea takes no `style`
  left: { insetBlock: 0, right: 0, inlineSize: size.target },
  // oxlint-disable-next-line kit/effect-ui-look-level -- DrawerSwipeArea takes no `style`
  right: { insetBlock: 0, left: 0, inlineSize: size.target },
});

/** The dimmed layer behind the drawer, which fades as a swipe moves the drawer away. */
export const DrawerBackdrop = <Msg>(
  h: Html.H<Msg>,
  drawer: Pick<DrawerParts, "backdrop" | "transitionStatus" | "swiping">,
  options: Readonly<{
    style?: stylex.StyleXStyles<{ backgroundColor?: string; backdropFilter?: string }> | undefined;
  }> = {},
) =>
  drawer.backdrop(
    h.div.attrs(
      stylex.attrs(
        surface.scrim,
        motion.pop,
        s.backdrop,
        drawer.transitionStatus !== null && [motion.away, motion.unscaled, s.leaving],
        drawer.swiping && s.swiping,
        options.style,
      ),
    ),
  );

/** The layer the popup stands in, at the edge its swipe direction names. */
export const DrawerViewport = <Msg>(
  h: Html.H<Msg>,
  drawer: Pick<DrawerParts, "viewport">,
  options: Styled = {},
) => drawer.viewport(h.div.attrs(stylex.attrs(s.viewport, options.style)));

/** What `DrawerPopup` and `DrawerSheet` take. The sheet scrolls and moves by itself. */
export type DrawerPopupOptions = Styled<
  Not<"overflow" | "overflowX" | "overflowY" | "translate" | "transitionDuration">
>;

/**
 * The sheet at the edge `swipeDirection` names, the bottom by default: it slides in from that
 * edge, follows a swipe and leaves the way it came. A modal surface, square where it meets the
 * screen's edge.
 */
export const DrawerPopup = <Msg>(
  h: Html.H<Msg>,
  drawer: Pick<DrawerParts, "popup" | "transitionStatus" | "swipeDirection" | "swiping">,
  options: DrawerPopupOptions = {},
) =>
  drawer.popup(
    h.div.attrs(
      stylex.attrs(
        surface.raised,
        surface.modal,
        s.popup,
        s[drawer.swipeDirection],
        drawer.transitionStatus !== null && away[drawer.swipeDirection],
        drawer.transitionStatus === "ending" && s.leaving,
        drawer.swiping && s.swiping,
        options.style,
      ),
    ),
  );

/** The grip at the free edge of a sheet at the top or the bottom. Decorative. */
export const DrawerHandle = <Msg>(h: Html.H<Msg>) =>
  h.div.attrs({ "aria-hidden": "true", ...stylex.attrs(s.handle) });

/** The part where a mouse drag selects text and starts no swipe: the sheet's content. */
export const DrawerContent = <Msg>(
  h: Html.H<Msg>,
  drawer: Pick<DrawerParts, "content">,
  options: Styled = {},
) => drawer.content(h.div.attrs(stylex.attrs(s.content, options.style)));

/**
 * A `<div>` for the title and the description. Beside a drawer at the left or the right, its end
 * padding is the corner button's room.
 */
export const DrawerHeader = <Msg>(
  h: Html.H<Msg>,
  drawer: Pick<DrawerParts, "swipeDirection">,
  options: Styled<Not<"paddingInline">> = {},
) =>
  h.div.attrs(
    stylex.attrs(
      modal.header,
      (drawer.swipeDirection === "left" || drawer.swipeDirection === "right") && modal.clear,
      options.style,
    ),
  );

/** The `<h2>` that names the drawer. */
export const DrawerTitle = <Msg>(
  h: Html.H<Msg>,
  drawer: Pick<DrawerParts, "title">,
  options: Styled = {},
) => drawer.title(h.h2.attrs(stylex.attrs(text.title, options.style)));

/** The `<p>` that describes the drawer. */
export const DrawerDescription = <Msg>(
  h: Html.H<Msg>,
  drawer: Pick<DrawerParts, "description">,
  options: Styled = {},
) => drawer.description(h.p.attrs(stylex.attrs(text.muted, options.style)));

/** A `<div>` for the actions, the main one last. */
export const DrawerFooter = <Msg>(h: Html.H<Msg>, options: Styled = {}) =>
  h.div.attrs(stylex.attrs(modal.footer, options.style));

/** A quiet button with a cross in the sheet's top corner at its end, named `label`. */
export const DrawerClose = <Msg>(
  h: Html.H<Msg>,
  drawer: Pick<DrawerParts, "close">,
  options: Readonly<{ label?: string | undefined }> = {},
) =>
  drawer
    .close(Button(h, { variant: "ghost", size: "sm", icon: "only", style: modal.corner }))
    .attr("aria-label", options.label ?? "Close")
    .children(Cross(h));

/**
 * A strip along an edge of the screen that a swipe opens the drawer from, outside the portal.
 * `swipeDirection` is the way the swipe moves, the opposite of the drawer's when left out.
 */
export const DrawerSwipeArea = <Msg>(
  h: Html.H<Msg>,
  drawer: Pick<DrawerParts, "swipeArea" | "swipeDirection">,
  options: Readonly<{ swipeDirection?: DrawerSwipeDirection | undefined; disabled?: boolean }> = {},
) => {
  const opposite = { up: "down", down: "up", left: "right", right: "left" } as const;
  const direction = options.swipeDirection ?? opposite[drawer.swipeDirection];

  return drawer.swipeArea({
    element: h.div.attrs(stylex.attrs(s.area, areas[direction])),
    swipeDirection: direction,
    disabled: options.disabled,
  });
};

/**
 * The whole drawer: chain the sheet's content on it, and it draws the portal, the backdrop, the
 * viewport and the sheet around it, a grip on a sheet at the top or the bottom, and a close
 * button in its corner. `undefined` while the drawer is closed.
 */
export const DrawerSheet = <Msg>(
  h: Html.H<Msg>,
  drawer: Pick<
    DrawerParts,
    | "portal"
    | "backdrop"
    | "viewport"
    | "popup"
    | "content"
    | "close"
    | "transitionStatus"
    | "swipeDirection"
    | "swiping"
  >,
  options: DrawerPopupOptions &
    Readonly<{
      /** The name of the corner button. `"Close"` when left out, and `null` draws none. */
      closeLabel?: string | null | undefined;
    }> = {},
) => {
  const portal = drawer.portal(h.div);

  if (portal === undefined) return undefined;

  const across = drawer.swipeDirection === "down" || drawer.swipeDirection === "up";

  return DrawerContent(h, drawer).forward((content) =>
    portal.children(
      DrawerBackdrop(h, drawer),
      DrawerViewport(h, drawer).children(
        DrawerPopup(h, drawer, options).children(
          across && drawer.swipeDirection === "down" && DrawerHandle(h),
          content,
          across && drawer.swipeDirection === "up" && DrawerHandle(h),
          options.closeLabel !== null &&
            !across &&
            DrawerClose(h, drawer, { label: options.closeLabel ?? undefined }),
        ),
      ),
    ),
  );
};
