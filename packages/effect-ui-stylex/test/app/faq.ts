// Questions as an Accordion, and one more as a Collapsible, each with its answer in a panel. The
// render and browser tests mount it.

import type { Size } from "@kutur-kit/effect-ui-stylex/looks";

import {
  Accordion,
  AccordionItem,
  AccordionItemHeader,
  AccordionItemPanel,
  AccordionItemRoot,
  AccordionItemTrigger,
  AccordionRoot,
} from "@kutur-kit/effect-ui-stylex/accordion";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleRoot,
  CollapsibleTrigger,
} from "@kutur-kit/effect-ui-stylex/collapsible";
import { text } from "@kutur-kit/effect-ui-stylex/looks";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

export const questions = [
  {
    value: "shipping",
    title: "When will my order ship?",
    answer: "Orders leave within two working days, with tracking by email.",
  },
  {
    value: "returns",
    title: "Can I return an order?",
    answer: "Send anything back within 30 days for a full refund.",
  },
  {
    value: "signing",
    title: "Can I have a copy signed?",
    answer: "Signed copies come with the spring edition.",
    disabled: true,
  },
] as const;

export const gifts = {
  title: "Do you wrap gifts?",
  answer: "Yes, in brown paper with a card, at no charge.",
};

const sizes = ["sm", "md", "lg"] as const satisfies ReadonlyArray<Size>;

const s = stylex.create({
  page: { display: "grid", gap: space.x6, maxInlineSize: "32rem", paddingInline: space.x4 },
});

const Message = UiSchema.TaggedEnum({
  Toggled: { value: Schema.Array(Schema.String) },
  Wrapped: { open: Schema.Boolean },
});

export const Faq = Html.component({
  name: "Faq",
  props: Schema.Struct({
    /** The questions open as the page starts. */
    open: Schema.Array(Schema.String),
    /** Whether the gift question is open as the page starts. */
    gifts: Schema.Boolean,
    orientation: Schema.optional(Schema.Literals(["vertical", "horizontal"])),
    size: Schema.optional(Schema.Literals(sizes)),
    /** Whether the gift answer stays in the page while closed, for find-in-page. */
    findable: Schema.optional(Schema.Boolean),
    disabled: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({ open: Schema.Array(Schema.String), gifts: Schema.Boolean }),
  message: Message,
}).make({
  init: ($) => ({ open: $.props.open, gifts: $.props.gifts }),

  update: {
    Toggled: ($, { value }) => $.evolve({ open: value }),
    Wrapped: ($, { open }) => $.evolve({ gifts: open }),
  },

  view: (h, model) =>
    h.main.attrs(stylex.attrs(s.page)).children(
      Accordion(h, {
        props: { value: model.open, orientation: h.props.orientation },
        onEmit: { Toggled: ({ value }) => Message.Toggled({ value }) },
        view: (accordion) =>
          AccordionRoot(h, accordion, { size: h.props.size }).children(
            questions.map((question, index) =>
              AccordionItem(h, {
                key: question.value,
                props: {
                  value: question.value,
                  index,
                  disabled: "disabled" in question ? question.disabled : undefined,
                },
                view: (item) =>
                  AccordionItemRoot(h, item).children(
                    AccordionItemHeader(h, item).children(
                      AccordionItemTrigger(h, item).children(question.title),
                    ),
                    AccordionItemPanel(h, item)?.children(
                      h.p.attrs(stylex.attrs(text.muted)).children(question.answer),
                    ),
                  ),
              }),
            ),
          ),
      }),
      Collapsible(h, {
        props: {
          open: model.gifts,
          hiddenUntilFound: h.props.findable,
          disabled: h.props.disabled,
        },
        onEmit: {
          Toggled: ({ open }) => Message.Wrapped({ open }),
          Settled: () => undefined,
        },
        view: (collapsible) =>
          CollapsibleRoot(h, collapsible, { size: h.props.size }).children(
            CollapsibleTrigger(h, collapsible).children(gifts.title),
            CollapsiblePanel(h, collapsible)?.children(
              h.p.attrs(stylex.attrs(text.muted)).children(gifts.answer),
            ),
          ),
      }),
    ),
});
