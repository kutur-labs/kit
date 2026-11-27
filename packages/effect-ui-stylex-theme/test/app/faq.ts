// A page with the theme's Collapsible and Accordion, which the browser tests mount and audit.
import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Accordion, AccordionItem } from "@kutur-kit/effect-ui-stylex-theme/accordion";
import { Collapsible } from "@kutur-kit/effect-ui-stylex-theme/collapsible";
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
    gap: space.xl,
    maxInlineSize: "24rem",
    padding: space.lg,
    backgroundColor: color.surface,
    color: color.text,
    fontFamily: "system-ui, sans-serif",
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
  },
});

const questions = [
  { id: "shipping", question: "How long does shipping take?", answer: "Three to five days." },
  { id: "returns", question: "Can I return an item?", answer: "Within thirty days." },
  { id: "sizes", question: "Which sizes are there?", answer: "Small and large." },
];

const FaqMessage = UiSchema.TaggedEnum({
  ToggledDetails: { open: Schema.Boolean },
  ToggledQuestions: { open: Schema.Array(Schema.String) },
});

export const Faq = Html.component({
  name: "Faq",
  props: Schema.Struct({
    orientation: Schema.Literals(["vertical", "horizontal"]),
    // Keeps the closed panels in the page for the browser's find-in-page.
    hiddenUntilFound: Schema.Boolean,
  }),
  model: Schema.Struct({ details: Schema.Boolean, open: Schema.Array(Schema.String) }),
  message: FaqMessage,
}).make({
  init: () => ({ details: false, open: ["shipping"] }),
  update: {
    ToggledDetails: ($, { open }) => $.evolve({ details: open }),
    ToggledQuestions: ($, { open }) => $.evolve({ open }),
  },
  view: (h, model) =>
    h.main.class(sx(styles.page)).children(
      Collapsible(h, {
        props: { open: model.details, hiddenUntilFound: h.props.hiddenUntilFound },
        onEmit: {
          Toggled: ({ open }) => FaqMessage.ToggledDetails({ open }),
          Settled: () => undefined,
        },
        view: (collapsible) =>
          collapsible
            .root(h.div)
            .children(
              collapsible
                .trigger(h.button)
                .children("Shipping details", Collapsible.chevron(h, collapsible)),
              collapsible.panel(h.div)?.children("Standard shipping is free over fifty euros."),
            ),
      }),
      Accordion(h, {
        props: { value: model.open, orientation: h.props.orientation },
        onEmit: { Toggled: ({ value }) => FaqMessage.ToggledQuestions({ open: value }) },
        view: (accordion) =>
          accordion.root(h.div).children(
            questions.map((entry, index) =>
              AccordionItem(h, {
                key: entry.id,
                props: { value: entry.id, index, disabled: entry.id === "sizes" },
                view: (item) =>
                  item
                    .root(h.div)
                    .children(
                      item
                        .header(h.h3)
                        .children(
                          item
                            .trigger(h.button)
                            .children(entry.question, AccordionItem.chevron(h, item)),
                        ),
                      item.panel(h.div)?.children(entry.answer),
                    ),
              }),
            ),
          ),
      }),
    ),
});
