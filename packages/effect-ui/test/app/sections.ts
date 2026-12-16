// Tabs over the sections of a project, in either look, with the indicator that slides or
// without it, beside a Button of the same size. The render and browser tests mount it.

import type { Size } from "./kinds.ts";

import { Button } from "@kutur-kit/effect-ui/button";
import { Tabs, TabsElements, type TabsVariant } from "@kutur-kit/effect-ui/tabs";
import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { s } from "./sections.css.ts";

export const sections = [
  { value: "overview", label: "Overview", text: "Three deployments this week." },
  { value: "activity", label: "Activity", text: "Ada pushed to main." },
  { value: "settings", label: "Settings", text: "The project is public." },
  { value: "archive", label: "Archive", text: "Nothing is archived.", disabled: true },
] as const;

const sizes = ["sm", "md", "lg"] as const satisfies ReadonlyArray<Size>;

const variants = ["segment", "line"] as const satisfies ReadonlyArray<TabsVariant>;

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

    return Style.on(h, "main", s.page).children(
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
        view: (tabs) => {
          // The list, its tabs and its indicator take the variant and the size once.
          const ui = TabsElements(h, tabs, { variant, size });

          return ui.root().children(
            Style.on(h, "div", s.row).children(
              ui
                .list()
                .attr("aria-label", "Sections")
                .children(
                  sections.map((section) => ui.tab(section).children(section.label)),
                  h.props.indicator === true && ui.indicator(),
                ),
              Button(h, { size }).attr("data-beside", "").children("Share"),
            ),
            sections.map((section) =>
              ui.panel(section.value)?.children(h.p.children(section.text)),
            ),
          );
        },
      }),
    );
  },
});
