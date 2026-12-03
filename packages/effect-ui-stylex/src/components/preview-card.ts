// PreviewCard: the elements of effect/ui/kit's PreviewCard, drawn. A link in running text, and a
// raised card that shows what it leads to while the pointer rests on it or the keyboard focuses
// it: the surface, the corner and the motion of every popup of the library.

import type { Not, Placed, Styled } from "../mechanism/style.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as PreviewCard from "effect/ui/kit/PreviewCard";

import * as stylex from "@stylexjs/stylex";

import { arrows, corner, focus, motion, popup, surface } from "../design/looks.ts";
import { color, time } from "../design/tokens.stylex.ts";

// The component itself is effect/ui/kit's, and so is the trigger of a card drawn elsewhere.
export { PreviewCard, PreviewCardTrigger } from "effect/ui/kit/PreviewCard";

/** What `PreviewCard`'s view gets: its parts, and its state as plain values. */
export type PreviewCardParts = Component.Headless.Parts<typeof PreviewCard.PreviewCard>;

const s = stylex.create({
  // A link in running text: the text's color and font, and an underline a hairline's color at
  // rest, which the pointer and an open card turn to the text's. The corner rounds its ring.
  link: {
    color: "inherit",
    textDecorationColor: {
      default: color.borderStrong,
      ":hover": { default: null, "@media (hover: hover)": "currentColor" },
    },
    textDecorationLine: "underline",
    textUnderlineOffset: "0.2em",
    transitionDuration: time.instant,
    transitionProperty: "text-decoration-color",
    // On one line: the card is placed against the link's box, which a link broken over two
    // lines would cover half of.
    whiteSpace: "nowrap",
  },
  previewed: { textDecorationColor: "currentColor" },
});

/**
 * The link the card previews: underlined in running text, and as its card shows, the underline
 * takes the text's color. `delay` and `closeDelay` are effect/ui/kit's, in milliseconds.
 */
export const PreviewCardLink = <Msg>(
  h: Html.H<Msg>,
  previewCard: Pick<PreviewCardParts, "trigger" | "open">,
  link: Readonly<{ href: string; delay?: number | undefined; closeDelay?: number | undefined }>,
  options: Styled<Not<"boxShadow">> = {},
) =>
  previewCard.trigger({
    element: h.a.attrs({
      href: link.href,
      ...stylex.attrs(
        focus.ring,
        corner.item,
        s.link,
        previewCard.open && s.previewed,
        options.style,
      ),
    }),
    delay: link.delay,
    closeDelay: link.closeDelay,
  });

/** The layer effect/ui/kit places beside the link. Its place is not a style's to set. */
export const PreviewCardPositioner = <Msg>(
  h: Html.H<Msg>,
  previewCard: Pick<PreviewCardParts, "positioner">,
  options: Styled<Placed> = {},
) => previewCard.positioner(h.div.attrs(stylex.attrs(popup.positioner, options.style)));

/**
 * The raised card: as wide as its content, 20rem at most. It fades and grows from the link and
 * leaves faster; a change effect/ui/kit marks as instant, such as Escape, skips both.
 */
export const PreviewCardPopup = <Msg>(
  h: Html.H<Msg>,
  previewCard: Pick<PreviewCardParts, "popup" | "transitionStatus" | "instant">,
  options: Styled = {},
) =>
  previewCard.popup(
    h.div.attrs(
      stylex.attrs(
        surface.raised,
        popup.panel,
        motion.pop,
        previewCard.transitionStatus !== null && motion.away,
        previewCard.instant !== undefined && popup.instant,
        options.style,
      ),
    ),
  );

/**
 * A diamond on the card's edge that points at the link. Draw it first in the popup, and pass the
 * card a `sideOffset` of 6 or more to leave it room.
 */
export const PreviewCardArrow = <Msg>(
  h: Html.H<Msg>,
  previewCard: Pick<PreviewCardParts, "arrow" | "side">,
  options: Styled<Placed> = {},
) =>
  previewCard.arrow(
    h.div.attrs(stylex.attrs(popup.arrow, arrows[previewCard.side], options.style)),
  );

/**
 * The whole card: chain its children on it, and it draws the portal and the positioner around
 * it. `undefined` while it is closed.
 */
export const PreviewCardContent = <Msg>(
  h: Html.H<Msg>,
  previewCard: Pick<
    PreviewCardParts,
    "portal" | "positioner" | "popup" | "transitionStatus" | "instant"
  >,
  options: Styled = {},
) => {
  const portal = previewCard.portal(h.div);

  if (portal === undefined) return undefined;

  return PreviewCardPopup(h, previewCard, options).forward((card) =>
    portal.children(PreviewCardPositioner(h, previewCard).children(card)),
  );
};
