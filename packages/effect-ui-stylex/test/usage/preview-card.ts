// PreviewCard: a link in running text, and a card that shows what it leads to while the pointer
// rests on it. The card's text takes the popups' shared looks.

import type { Html } from "effect/ui/html";

import { popup } from "@kutur-kit/effect-ui-stylex/looks";
import {
  PreviewCard,
  PreviewCardContent,
  PreviewCardLink,
} from "@kutur-kit/effect-ui-stylex/preview-card";
import * as stylex from "@stylexjs/stylex";

export const Author = <Msg>(
  h: Html.H<Msg>,
  open: boolean,
  on: Readonly<{ opened: Msg; closed: Msg }>,
) =>
  PreviewCard(h, {
    props: { open, sideOffset: 6 },
    onEmit: {
      RequestedOpen: () => on.opened,
      RequestedClose: () => on.closed,
      Settled: () => undefined,
    },
    view: (previewCard) =>
      h.p.children(
        "First described by ",
        PreviewCardLink(h, previewCard, { href: "/people/ada" }).children("Ada Lovelace"),
        " in 1843.",
        PreviewCardContent(h, previewCard)?.children(
          h.strong.attrs(stylex.attrs(popup.title)).children("Ada Lovelace"),
          h.span
            .attrs(stylex.attrs(popup.description))
            .children("Wrote the first program for the Analytical Engine."),
        ),
      ),
  });
