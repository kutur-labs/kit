// Popover: the elements of effect/ui/kit's Popover, drawn. A raised panel beside its trigger,
// with the surface, the corner and the motion of every popup of the library.

import type { Placed, Styled } from "@kutur-kit/effect-ui-stylex/style";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as Popover from "effect/ui/kit/Popover";

import * as stylex from "@stylexjs/stylex";

import { arrows, motion, popup, surface } from "./looks.ts";

// The component itself is effect/ui/kit's. Its trigger is behaviour only: it takes a drawn
// `Button`, as `popover.trigger({ element: Button(h, { active: popover.open }) })`.
export { Popover, PopoverTrigger } from "effect/ui/kit/Popover";

/** What `Popover`'s view gets: its parts, and its state as plain values. */
export type PopoverParts = Component.Headless.Parts<typeof Popover.Popover>;

const s = stylex.create({
  // A modal popover's layer over the page, which takes the presses outside the popup. A popover
  // dims nothing.
  backdrop: { position: "fixed", inset: 0 },
});

/**
 * A layer over the page that takes every press outside the popup, which then closes it: draw it
 * in the portal for a popover the page behind should not answer while it shows, as a modal one.
 * `PopoverContent` draws none, so the page stays usable. `undefined` when there is none.
 */
export const PopoverBackdrop = <Msg>(h: Html.H<Msg>, popover: Pick<PopoverParts, "backdrop">) =>
  popover.backdrop(h.div.attrs(stylex.attrs(s.backdrop)));

/** The layer effect/ui/kit places beside the trigger. Its place is not a style's to set. */
export const PopoverPositioner = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "positioner">,
  options: Styled<Placed> = {},
) => popover.positioner(h.div.attrs(stylex.attrs(popup.positioner, options.style)));

/**
 * The raised panel: as wide as its content, 20rem at most. It fades and grows from the trigger
 * and leaves faster; a change effect/ui/kit marks as instant, such as Escape, skips both.
 */
export const PopoverPopup = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "popup" | "transitionStatus" | "instant">,
  options: Styled = {},
) =>
  popover.popup(
    h.div.attrs(
      stylex.attrs(
        surface.raised,
        popup.panel,
        motion.pop,
        popover.transitionStatus !== null && motion.away,
        popover.instant !== undefined && popup.instant,
        options.style,
      ),
    ),
  );

/**
 * A diamond on the popup's edge that points at the trigger, in the popup's fill and hairline.
 * Draw it first in the popup, and pass the popover a `sideOffset` of 6 or more to leave it room.
 */
export const PopoverArrow = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "arrow" | "side">,
  options: Styled<Placed> = {},
) => popover.arrow(h.div.attrs(stylex.attrs(popup.arrow, arrows[popover.side], options.style)));

/** The heading that names the popover: the size of its text, set off by weight. */
export const PopoverTitle = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "title">,
  options: Styled = {},
) => popover.title(h.h2.attrs(stylex.attrs(popup.title, options.style)));

/** The `<p>` that describes the popover, quiet by weight and color. */
export const PopoverDescription = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "description">,
  options: Styled = {},
) => popover.description(h.p.attrs(stylex.attrs(popup.description, options.style)));

/**
 * The whole popover: chain the popup's children on it, and it draws the portal and the
 * positioner around the popup. `undefined` while it is closed. It draws no backdrop: compose
 * `PopoverBackdrop` in for one.
 */
export const PopoverContent = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "portal" | "positioner" | "popup" | "transitionStatus" | "instant">,
  options: Styled = {},
) => {
  const portal = popover.portal(h.div);

  if (portal === undefined) return undefined;

  return PopoverPopup(h, popover, options).forward((panel) =>
    portal.children(PopoverPositioner(h, popover).children(panel)),
  );
};
