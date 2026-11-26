// A PreviewCard with a PreviewCardTrigger beside it, as an app writes them: compiles only while
// `PreviewCardStyle.styled` keeps `PreviewCard`'s call shape and each part's own, and
// `PreviewCardStyle.styledTrigger` keeps `PreviewCardTrigger`'s.
import { UiSchema } from "@effect/ui";
import { PreviewCard, PreviewCardTrigger } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Story } from "@effect/ui/testing";
import { PreviewCardStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  link: { textDecorationLine: "underline" },
  active: { textDecorationStyle: "dotted" },
  hidden: { visibility: "hidden" },
  popup: {
    position: "relative",
    padding: 16,
    inlineSize: "var(--popup-width, auto)",
    transformOrigin: "var(--transform-origin)",
    transitionProperty: "opacity, scale",
    transitionDuration: "150ms",
  },
  faded: { opacity: 0, scale: "0.95" },
  instant: { transitionDuration: "0s" },
  arrow: { inlineSize: 12, blockSize: 6 },
});

// The arrow's inset across the popup's edge, by the side the popup is on.
const arrows = stylex.create({
  bottom: { bottom: "100%" },
  top: { top: "100%", rotate: "180deg" },
  left: { left: "100%", rotate: "90deg" },
  right: { right: "100%", rotate: "-90deg" },
  "inline-start": { insetInlineStart: "100%" },
  "inline-end": { insetInlineEnd: "100%" },
});

const look = {
  trigger: (state) => [styles.link, state.popupOpen && styles.active],
  positioner: (state) => state.anchorHidden && styles.hidden,
  popup: (state) => [
    styles.popup,
    state.transitionStatus !== null && styles.faded,
    state.instant !== null && styles.instant,
  ],
  arrow: (state) => [styles.arrow, arrows[state.side]],
} satisfies PreviewCardStyle.Styles;

const Preview = PreviewCardStyle.styled(PreviewCard, look);

// The detached trigger takes the same styles object and reads its `trigger`.
const Link = PreviewCardStyle.styledTrigger(PreviewCardTrigger, look);

// What `PreviewCardTrigger` is assignable to, the styled one is too.
export const sameCall: typeof PreviewCardTrigger = Link;

// Two cases, so a wrapper that inferred Msg from one handler would reject the other's `h`.
const ArticleMessage = UiSchema.TaggedEnum({
  RequestedOpen: { triggerId: Schema.NullOr(Schema.String) },
  RequestedClose: {},
});

export const Article = Html.component({
  name: "Article",
  model: Schema.Struct({ open: Schema.Boolean, triggerId: Schema.NullOr(Schema.String) }),
  message: ArticleMessage,
}).make({
  init: () => ({ open: false, triggerId: null }),
  update: {
    RequestedOpen: ($, { triggerId }) => $.evolve({ open: true, triggerId }),
    RequestedClose: ($) => $.evolve({ open: false }),
  },
  view: (h, model) =>
    h.article(
      h.nav(
        Link(h, {
          props: { open: model.open && model.triggerId === "nav", popupId: "card", delay: 200 },
          element: h.a.attr("id", "nav"),
        })
          .class("nav")
          .attr("href", "/typography")
          .children("Typography"),
      ),
      Preview(h, {
        props: { open: model.open, triggerId: model.triggerId, id: "card", sideOffset: 8 },
        onEmit: {
          RequestedOpen: ({ triggerId }) => ArticleMessage.RequestedOpen({ triggerId }),
          RequestedClose: () => ArticleMessage.RequestedClose(),
          Settled: () => undefined,
        },
        view: (previewCard) =>
          h.div(
            h.p(
              "Good ",
              // The trigger's options pass through, and its result still chains.
              previewCard
                .trigger({ element: h.a, delay: 200, closeDelay: 100 })
                .attr("href", "/typography")
                .children("typography"),
              " makes text easy to read.",
            ),
            // The portal stays optional, and passes through.
            previewCard
              .portal(h.div)
              ?.children(
                previewCard.backdrop(h.div),
                previewCard
                  .positioner(h.div)
                  .children(
                    previewCard
                      .popup(h.div)
                      .children(
                        previewCard.arrow(h.div),
                        previewCard.viewport(h.div).children("The art of arranging type."),
                        previewCard.side,
                      ),
                  ),
              ),
          ),
      }),
    ),
});

// `PreviewCard` itself still names the component where a test or an `update` needs it.
export const { open } = Story.parts(PreviewCard, {
  model: PreviewCard.init({ open: true }).model,
  props: { open: true },
});
