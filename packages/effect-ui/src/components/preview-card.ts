// PreviewCard: the elements of effect/ui/kit's PreviewCard, drawn. A link in running text, and a
// raised card that shows what it leads to while the pointer rests on it or the keyboard focuses
// it.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiPreviewCard from "effect/ui/kit/PreviewCard";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { OpenInSight } from "../design/open-in-sight.ts";
import { arrowBlock, arrowInline, card, link, positioner } from "./preview-card.css.ts";

// The component itself is effect/ui/kit's, and so is the trigger of a card drawn elsewhere.
export { PreviewCard, PreviewCardTrigger } from "effect/ui/kit/PreviewCard";

/** What `PreviewCard`'s view gets: its parts, and its state as plain values. */
export type PreviewCardParts = Component.Headless.Parts<typeof UiPreviewCard.PreviewCard>;

/**
 * The link the card previews, underlined in running text. `delay` and `closeDelay` are
 * effect/ui/kit's, in milliseconds.
 */
export const PreviewCardLink = <Msg>(
  h: Html.H<Msg>,
  previewCard: Pick<PreviewCardParts, "trigger" | "open">,
  to: Readonly<{ href: string; delay?: number | undefined; closeDelay?: number | undefined }>,
  options: Recipe.Options<typeof link, "previewed"> = {},
) =>
  Style.on(h, "a", link, {
    props: { previewed: previewCard.open },
    override: options.style,
    part: (element) =>
      previewCard.trigger({
        element: element.attr("href", to.href),
        delay: to.delay,
        closeDelay: to.closeDelay,
      }),
  });

/**
 * The layer effect/ui/kit places beside the link. Its place is not an override's to set. A card
 * that holds the focus out of sight closes, unless the parts it is given leave out `open`.
 */
export const PreviewCardPositioner = <Msg>(
  h: Html.H<Msg>,
  previewCard: Pick<PreviewCardParts, "positioner"> & Partial<Pick<PreviewCardParts, "open">>,
  options: Recipe.Options<typeof positioner> = {},
) =>
  Style.on(h, "div", positioner, {
    override: options.style,
    part: previewCard.positioner,
  }).children(
    // A card that shows a while after its link took the focus must not move the page.
    OpenInSight(h, { props: { open: previewCard.open === true, seek: "nothing" } }),
  );

/** What `PreviewCardPopup` and `PreviewCardContent` take: an override of the card. */
export type PreviewCardPopupOptions = Recipe.Options<typeof card, "away" | "instant">;

// What the kit's state is to the card's recipe, for the popup alone and in its portal.
const cardProps = (previewCard: Pick<PreviewCardParts, "transitionStatus" | "instant">) => ({
  away: previewCard.transitionStatus !== null,
  instant: previewCard.instant !== undefined,
});

/**
 * The raised card: as wide as its content, 20rem at most. It fades and grows from the link and
 * leaves faster; a change effect/ui/kit marks as instant, such as Escape, skips both.
 */
export const PreviewCardPopup = <Msg>(
  h: Html.H<Msg>,
  previewCard: Pick<PreviewCardParts, "popup" | "transitionStatus" | "instant">,
  options: PreviewCardPopupOptions = {},
) =>
  Style.on(h, "div", card, {
    props: cardProps(previewCard),
    override: options.style,
    part: previewCard.popup,
  });

/**
 * A diamond on the card's edge that points at the link. Draw it first in the popup, and pass the
 * card a `sideOffset` of 6 or more to leave it room.
 */
export const PreviewCardArrow = <Msg>(
  h: Html.H<Msg>,
  previewCard: Pick<PreviewCardParts, "arrow" | "side">,
  options: Recipe.Options<typeof arrowBlock, "side"> = {},
) => {
  const side = previewCard.side;

  // One element, two sets of facts: effect/ui/kit writes `left` or `top` by the card's side.
  return side === "top" || side === "bottom"
    ? Style.on(h, "div", arrowBlock, {
        props: { side },
        override: options.style,
        part: previewCard.arrow,
      })
    : Style.on(h, "div", arrowInline, {
        props: { side },
        override: options.style,
        part: previewCard.arrow,
      });
};

/**
 * The whole card: chain its children on it, and it draws the portal and the positioner around
 * it. `undefined` while it is closed.
 */
export const PreviewCardContent = <Msg>(
  h: Html.H<Msg>,
  previewCard: Pick<
    PreviewCardParts,
    "portal" | "positioner" | "popup" | "transitionStatus" | "instant"
  > &
    Partial<Pick<PreviewCardParts, "open">>,
  options: PreviewCardPopupOptions = {},
) => {
  const portal = previewCard.portal(h.div);

  if (portal === undefined) return undefined;

  return Style.on(h, "div", card, {
    props: cardProps(previewCard),
    override: options.style,
    part: previewCard.popup,
    wrap: (drawn) => portal.children(PreviewCardPositioner(h, previewCard).children(drawn)),
  });
};
