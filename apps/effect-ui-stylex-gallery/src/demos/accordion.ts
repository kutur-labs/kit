import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Accordion, AccordionItem } from "@kutur-kit/effect-ui-stylex-theme/accordion";
import { color, fontSize, lineHeight } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  root: { inlineSize: "100%", maxInlineSize: "28rem" },
  text: { margin: 0, color: color.muted, fontSize: fontSize.md, lineHeight: lineHeight.md },
});

const List = Schema.Literals(["single", "multiple", "horizontal"]);

type List = typeof List.Type;

const AccordionDemoMessage = UiSchema.TaggedEnum({
  ToggledTopics: { list: List, open: Schema.Array(Schema.String) },
});

type AccordionDemoMessage = typeof AccordionDemoMessage.Type;

type Topic = Readonly<{ id: string; title: string; text: string; disabled?: boolean }>;

const questions: ReadonlyArray<Topic> = [
  {
    id: "shipping",
    title: "When will my order ship?",
    text: "Orders leave the shop within two working days, with tracking by email.",
  },
  {
    id: "returns",
    title: "Can I return a book?",
    text: "Send anything back within 30 days for a full refund.",
  },
  // Signing opens with the spring edition, so its item is disabled: it takes no focus and no
  // press.
  {
    id: "signing",
    title: "Can I have a copy signed?",
    text: "Signed copies come with the spring edition.",
    disabled: true,
  },
];

// What the second example lists: an open panel is a region named by its trigger, and two regions
// of one page need two names.
const settings: ReadonlyArray<Topic> = [
  { id: "profile", title: "Profile", text: "Your name and picture, as readers see them." },
  { id: "alerts", title: "Alerts", text: "An email for each reply, and a summary on Mondays." },
  { id: "billing", title: "Billing", text: "The Team plan, renewed each March." },
];

// Short titles, which three items side by side have room for on a phone.
const shelves: ReadonlyArray<Topic> = [
  { id: "poems", title: "Poems", text: "Twelve poems, the newest from last week." },
  { id: "notes", title: "Notes", text: "Notes on the second stanza and the ending." },
  { id: "drafts", title: "Drafts", text: "Three drafts, none of them shared yet." },
];

// One accordion over a list of topics, each trigger with the chevron that turns over while its
// item is open. The triggers' headings are one level under the heading over the accordion: the
// page's `h1` for the demo, an example's `h2` otherwise.
const topics = (
  h: Html.H<AccordionDemoMessage>,
  list: List,
  entries: ReadonlyArray<Topic>,
  open: ReadonlyArray<string>,
) =>
  Accordion(h, {
    key: list,
    props: {
      value: open,
      multiple: list === "multiple",
      orientation: list === "horizontal" ? "horizontal" : "vertical",
    },
    onEmit: { Toggled: ({ value }) => AccordionDemoMessage.ToggledTopics({ list, open: value }) },
    view: (accordion) =>
      accordion.root(h.div.class(sx(styles.root))).children(
        entries.map(({ id, title, text, disabled }, index) =>
          AccordionItem(h, {
            key: id,
            props: { value: id, index, disabled },
            view: (item) => {
              const trigger = item
                .trigger(h.button)
                .children(title, AccordionItem.chevron(h, item));

              return item
                .root(h.div)
                .children(
                  list === "single"
                    ? item.header(h.h2).children(trigger)
                    : item.header(h.h3).children(trigger),
                  item.panel(h.div)?.children(h.p.class(sx(styles.text)).children(text)),
                );
            },
          }),
        ),
      ),
  });

const AccordionDemo = Html.component({
  name: "AccordionDemo",
  model: Schema.Struct({
    single: Schema.Array(Schema.String),
    multiple: Schema.Array(Schema.String),
    horizontal: Schema.Array(Schema.String),
  }),
  message: AccordionDemoMessage,
}).make({
  init: () => ({ single: ["shipping"], multiple: ["profile", "billing"], horizontal: ["poems"] }),
  update: {
    ToggledTopics: ($, { list, open }) => $.evolve({ [list]: open }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(topics(h, "single", questions, model.single)),
      example(
        h,
        {
          heading: "Several open",
          caption: "With multiple, opening an item leaves the others as they are.",
          code: "Accordion(h, { props: { value, multiple: true }, onEmit, view })",
        },
        canvas(h, "multiple").children(topics(h, "multiple", settings, model.multiple)),
      ),
      example(
        h,
        {
          heading: "Horizontal",
          caption: "The items stand side by side, each over its own panel.",
          code: 'Accordion(h, { props: { value, orientation: "horizontal" }, onEmit, view })',
        },
        canvas(h, "horizontal").children(topics(h, "horizontal", shelves, model.horizontal)),
      ),
    ),
});

export const demo: Demo = {
  group: "Layout",
  summary: "A list of sections, each shown and hidden under its heading.",
  page: (h) => AccordionDemo(h, {}),
};
