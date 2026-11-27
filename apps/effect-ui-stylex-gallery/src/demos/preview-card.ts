import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { PreviewCard } from "@kutur-kit/effect-ui-stylex-theme/preview-card";
import {
  color,
  fontSize,
  fontWeight,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  text: { margin: 0, maxInlineSize: "28rem", fontSize: fontSize.md, lineHeight: lineHeight.md },
  // The card's content: the page's name over what the page says of itself.
  card: { display: "grid", gap: space.xs, maxInlineSize: "16rem" },
  title: { fontSize: fontSize.md, fontWeight: fontWeight.strong, lineHeight: lineHeight.md },
  summary: { margin: 0, color: color.muted, fontSize: fontSize.sm, lineHeight: lineHeight.sm },
});

const Card = Schema.Literals(["dialog", "tabs"]);

type Card = typeof Card.Type;

// The gallery's own pages, each previewed with the sentence under its heading. A card says
// nothing its link's page does not.
const pages = {
  dialog: {
    path: "/dialog",
    name: "Dialog",
    summary: "A modal panel that keeps the rest of the page inert until it closes.",
  },
  tabs: { path: "/tabs", name: "Tabs", summary: "Switches between panels of one page." },
} satisfies Record<Card, Readonly<{ path: string; name: string; summary: string }>>;

const PreviewCardDemoMessage = UiSchema.TaggedEnum({
  RequestedOpen: { card: Card },
  RequestedClose: { card: Card },
});

type PreviewCardDemoMessage = typeof PreviewCardDemoMessage.Type;

const preview = (h: Html.H<PreviewCardDemoMessage>, card: Card) =>
  h.div
    .class(sx(styles.card))
    .children(
      h.span.class(sx(styles.title)).children(pages[card].name),
      h.p.class(sx(styles.summary)).children(pages[card].summary),
    );

const PreviewCardDemo = Html.component({
  name: "PreviewCardDemo",
  model: Schema.Struct({ dialog: Schema.Boolean, tabs: Schema.Boolean }),
  message: PreviewCardDemoMessage,
}).make({
  init: () => ({ dialog: false, tabs: false }),
  update: {
    RequestedOpen: ($, { card }) => $.evolve({ [card]: true }),
    RequestedClose: ($, { card }) => $.evolve({ [card]: false }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        PreviewCard(h, {
          key: "dialog",
          // Room for the arrow between the link and the card.
          props: { open: model.dialog, sideOffset: 10 },
          onEmit: {
            RequestedOpen: () => PreviewCardDemoMessage.RequestedOpen({ card: "dialog" }),
            RequestedClose: () => PreviewCardDemoMessage.RequestedClose({ card: "dialog" }),
            Settled: () => undefined,
          },
          view: (previewCard) =>
            h.div.children(
              h.p
                .class(sx(styles.text))
                .children(
                  "Deleting a draft cannot be undone, so the page asks first, in a ",
                  previewCard
                    .trigger({ element: h.a })
                    .attr("href", pages.dialog.path)
                    .children("dialog"),
                  " that holds focus until it is answered.",
                ),
              previewCard
                .portal(h.div)
                ?.children(
                  previewCard
                    .positioner(h.div)
                    .children(
                      previewCard
                        .popup(h.div)
                        .children(previewCard.arrow(h.div), preview(h, "dialog")),
                    ),
                ),
            ),
        }),
      ),
      example(
        h,
        {
          heading: "Another side, and no wait",
          caption:
            "The card opens over the link, from the link's start, and at once: a trigger sets its own delays.",
          code: 'PreviewCard(h, { props: { open, side: "top", align: "start", sideOffset: 4 }, onEmit, view })',
        },
        canvas(h, "top").children(
          PreviewCard(h, {
            key: "tabs",
            props: { open: model.tabs, side: "top", align: "start", sideOffset: 4 },
            onEmit: {
              RequestedOpen: () => PreviewCardDemoMessage.RequestedOpen({ card: "tabs" }),
              RequestedClose: () => PreviewCardDemoMessage.RequestedClose({ card: "tabs" }),
              Settled: () => undefined,
            },
            view: (previewCard) =>
              h.div.children(
                h.p
                  .class(sx(styles.text))
                  .children(
                    "The poems, the notes and the drafts share one page, behind ",
                    previewCard
                      .trigger({ element: h.a, delay: 0, closeDelay: 0 })
                      .attr("href", pages.tabs.path)
                      .children("tabs"),
                    ".",
                  ),
                previewCard
                  .portal(h.div)
                  ?.children(
                    previewCard
                      .positioner(h.div)
                      .children(previewCard.popup(h.div).children(preview(h, "tabs"))),
                  ),
              ),
          }),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Overlays",
  summary: "Shows what a link leads to while the pointer rests on it or it has keyboard focus.",
  page: (h) => PreviewCardDemo(h, {}),
};
