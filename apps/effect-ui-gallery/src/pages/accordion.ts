// The Accordion page: questions that open one at a time, settings that open several, items side
// by side, and an accordion in a card at each size.
import type { Size } from "@kutur-kit/effect-ui-stylex/looks";

import {
  Accordion,
  AccordionItem,
  AccordionItemHeader,
  AccordionItemPanel,
  AccordionItemRoot,
  AccordionItemTrigger,
  AccordionRoot,
  type HeadingLevel,
} from "@kutur-kit/effect-ui-stylex/accordion";
import { surface } from "@kutur-kit/effect-ui-stylex/looks";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { pageHeader, section, stack } from "../kit.ts";

const List = Schema.Literals(["demo", "multiple", "horizontal", "card"]);

type List = typeof List.Type;

type Topic = Readonly<{ id: string; title: string; text: string; disabled?: boolean }>;

const questions: ReadonlyArray<Topic> = [
  {
    id: "deploy",
    title: "How long does a deployment take?",
    text: "Most builds finish in under a minute. A cached build skips its install and starts in seconds.",
  },
  {
    id: "rollback",
    title: "Can I roll back a deployment?",
    text: "Promote any earlier deployment to production. The domain points at it at once, with no rebuild.",
  },
  // Regions come with another plan, so its item is disabled: it takes no focus and no press.
  {
    id: "regions",
    title: "Can I pick the regions a function runs in?",
    text: "Regions come with the Team plan.",
    disabled: true,
  },
];

// An open panel is a region named by its trigger, and two regions of one page need two names.
const settings: ReadonlyArray<Topic> = [
  { id: "profile", title: "Profile", text: "Your name and picture, as your team sees them." },
  {
    id: "alerts",
    title: "Alerts",
    text: "An email for each failed build, and a summary on Mondays.",
  },
  { id: "billing", title: "Billing", text: "The Team plan, renewed each March." },
];

const channels: ReadonlyArray<Topic> = [
  { id: "email", title: "Email", text: "Sent to the address on your profile." },
  { id: "push", title: "Push", text: "On every device you are signed in on." },
  { id: "slack", title: "Slack", text: "To #deploys, once the workspace is connected." },
];

// Short titles, which three items side by side have room for on a phone.
const environments: ReadonlyArray<Topic> = [
  { id: "production", title: "Live", text: "main, deployed 3 minutes ago." },
  { id: "preview", title: "Preview", text: "Every pull request, each on its own URL." },
  { id: "development", title: "Local", text: "Your machine, with the team's variables." },
];

const s = stylex.create({
  root: { inlineSize: "100%", maxInlineSize: "30rem" },
  text: { margin: 0, textWrap: "pretty" },
  // The card's padding is the accordion's room: its items' fills keep 4px off the card's edge.
  card: {
    inlineSize: "100%",
    maxInlineSize: "30rem",
    paddingBlock: space.x2,
    paddingInline: space.x2,
  },
});

const AccordionPageMessage = UiSchema.TaggedEnum({
  Toggled: { list: List, open: Schema.Array(Schema.String) },
});

type Message = typeof AccordionPageMessage.Type;

// One accordion over a list of topics, each trigger in a heading one level under the heading
// over the accordion.
const topics = (
  h: Html.H<Message>,
  list: List,
  entries: ReadonlyArray<Topic>,
  open: ReadonlyArray<string>,
  options: Readonly<{ level: HeadingLevel; size?: Size }>,
) =>
  Accordion(h, {
    key: list,
    props: {
      value: open,
      multiple: list === "multiple",
      orientation: list === "horizontal" ? "horizontal" : "vertical",
    },
    onEmit: { Toggled: ({ value }) => AccordionPageMessage.Toggled({ list, open: value }) },
    view: (accordion) =>
      AccordionRoot(h, accordion, {
        size: options.size,
        style: list === "card" ? undefined : s.root,
      }).children(
        entries.map(({ id, title, text, disabled }, index) =>
          AccordionItem(h, {
            key: id,
            props: { value: id, index, disabled },
            view: (item) =>
              AccordionItemRoot(h, item).children(
                AccordionItemHeader(h, item, { level: options.level }).children(
                  AccordionItemTrigger(h, item).children(title),
                ),
                AccordionItemPanel(h, item)?.children(
                  h.p.attrs(stylex.attrs(s.text)).children(text),
                ),
              ),
          }),
        ),
      ),
  });

/** Accordion's page. */
export const AccordionPage = Html.component({
  name: "AccordionPage",
  model: Schema.Struct({
    demo: Schema.Array(Schema.String),
    multiple: Schema.Array(Schema.String),
    horizontal: Schema.Array(Schema.String),
    card: Schema.Array(Schema.String),
  }),
  message: AccordionPageMessage,
}).make({
  init: () => ({
    demo: ["deploy"],
    multiple: ["profile", "billing"],
    horizontal: ["production"],
    card: ["push"],
  }),

  update: {
    Toggled: ($, { list, open }) => $.evolve({ [list]: open }),
  },

  view: (h, model) =>
    stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/accordion",
        title: "Accordion",
        lead: "The elements of effect/ui/kit's Accordion and AccordionItem, drawn. Each item is a heading over a quiet row with a chevron in its end cap, and a panel that opens over its height, its text where the row's label starts.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "One open at a time",
          caption:
            "Opening an item closes the one that was open. A disabled item takes no focus and no press.",
          code: "AccordionItemTrigger(h, item).children(title)",
        },
        topics(h, "demo", questions, model.demo, { level: 3 }),
      ),

      section(
        h,
        {
          id: "multiple",
          heading: "Several open",
          caption: "With multiple, opening an item leaves the others as they are.",
          code: "Accordion(h, { props: { value, multiple: true }, onEmit, view })",
        },
        topics(h, "multiple", settings, model.multiple, { level: 3 }),
      ),

      section(
        h,
        {
          id: "horizontal",
          heading: "Horizontal",
          caption: "The items stand side by side, each over its own panel.",
          code: 'Accordion(h, { props: { value, orientation: "horizontal" }, onEmit, view })',
        },
        topics(h, "horizontal", environments, model.horizontal, { level: 3 }),
      ),

      section(
        h,
        {
          id: "card",
          heading: "In a card, small",
          caption:
            "The root's size is every item's: a shorter row and its panel's text, which still starts where the label does.",
          code: 'AccordionRoot(h, accordion, { size: "sm" })',
        },
        h.div
          .attrs(stylex.attrs(surface.card, s.card))
          .children(topics(h, "card", channels, model.card, { level: 3, size: "sm" })),
      ),
    ),
});
