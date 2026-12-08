// Drawer: the elements of effect/ui/kit's Drawer, drawn. Each takes the view's `h` and the parts
// `Drawer` hands its view, applies its own part and returns the element. `./drawer-provider`
// steps the page back while a drawer shows.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiDrawer from "effect/ui/kit/Drawer";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { Cross } from "../design/icons.ts";
import { Button } from "./button.ts";
import {
  area,
  backdrop,
  content,
  corner,
  description,
  footer,
  handle,
  header,
  popup,
  title,
  viewport,
} from "./drawer.css.ts";

// The component itself is effect/ui/kit's. The trigger is behaviour only: it takes a drawn
// `Button`, as `drawer.trigger(Button(h, { active: drawer.open }))`.
export { Drawer } from "effect/ui/kit/Drawer";

/** What `Drawer`'s view gets: its parts, and its state as plain values. */
export type DrawerParts = Component.Headless.Parts<typeof UiDrawer.Drawer>;

/** The direction a swipe sends a drawer away in, which is the edge it stands at. */
export type DrawerSwipeDirection = DrawerParts["swipeDirection"];

/** The dimmed layer behind the drawer, which fades as a swipe moves the drawer away. */
export const DrawerBackdrop = <Msg>(
  h: Html.H<Msg>,
  drawer: Pick<DrawerParts, "backdrop" | "transitionStatus" | "swiping">,
  options: Recipe.Options<typeof backdrop, "away" | "swiping"> = {},
) =>
  Style.on(h, "div", backdrop, {
    props: { away: drawer.transitionStatus !== null, swiping: drawer.swiping },
    override: options.style,
    part: drawer.backdrop,
  });

/** The layer the popup stands in, at the edge its swipe direction names. */
export const DrawerViewport = <Msg>(
  h: Html.H<Msg>,
  drawer: Pick<DrawerParts, "viewport">,
  options: Recipe.Options<typeof viewport> = {},
) => Style.on(h, "div", viewport, { override: options.style, part: drawer.viewport });

/** What `DrawerPopup` and `DrawerSheet` take. The sheet scrolls and moves by itself. */
export type DrawerPopupOptions = Recipe.Options<
  typeof popup,
  "edge" | "away" | "leaving" | "swiping"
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
  Style.on(h, "div", popup, {
    props: {
      edge: drawer.swipeDirection,
      away: drawer.transitionStatus !== null,
      leaving: drawer.transitionStatus === "ending",
      swiping: drawer.swiping,
    },
    override: options.style,
    part: drawer.popup,
  });

/** The grip at the free edge of a sheet at the top or the bottom. Decorative. */
export const DrawerHandle = <Msg>(h: Html.H<Msg>) =>
  Style.on(h, "div", handle).attr("aria-hidden", "true");

/** The part where a mouse drag selects text and starts no swipe: the sheet's content. */
export const DrawerContent = <Msg>(
  h: Html.H<Msg>,
  drawer: Pick<DrawerParts, "content">,
  options: Recipe.Options<typeof content> = {},
) => Style.on(h, "div", content, { override: options.style, part: drawer.content });

/**
 * A `<div>` for the title and the description. Beside a drawer at the left or the right, its end
 * padding is the corner button's room.
 */
export const DrawerHeader = <Msg>(
  h: Html.H<Msg>,
  drawer: Pick<DrawerParts, "swipeDirection">,
  options: Recipe.Options<typeof header, "clear"> = {},
) =>
  Style.on(h, "div", header, {
    props: { clear: drawer.swipeDirection === "left" || drawer.swipeDirection === "right" },
    override: options.style,
  });

/** The `<h2>` that names the drawer. */
export const DrawerTitle = <Msg>(
  h: Html.H<Msg>,
  drawer: Pick<DrawerParts, "title">,
  options: Recipe.Options<typeof title> = {},
) => Style.on(h, "h2", title, { override: options.style, part: drawer.title });

/** The `<p>` that describes the drawer. */
export const DrawerDescription = <Msg>(
  h: Html.H<Msg>,
  drawer: Pick<DrawerParts, "description">,
  options: Recipe.Options<typeof description> = {},
) => Style.on(h, "p", description, { override: options.style, part: drawer.description });

/** A `<div>` for the actions, the main one last. */
export const DrawerFooter = <Msg>(h: Html.H<Msg>, options: Recipe.Options<typeof footer> = {}) =>
  Style.on(h, "div", footer, { override: options.style });

/** A quiet button with a cross in the sheet's top corner at its end, named `label`. */
export const DrawerClose = <Msg>(
  h: Html.H<Msg>,
  drawer: Pick<DrawerParts, "close">,
  options: { readonly label?: string | undefined } = {},
) =>
  drawer
    .close(Button(h, { variant: "ghost", size: "sm", icon: "only", style: corner }))
    .attr("aria-label", options.label ?? "Close")
    .children(Cross(h));

const opposite = { up: "down", down: "up", left: "right", right: "left" } as const;

/**
 * A strip along an edge of the screen that a swipe opens the drawer from, outside the portal.
 * `swipeDirection` is the way the swipe moves, the opposite of the drawer's when left out.
 */
export const DrawerSwipeArea = <Msg>(
  h: Html.H<Msg>,
  drawer: Pick<DrawerParts, "swipeArea" | "swipeDirection">,
  options: {
    readonly swipeDirection?: DrawerSwipeDirection | undefined;
    readonly disabled?: boolean | undefined;
  } = {},
) => {
  const swipeDirection = options.swipeDirection ?? opposite[drawer.swipeDirection];

  return Style.on(h, "div", area, {
    props: { swipe: swipeDirection },
    part: (element) => drawer.swipeArea({ element, swipeDirection, disabled: options.disabled }),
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
  options: DrawerPopupOptions & {
    /** The name of the corner button. `"Close"` when left out, and `null` draws none. */
    readonly closeLabel?: string | null | undefined;
  } = {},
) => {
  const portal = drawer.portal(h.div);

  if (portal === undefined) return undefined;

  const edge = drawer.swipeDirection;
  const beside = edge === "left" || edge === "right";

  return Style.on(h, "div", content, {
    part: drawer.content,
    wrap: (drawn) =>
      portal.children(
        DrawerBackdrop(h, drawer),
        DrawerViewport(h, drawer).children(
          DrawerPopup(h, drawer, { style: options.style }).children(
            edge === "down" && DrawerHandle(h),
            drawn,
            edge === "up" && DrawerHandle(h),
            options.closeLabel !== null &&
              beside &&
              DrawerClose(h, drawer, { label: options.closeLabel ?? undefined }),
          ),
        ),
      ),
  });
};
