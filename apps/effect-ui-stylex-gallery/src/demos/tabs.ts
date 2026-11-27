import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Tabs } from "@kutur-kit/effect-ui-stylex-theme/tabs";
import { color, fontSize } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  root: { inlineSize: "100%", maxInlineSize: "24rem" },
  text: { margin: 0, color: color.muted, fontSize: fontSize.md, lineHeight: "1.25rem" },
});

const Section = Schema.Literals(["Poems", "Notes", "Drafts", "Archive"]);

type Section = typeof Section.Type;

const texts = {
  Poems: "Twelve poems, the newest from last week.",
  Notes: "Notes on the second stanza and the ending.",
  Drafts: "Three drafts, none of them shared yet.",
  Archive: "Nothing is archived.",
} satisfies Record<Section, string>;

// Archive is empty, so its tab is disabled: it takes focus, so a screen reader finds it, and never
// activates.
const tabs = Section.literals.map((value) => ({ value, disabled: value === "Archive" }));

const TabsDemoMessage = UiSchema.TaggedEnum({
  SelectedSection: { list: Schema.Literals(["horizontal", "vertical"]), value: Schema.String },
});

type TabsDemoMessage = typeof TabsDemoMessage.Type;

// One list of sections, with the line that slides under the active tab.
const sectionsOf = (
  h: Html.H<TabsDemoMessage>,
  orientation: "horizontal" | "vertical",
  value: string,
) =>
  Tabs(h, {
    key: orientation,
    props: { value, orientation, tabs },
    onEmit: {
      Selected: ({ value }) => TabsDemoMessage.SelectedSection({ list: orientation, value }),
    },
    view: (parts) =>
      parts.root(h.div.class(sx(styles.root))).children(
        parts.list(h.div.attr("aria-label", "Sections")).children(
          Section.literals.map((section) =>
            parts.tab({ element: h.button.key(section), value: section }).children(section),
          ),
          parts.indicator(h.span),
        ),
        Section.literals.map((section) =>
          parts
            .panel({ element: h.div.key(section), value: section })
            ?.children(h.p.class(sx(styles.text)).children(texts[section])),
        ),
      ),
  });

const TabsDemo = Html.component({
  name: "TabsDemo",
  model: Schema.Struct({ horizontal: Schema.String, vertical: Schema.String }),
  message: TabsDemoMessage,
}).make({
  init: () => ({ horizontal: "Poems", vertical: "Poems" }),
  update: {
    SelectedSection: ($, { list, value }) => $.evolve({ [list]: value }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(sectionsOf(h, "horizontal", model.horizontal)),
      example(
        h,
        {
          heading: "Vertical",
          caption: "The list stands beside its panels, and Up and Down move between the tabs.",
          code: 'Tabs(h, { props: { orientation: "vertical", value, tabs }, onEmit, view })',
        },
        canvas(h, "vertical").children(sectionsOf(h, "vertical", model.vertical)),
      ),
    ),
});

export const demo: Demo = {
  group: "Layout",
  summary: "Switches between panels of one page.",
  page: (h) => TabsDemo(h, {}),
};
