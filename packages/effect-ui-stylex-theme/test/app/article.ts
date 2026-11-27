// A page with the theme's PreviewCard, which the browser tests mount and audit.
import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { PreviewCard } from "@kutur-kit/effect-ui-stylex-theme/preview-card";
import {
  color,
  fontSize,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  page: {
    display: "grid",
    placeItems: "center",
    minBlockSize: "16rem",
    padding: space.lg,
    color: color.text,
    fontFamily: "system-ui, sans-serif",
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
  },
  text: { margin: 0 },
});

const ArticleMessage = UiSchema.TaggedEnum({ RequestedOpen: {}, RequestedClose: {} });

export const Article = Html.component({
  name: "Article",
  model: Schema.Struct({ open: Schema.Boolean }),
  message: ArticleMessage,
}).make({
  init: () => ({ open: false }),
  update: {
    RequestedOpen: ($) => $.evolve({ open: true }),
    RequestedClose: ($) => $.evolve({ open: false }),
  },
  view: (h, model) =>
    PreviewCard(h, {
      props: { open: model.open, sideOffset: 10 },
      onEmit: {
        RequestedOpen: () => ArticleMessage.RequestedOpen(),
        RequestedClose: () => ArticleMessage.RequestedClose(),
        Settled: () => undefined,
      },
      view: (previewCard) =>
        h.main
          .class(sx(styles.page))
          .children(
            h.p
              .class(sx(styles.text))
              .children(
                "Good ",
                previewCard
                  .trigger({ element: h.a, delay: 0, closeDelay: 0 })
                  .attr("href", "#typography")
                  .children("typography"),
                " makes text easy to read.",
              ),
            previewCard
              .portal(h.div)
              ?.children(
                previewCard
                  .positioner(h.div)
                  .children(
                    previewCard
                      .popup(h.div)
                      .children(previewCard.arrow(h.div), "The art of arranging type."),
                  ),
              ),
          ),
    }),
});
