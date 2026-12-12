import type * as Drawing from "../../../src/Drawing.ts";
// Popover. An ordinary module: it makes no style, and chooses none.
import type * as Recipe from "../../../src/Recipe.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiPopover from "effect/ui/kit/Popover";

import * as Style from "../../../src/effect-ui/Style.ts";
import {
  arrowBlock,
  arrowInline,
  backdrop,
  description,
  panel,
  positioner,
  title,
} from "./popover.css.ts";

export { Popover, PopoverTrigger } from "effect/ui/kit/Popover";

export type PopoverParts = Component.Headless.Parts<typeof UiPopover.Popover>;

export const PopoverBackdrop = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "backdrop">,
  options: Recipe.Options<typeof backdrop> = {},
) => Style.on(h, "div", backdrop, { override: options.style, part: popover.backdrop });

export const PopoverPositioner = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "positioner">,
  options: Recipe.Options<typeof positioner> = {},
) => Style.on(h, "div", positioner, { override: options.style, part: popover.positioner });

// What the kit's state is to the panel's recipe, for the popup alone and in its portal.
const panelProps = (
  popover: Pick<PopoverParts, "transitionStatus" | "instant">,
): Drawing.Complete<typeof panel> => ({
  away: popover.transitionStatus !== null,
  instant: popover.instant !== undefined,
});

export const PopoverPopup = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "popup" | "transitionStatus" | "instant">,
  options: Recipe.Options<typeof panel, "away" | "instant"> = {},
) =>
  Style.on(h, "div", panel, {
    props: panelProps(popover),
    override: options.style,
    part: popover.popup,
  });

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

export const PopoverTitle = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "title">,
  options: Recipe.Options<typeof title> = {},
) => Style.on(h, "h2", title, { override: options.style, part: popover.title });

export const PopoverDescription = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "description">,
  options: Recipe.Options<typeof description> = {},
) => Style.on(h, "p", description, { override: options.style, part: popover.description });

export const PopoverContent = <Msg>(
  h: Html.H<Msg>,
  popover: Pick<PopoverParts, "portal" | "positioner" | "popup" | "transitionStatus" | "instant">,
  options: Recipe.Options<typeof panel, "away" | "instant"> = {},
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
