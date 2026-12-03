// Tabs over the sections of a project, in either look, with the indicator that slides or
// without it, beside a Button of the same size. The render and browser tests mount it.

import type { Size } from "@kutur-kit/effect-ui-stylex/looks";

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import {
  Tabs,
  TabsIndicator,
  TabsList,
  TabsPanel,
  TabsRoot,
  TabsTab,
  type TabsVariant,
} from "@kutur-kit/effect-ui-stylex/tabs";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

export const sections = [
  { value: "overview", label: "Overview", text: "Three deployments this week." },
  { value: "activity", label: "Activity", text: "Ada pushed to main." },
  { value: "settings", label: "Settings", text: "The project is public." },
  { value: "archive", label: "Archive", text: "Nothing is archived.", disabled: true },
] as const;

const sizes = ["sm", "md", "lg"] as const satisfies ReadonlyArray<Size>;

const variants = ["segment", "line"] as const satisfies ReadonlyArray<TabsVariant>;

const s = stylex.create({
  page: { display: "grid", gap: space.x6, paddingBlock: space.x6, paddingInline: space.x4 },
  row: { display: "flex", alignItems: "center", gap: space.x2 },
});

const Message = UiSchema.TaggedEnum({ Selected: { value: Schema.String } });

export const Sections = Html.component({
  name: "Sections",
  props: Schema.Struct({
    value: Schema.String,
    variant: Schema.optional(Schema.Literals(variants)),
    orientation: Schema.optional(Schema.Literals(["horizontal", "vertical"])),
    size: Schema.optional(Schema.Literals(sizes)),
    /** Whether the list draws the indicator that slides between the tabs. */
    indicator: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({ value: Schema.String }),
  message: Message,
}).make({
  init: ($) => ({ value: $.props.value }),

  update: { Selected: ($, { value }) => $.evolve({ value }) },

  view: (h, model) => {
    const { variant, size } = h.props;

    return h.main.attrs(stylex.attrs(s.page)).children(
      Tabs(h, {
        props: {
          value: model.value,
          orientation: h.props.orientation,
          tabs: sections.map(({ value, ...tab }) => ({
            value,
            disabled: "disabled" in tab ? tab.disabled : undefined,
          })),
        },
        onEmit: { Selected: ({ value }) => Message.Selected({ value }) },
        view: (tabs) =>
          TabsRoot(h, tabs).children(
            h.div.attrs(stylex.attrs(s.row)).children(
              TabsList(h, tabs, { variant, size })
                .attr("aria-label", "Sections")
                .children(
                  sections.map((section) =>
                    TabsTab(h, tabs, section, { variant, size }).children(section.label),
                  ),
                  h.props.indicator === true && TabsIndicator(h, tabs, { variant }),
                ),
              Button(h, { size }).attr("data-beside", "").children("Share"),
            ),
            sections.map((section) =>
              TabsPanel(h, tabs, section.value)?.children(h.p.children(section.text)),
            ),
          ),
      }),
    );
  },
});
