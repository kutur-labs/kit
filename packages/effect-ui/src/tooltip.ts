// Tooltip: the elements of @effect/ui-kit's Tooltip, drawn. A short label in the text's color
// beside what it describes: a small control's box, inverted, so it reads as a label of the page
// and not as a surface to act on.

import type { Tooltip } from "@effect/ui-kit/Tooltip";
import type * as Component from "@effect/ui/Component";
import type { Html } from "@effect/ui/html";
import type { Hideable, Not, Placed, Styled } from "@kutur-kit/effect-ui-stylex/style";

import * as stylex from "@stylexjs/stylex";

import { arrows, popup, sizes, surface } from "./looks.ts";
import { box, font, palette, radius, shadow, size } from "./tokens.stylex.ts";

// The component itself is @effect/ui-kit's, and so is `TooltipProvider`, which draws nothing.
// The trigger is behaviour only: apply it to a drawn `Button`, as
// `tooltip.trigger(Button(h, { icon: "only" }))`.
export { Tooltip, TooltipProvider } from "@effect/ui-kit/Tooltip";

/** What `Tooltip`'s view gets: its parts, and its state as plain values. */
export type TooltipParts = Component.Headless.Parts<typeof Tooltip>;

const s = stylex.create({
  // The box of a small control around its line: a one-line tooltip is as tall as a small button
  // under a mouse, and its text stands a label's inset from its ends. It takes no pointer, so it
  // does not grow to a finger's target. Inverted, with the drop of a filled
  // control. Forced colors take the fill away, so there an outline inside it is its edge.
  popup: {
    position: "relative",
    boxSizing: "border-box",
    maxInlineSize: "min(16rem, 100vw - 2rem)",
    paddingBlock: size.labelCap,
    paddingInline: size.labelPad,
    borderRadius: {
      default: radius.control,
      "@supports (corner-shape: squircle)": radius.controlSmooth,
    },
    cornerShape: radius.curve,
    outlineColor: "CanvasText",
    outlineOffset: -1,
    outlineStyle: { default: "none", "@media (forced-colors: active)": "solid" },
    outlineWidth: 1,
    backgroundColor: palette.fg,
    boxShadow: shadow.lift,
    color: palette.bg,
    fontFamily: font.sans,
    fontSize: box.font,
    fontWeight: font.regular,
    lineHeight: box.line,
    textWrap: "balance",
  },
});

/**
 * The layer @effect/ui-kit places beside the trigger: a manual popover, which stays shown while
 * the popup inside it fades out. Its place is not a style's to set. Its padding is none, but on
 * the side that faces the trigger, where @effect/ui-kit writes the `sideOffset` inline.
 */
export const TooltipPositioner = <Msg>(
  h: Html.H<Msg>,
  tooltip: Pick<TooltipParts, "positioner">,
  options: Styled<
    Placed &
      Not<
        "padding" | "paddingBlock" | "paddingInline" | "transitionProperty" | "transitionDuration"
      >
  > = {},
) =>
  tooltip.positioner(
    h.div.attrs(stylex.attrs(surface.topLayer, popup.positioner, popup.kept, options.style)),
  );

/**
 * The label: a small control's box, inverted. @effect/ui-kit gives a tooltip no transition
 * status, so it plays a fade and a grow as it shows, and fades out while its positioner stays.
 */
export const TooltipPopup = <Msg>(
  h: Html.H<Msg>,
  tooltip: Pick<TooltipParts, "popup" | "open">,
  options: Styled<Hideable> = {},
) =>
  tooltip.popup(
    h.div.attrs(
      stylex.attrs(sizes.sm, s.popup, popup.appears, !tooltip.open && popup.gone, options.style),
    ),
  );

/**
 * A diamond on the label's edge that points at the trigger. Draw it first in the popup, and pass
 * the tooltip a `sideOffset` of 6 or more to leave it room.
 */
export const TooltipArrow = <Msg>(
  h: Html.H<Msg>,
  tooltip: Pick<TooltipParts, "arrow" | "side">,
  options: Styled<Placed> = {},
) => tooltip.arrow(h.div.attrs(stylex.attrs(popup.arrow, arrows[tooltip.side], options.style)));

/** The positioner with the label in it: chain the label's text on it. */
export const TooltipContent = <Msg>(
  h: Html.H<Msg>,
  tooltip: Pick<TooltipParts, "positioner" | "popup" | "open">,
  options: Styled<Hideable> = {},
) =>
  TooltipPopup(h, tooltip, options).forward((label) =>
    TooltipPositioner(h, tooltip).children(label),
  );
