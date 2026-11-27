import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Checkbox } from "@kutur-kit/effect-ui-stylex-theme/checkbox";
import { CheckboxGroup } from "@kutur-kit/effect-ui-stylex-theme/checkbox-group";
import { fontSize, fontWeight, space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  field: { display: "grid", gap: space.md },
  legend: { fontSize: fontSize.md, fontWeight: fontWeight.medium },
  // A mark and its label. The mark centres itself on the label's first line, so the row aligns to
  // the start.
  choice: { display: "flex", alignItems: "flex-start", gap: space.sm, fontSize: fontSize.md },
  // The topics stand a step in from the checkbox that checks them all.
  nested: { marginInlineStart: space.xl },
  // Side by side, on as many lines as the choices need.
  inline: { flexDirection: "row", flexWrap: "wrap", columnGap: space.xl },
});

const Inline = CheckboxGroup.restyle({ root: styles.inline });

const topics = [
  { value: "releases", label: "Releases" },
  { value: "security", label: "Security advisories" },
  { value: "offers", label: "Offers" },
];

const days = [
  { value: "mon", label: "Monday" },
  { value: "wed", label: "Wednesday" },
  { value: "fri", label: "Friday" },
];

const List = Schema.Literals(["topics", "days"]);

const CheckboxGroupDemoMessage = UiSchema.TaggedEnum({
  UpdatedChoices: { list: List, value: Schema.Array(Schema.String) },
});

type CheckboxGroupDemoMessage = typeof CheckboxGroupDemoMessage.Type;

// One checkbox of a group with its label around it. The group gives it its value and its state.
const choice = (
  h: Html.H<CheckboxGroupDemoMessage>,
  { value, label }: Readonly<{ value: string; label: string }>,
  nested = false,
) =>
  h.label
    .key(value)
    .class(sx(styles.choice, nested && styles.nested))
    .children(
      Checkbox(h, {
        key: value,
        props: { value },
        view: (checkbox) =>
          checkbox
            .root(h.button)
            .children(checkbox.indicator(h.span).children(Checkbox.mark(h, checkbox))),
      }),
      label,
    );

const CheckboxGroupDemo = Html.component({
  name: "CheckboxGroupDemo",
  model: Schema.Struct({ topics: Schema.Array(Schema.String), days: Schema.Array(Schema.String) }),
  message: CheckboxGroupDemoMessage,
}).make({
  init: () => ({ topics: ["security"], days: ["mon", "fri"] }),
  update: {
    UpdatedChoices: ($, { list, value }) => $.evolve({ [list]: value }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div.class(sx(styles.field)).children(
          h.div.id("topics-legend").class(sx(styles.legend)).children("Email me about"),
          CheckboxGroup(h, {
            key: "topics",
            props: {
              value: model.topics,
              allValues: topics.map(({ value }) => value),
              name: "topics",
            },
            onEmit: {
              Updated: ({ value }) =>
                CheckboxGroupDemoMessage.UpdatedChoices({ list: "topics", value }),
            },
            view: (group) =>
              group.root(h.div.attr("aria-labelledby", "topics-legend")).children(
                // The parent checks every topic or none, and shows a dash while some are checked.
                h.label.class(sx(styles.choice)).children(
                  Checkbox(h, {
                    key: "all",
                    props: { parent: true },
                    view: (checkbox) =>
                      checkbox
                        .root(h.button)
                        .children(checkbox.indicator(h.span).children(Checkbox.mark(h, checkbox))),
                  }),
                  "Everything",
                ),
                topics.map((topic) => choice(h, topic, true)),
              ),
          }),
        ),
      ),
      example(
        h,
        {
          heading: "Disabled",
          caption: "The group disables every checkbox in it, and each dims its own box.",
          code: "CheckboxGroup(h, { props: { value, disabled: true }, view })",
        },
        canvas(h, "disabled").children(
          h.div.class(sx(styles.field)).children(
            h.div.id("locked-legend").class(sx(styles.legend)).children("Set by your organisation"),
            CheckboxGroup(h, {
              key: "locked",
              props: { value: ["security"], disabled: true },
              view: (group) =>
                group
                  .root(h.div.attr("aria-labelledby", "locked-legend"))
                  .children(topics.map((topic) => choice(h, topic))),
            }),
          ),
        ),
      ),
      example(
        h,
        {
          heading: "In a row",
          caption: "A layer on the root lays the choices out side by side.",
          code: "CheckboxGroup.restyle({ root: styles.inline })",
        },
        canvas(h, "inline").children(
          h.div.class(sx(styles.field)).children(
            h.div.id("days-legend").class(sx(styles.legend)).children("Deliver on"),
            Inline(h, {
              key: "days",
              props: { value: model.days },
              onEmit: {
                Updated: ({ value }) =>
                  CheckboxGroupDemoMessage.UpdatedChoices({ list: "days", value }),
              },
              view: (group) =>
                group
                  .root(h.div.attr("aria-labelledby", "days-legend"))
                  .children(days.map((day) => choice(h, day))),
            }),
          ),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Forms",
  summary: "Checkboxes that share one list of values, with a parent that checks them all.",
  page: (h) => CheckboxGroupDemo(h, {}),
};
