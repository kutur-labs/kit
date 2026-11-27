import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Collapsible } from "@kutur-kit/effect-ui-stylex-theme/collapsible";
import { color, space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  list: { inlineSize: "100%", maxInlineSize: "28rem" },
  // Hairlines between the topics, as a list of questions draws them.
  topic: {
    paddingBlock: space.xs,
    borderBlockEndWidth: { default: 1, ":last-child": 0 },
    borderBlockEndStyle: "solid",
    borderBlockEndColor: color.border,
  },
});

const Topic = Schema.Literals(["shipping", "returns", "gifts", "preorders"]);

type Topic = typeof Topic.Type;

const topics = {
  shipping: {
    title: "When will my order ship?",
    text: "Orders leave the shop within two working days, with tracking by email.",
  },
  returns: {
    title: "Can I return a book?",
    text: "Send anything back within 30 days for a full refund.",
  },
  gifts: {
    title: "Do you wrap gifts?",
    text: "Yes, in brown paper with a card, at no charge.",
  },
  preorders: {
    title: "Can I order a book before it is out?",
    text: "Preorders open with the spring catalogue.",
  },
} satisfies Record<Topic, Readonly<{ title: string; text: string }>>;

const CollapsibleDemoMessage = UiSchema.TaggedEnum({
  ToggledTopic: { topic: Topic, open: Schema.Boolean },
});

type CollapsibleDemoMessage = typeof CollapsibleDemoMessage.Type;

// One question over its answer. The trigger's chevron turns over while the panel is open.
const topic = (
  h: Html.H<CollapsibleDemoMessage>,
  name: Topic,
  props: Readonly<{ open: boolean; disabled?: boolean; hiddenUntilFound?: boolean }>,
) =>
  Collapsible(h, {
    key: name,
    props,
    onEmit: {
      Toggled: ({ open }) => CollapsibleDemoMessage.ToggledTopic({ topic: name, open }),
      Settled: () => undefined,
    },
    view: (collapsible) =>
      collapsible
        .root(h.div.class(sx(styles.topic)))
        .children(
          collapsible
            .trigger(h.button)
            .children(topics[name].title, Collapsible.chevron(h, collapsible)),
          collapsible.panel(h.div)?.children(topics[name].text),
        ),
  });

const CollapsibleDemo = Html.component({
  name: "CollapsibleDemo",
  model: Schema.Struct({
    shipping: Schema.Boolean,
    returns: Schema.Boolean,
    gifts: Schema.Boolean,
    preorders: Schema.Boolean,
  }),
  message: CollapsibleDemoMessage,
}).make({
  init: () => ({ shipping: true, returns: false, gifts: false, preorders: false }),
  update: {
    ToggledTopic: ($, { topic, open }) => $.evolve({ [topic]: open }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div
          .class(sx(styles.list))
          .children(
            topic(h, "shipping", { open: model.shipping }),
            topic(h, "returns", { open: model.returns }),
          ),
      ),
      example(
        h,
        {
          heading: "Found by the browser's search",
          caption:
            "The closed panel stays in the page, hidden until find-in-page matches its text, which opens it.",
          code: "Collapsible(h, { props: { open, hiddenUntilFound: true }, onEmit, view })",
        },
        canvas(h, "found").children(
          h.div
            .class(sx(styles.list))
            .children(topic(h, "gifts", { open: model.gifts, hiddenUntilFound: true })),
        ),
      ),
      example(
        h,
        {
          heading: "Disabled",
          caption: "A disabled trigger is dimmed and takes no press.",
          code: "Collapsible(h, { props: { open: false, disabled: true }, onEmit, view })",
        },
        canvas(h, "disabled").children(
          h.div
            .class(sx(styles.list))
            .children(topic(h, "preorders", { open: model.preorders, disabled: true })),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Layout",
  summary: "Shows and hides a section under its button.",
  page: (h) => CollapsibleDemo(h, {}),
};
