// Popover: the elements of effect/ui/kit's Popover, drawn. Each takes the view's `h` and the
// parts `Popover` hands its view, applies its own part and returns the element.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiPopover from "effect/ui/kit/Popover";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { OpenInSight, seekFor } from "../design/open-in-sight.ts";
import {
  arrowBlock,
  arrowInline,
  backdrop,
  description,
  panel,
  positioner,
  title,
} from "./popover.css.ts";

// The component itself is effect/ui/kit's. Its trigger is behaviour only: it takes a drawn
// `Button`, as `popover.trigger({ element: Button(h, { active: popover.open }) })`.
export { Popover, PopoverTrigger } from "effect/ui/kit/Popover";

/** What `Popover`'s view gets: its parts, and its state as plain values. */
export type PopoverParts = Component.Headless.Parts<typeof UiPopover.Popover>;

/**
 * A layer over the page that takes every press outside the popup, which then closes it: draw it
 * in the portal for a popover the page behind should not answer while it shows, as a modal one.
 * `PopoverContent` draws none, so the page stays usable. `undefined` when there is none.
 */
export const PopoverBackdrop = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "backdrop">,
  options: Recipe.Options<typeof backdrop> = {},
) => Style.on(h, "div", backdrop, { override: options.style, part: popover.backdrop });

/**
 * The layer effect/ui/kit places beside the trigger. Its place is not an override's to set. It
 * brings a trigger that is out of sight back as the popup opens, and closes a popup that nobody
 * can see, unless the parts it is given leave out `open`.
 */
export const PopoverPositioner = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "positioner"> &
    Partial<Pick<PopoverParts, "open" | "openMethod" | "openReason">>,
  options: Recipe.Options<typeof positioner> = {},
) =>
  Style.on(h, "div", positioner, { override: options.style, part: popover.positioner }).children(
    // effect/ui/kit gives a popover that hovering opened no method.
    OpenInSight(h, {
      props: {
        open: popover.open === true,
        seek: popover.openReason === "trigger-hover" ? "nothing" : seekFor(popover.openMethod),
      },
    }),
  );

/** What `PopoverPopup` and `PopoverContent` take: an override of the panel. */
export type PopoverPopupOptions = Recipe.Options<typeof panel, "away" | "instant">;

// What the kit's state is to the panel's recipe, for the popup alone and in its portal.
const panelProps = (popover: Pick<PopoverParts, "transitionStatus" | "instant">) => ({
  away: popover.transitionStatus !== null,
  instant: popover.instant !== undefined,
});

/**
 * The raised panel: as wide as its content, 20rem at most. It fades and grows from the trigger
 * and leaves faster; a change effect/ui/kit marks as instant, such as Escape, skips both.
 */
export const PopoverPopup = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "popup" | "transitionStatus" | "instant">,
  options: PopoverPopupOptions = {},
) =>
  Style.on(h, "div", panel, {
    props: panelProps(popover),
    override: options.style,
    part: popover.popup,
  });

/**
 * A diamond on the popup's edge that points at the trigger, in the popup's fill and hairline.
 * Draw it first in the popup, and pass the popover a `sideOffset` of 6 or more to leave it room.
 */
export const PopoverArrow = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "arrow" | "side">,
  options: Recipe.Options<typeof arrowBlock, "side"> = {},
) => {
  const side = popover.side;

  // One element, two sets of facts: effect/ui/kit writes `left` or `top` by the popup's side.
  return side === "top" || side === "bottom"
    ? Style.on(h, "div", arrowBlock, {
        props: { side },
        override: options.style,
        part: popover.arrow,
      })
    : Style.on(h, "div", arrowInline, {
        props: { side },
        override: options.style,
        part: popover.arrow,
      });
};

/** The heading that names the popover: the size of its text, set off by weight. */
export const PopoverTitle = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "title">,
  options: Recipe.Options<typeof title> = {},
) => Style.on(h, "h2", title, { override: options.style, part: popover.title });

/** The `<p>` that describes the popover, quiet by weight and color. */
export const PopoverDescription = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "description">,
  options: Recipe.Options<typeof description> = {},
) => Style.on(h, "p", description, { override: options.style, part: popover.description });

/**
 * The whole popover: chain the popup's children on it, and it draws the portal and the
 * positioner around the popup. `undefined` while it is closed. It draws no backdrop: compose
 * `PopoverBackdrop` in for one.
 */
export const PopoverContent = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "portal" | "positioner" | "popup" | "transitionStatus" | "instant"> &
    Partial<Pick<PopoverParts, "open" | "openMethod" | "openReason">>,
  options: PopoverPopupOptions = {},
) => {
  const portal = popover.portal(h.div);

  if (portal === undefined) return undefined;

  return Style.on(h, "div", panel, {
    props: panelProps(popover),
    override: options.style,
    part: popover.popup,
    wrap: (drawn) => portal.children(PopoverPositioner(h, popover).children(drawn)),
  });
};
