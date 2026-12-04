// Popover: the elements of effect/ui/kit's Popover, drawn.
import type * as Part from "../../src/Part.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiPopover from "effect/ui/kit/Popover";

import * as Style from "../../src/Style.ts";
import { arrows, parts, popup } from "./popover.css.ts";

export type PopoverParts = Component.Headless.Parts<typeof UiPopover.Popover>;

interface Styled<P> {
  readonly style?: Part.Override<P> | undefined;
}

export const PopoverBackdrop = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "backdrop">,
  options: Styled<typeof parts.backdrop> = {},
) => {
  const backdrop = popover.backdrop;

  return backdrop === undefined
    ? undefined
    : h.div.pipe(Style.part(parts.backdrop, [popup.backdrop], options.style, backdrop));
};

/** The layer effect/ui/kit places beside the trigger. Its place is not a style's to set. */
export const PopoverPositioner = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "positioner">,
  options: Styled<typeof parts.positioner> = {},
) =>
  h.div.pipe(Style.part(parts.positioner, [popup.positioner], options.style, popover.positioner));

/** The raised panel. Its way in and out is in its look, so the function reads no state. */
export const PopoverPopup = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "popup">,
  options: Styled<typeof parts.popup> = {},
) => h.div.pipe(Style.part(parts.popup, [popup.panel], options.style, popover.popup));

export const PopoverArrow = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "arrow" | "side">,
  options: Styled<typeof parts.arrowBlock> = {},
) => {
  const side = popover.side;

  // One element, two sets of facts: effect/ui/kit writes `left` or `top` by the popup's side.
  return side === "top" || side === "bottom"
    ? h.div.pipe(
        Style.part(parts.arrowBlock, [popup.arrow, arrows[side]], options.style, popover.arrow),
      )
    : h.div.pipe(
        Style.part(parts.arrowInline, [popup.arrow, arrows[side]], options.style, popover.arrow),
      );
};

export const PopoverTitle = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "title">,
  options: Styled<typeof parts.title> = {},
) => h.h2.pipe(Style.part(parts.title, [popup.title], options.style, popover.title));

/** The whole popover: the portal and the positioner around the popup. `undefined` while closed. */
export const PopoverContent = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "portal" | "positioner" | "popup">,
  options: Styled<typeof parts.popup> = {},
) => {
  const portal = popover.portal(h.div);

  if (portal === undefined) return undefined;

  // The wrap is the part's own: it is set before the seal, so it gets the element the seal passed.
  return Style.part(h.div, parts.popup, [popup.panel], options.style, (panel) =>
    popover
      .popup(panel)
      ?.forward((drawn) => portal.children(PopoverPositioner(h, popover).children(drawn))),
  );
};
