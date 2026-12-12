// Tooltip: the elements of effect/ui/kit's Tooltip, drawn. Each takes the view's `h` and the
// parts `Tooltip` hands its view, applies its own part and returns the element.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiTooltip from "effect/ui/kit/Tooltip";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { arrowBlock, arrowInline, label, positioner } from "./tooltip.css.ts";

// The component itself is effect/ui/kit's, and so is `TooltipProvider`, which draws nothing.
// The trigger is behaviour only: apply it to a drawn `Button`, as
// `tooltip.trigger(Button(h, { icon: "only" }))`.
export { Tooltip, TooltipProvider } from "effect/ui/kit/Tooltip";

/** What `Tooltip`'s view gets: its parts, and its state as plain values. */
export type TooltipParts = Component.Headless.Parts<typeof UiTooltip.Tooltip>;

/**
 * The layer effect/ui/kit places beside the trigger: a manual popover, which stays shown while
 * the popup inside it fades out. Its place is not an override's to set, and neither is its
 * padding: effect/ui/kit writes the `sideOffset` there, on the side that faces the trigger.
 */
export const TooltipPositioner = <Msg>(
  h: Html.H<Msg>,
  tooltip: Pick<TooltipParts, "positioner">,
  options: Recipe.Options<typeof positioner> = {},
) => Style.on(h, "div", positioner, { override: options.style, part: tooltip.positioner });

/** What `TooltipPopup` and `TooltipContent` take: an override of the label. */
export type TooltipPopupOptions = Recipe.Options<typeof label, "gone">;

/**
 * The label: a small control's box, inverted. effect/ui/kit gives a tooltip no transition
 * status, so it plays a fade and a grow as it shows, and fades out while its positioner stays.
 */
export const TooltipPopup = <Msg>(
  h: Html.H<Msg>,
  tooltip: Pick<TooltipParts, "popup" | "open">,
  options: TooltipPopupOptions = {},
) =>
  Style.on(h, "div", label, {
    props: { gone: !tooltip.open },
    override: options.style,
    part: tooltip.popup,
  });

/**
 * A diamond on the label's edge that points at the trigger. Draw it first in the popup, and pass
 * the tooltip a `sideOffset` of 6 or more to leave it room.
 */
export const TooltipArrow = <Msg>(
  h: Html.H<Msg>,
  tooltip: Pick<TooltipParts, "arrow" | "side">,
  options: Recipe.Options<typeof arrowBlock, "side"> = {},
) => {
  const side = tooltip.side;

  // One element, two sets of facts: effect/ui/kit writes `left` or `top` by the label's side.
  return side === "top" || side === "bottom"
    ? Style.on(h, "div", arrowBlock, {
        props: { side },
        override: options.style,
        part: tooltip.arrow,
      })
    : Style.on(h, "div", arrowInline, {
        props: { side },
        override: options.style,
        part: tooltip.arrow,
      });
};

/** The positioner with the label in it: chain the label's text on it. */
export const TooltipContent = <Msg>(
  h: Html.H<Msg>,
  tooltip: Pick<TooltipParts, "positioner" | "popup" | "open">,
  options: TooltipPopupOptions = {},
) =>
  Style.on(h, "div", label, {
    props: { gone: !tooltip.open },
    override: options.style,
    part: tooltip.popup,
    wrap: (drawn) => TooltipPositioner(h, tooltip).children(drawn),
  });
