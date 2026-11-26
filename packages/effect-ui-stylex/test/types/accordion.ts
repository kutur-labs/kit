// The README's Accordion, as an app writes it: compiles only while `AccordionStyle.styled` and
// `AccordionStyle.styledItem` keep the call shapes of `Accordion` and `AccordionItem` and each
// part's own.
import { UiSchema } from "@effect/ui";
import { Accordion, AccordionItem } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { AccordionStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  root: { display: "flex", flexDirection: "column" },
  row: { flexDirection: "row" },
  item: { borderTopWidth: 1 },
  first: { borderTopWidth: 0 },
  trigger: { fontWeight: 400 },
  open: { fontWeight: 700 },
  dimmed: { opacity: 0.5 },
  panel: {
    height: "var(--accordion-panel-height)",
    overflow: "hidden",
    transitionProperty: "height",
    transitionDuration: "150ms",
  },
  closed: { height: 0 },
});

// One styles object for both functions: `styled` reads its `root`, `styledItem` the rest.
const look = {
  root: (state) => [styles.root, state.orientation === "horizontal" && styles.row],
  item: (state) => [styles.item, state.index === 0 && styles.first],
  trigger: (state) => [
    styles.trigger,
    state.panelOpen && styles.open,
    state.disabled && styles.dimmed,
  ],
  panel: (state) => [styles.panel, state.transitionStatus !== null && styles.closed],
} satisfies AccordionStyle.Styles;

const Questions = AccordionStyle.styled(Accordion, look);

const Question = AccordionStyle.styledItem(AccordionItem, look);

const questions = [
  { id: "shipping", question: "How long does shipping take?", answer: "3 to 5 days." },
  { id: "returns", question: "Can I return an item?", answer: "Within 30 days." },
];

const FaqMessage = UiSchema.TaggedEnum({
  ToggledQuestions: { open: Schema.Array(Schema.String) },
  SettledQuestion: {},
});

export const Faq = Html.component({
  name: "Faq",
  model: Schema.Struct({ open: Schema.Array(Schema.String) }),
  message: FaqMessage,
}).make({
  init: () => ({ open: ["shipping"] }),
  update: {
    ToggledQuestions: ($, { open }) => $.evolve({ open }),
    SettledQuestion: ($) => $.model,
  },
  view: (h, model) =>
    Questions(h, {
      props: { value: model.open },
      onEmit: { Toggled: ({ value }) => FaqMessage.ToggledQuestions({ open: value }) },
      view: (accordion) =>
        accordion.root(h.div).children(
          questions.map((entry) =>
            Question(h, {
              key: entry.id,
              props: { value: entry.id },
              view: (item) =>
                item.root(h.div).children(
                  // The result still chains.
                  item
                    .header(h.h3)
                    .children(item.trigger(h.button).class("row").children(entry.question)),
                  // The panel stays optional, and the plain values of the parts object stay.
                  item.panel(h.div)?.children(item.open ? entry.answer : accordion.orientation),
                ),
            }),
          ),
          // An item's own events are optional, and take a message of the app's.
          Question(h, {
            key: "sizes",
            props: { value: "sizes", index: 2 },
            onEmit: { Toggled: () => undefined, Settled: () => FaqMessage.SettledQuestion() },
            view: (item) => item.root(h.div).children(item.header(h.h3)),
          }),
        ),
    }),
});
