import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { ToggleGroup } from "@kutur-kit/effect-ui-stylex-theme/toggle-group";
import { color, fontSize, space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  demo: { display: "grid", justifyItems: "center", gap: space.md },
  status: { margin: 0, color: color.muted, fontSize: fontSize.md },
});

const Group = Schema.Literals(["alignment", "marks", "view"]);

type Group = typeof Group.Type;

type Item = Readonly<{ value: string; label: string; disabled?: boolean }>;

const groups: Record<Group, Readonly<{ name: string; items: ReadonlyArray<Item> }>> = {
  alignment: {
    name: "Alignment",
    items: [
      { value: "left", label: "Left" },
      { value: "centre", label: "Centre" },
      { value: "right", label: "Right" },
    ],
  },
  marks: {
    name: "Marks",
    items: [
      { value: "bold", label: "Bold" },
      { value: "italic", label: "Italic" },
      { value: "underline", label: "Underline" },
    ],
  },
  // Split needs a wider window than this one, so its item is disabled: it takes no press and the
  // arrow keys skip it.
  view: {
    name: "View",
    items: [
      { value: "write", label: "Write" },
      { value: "preview", label: "Preview" },
      { value: "split", label: "Split", disabled: true },
    ],
  },
};

const ToggleGroupDemoMessage = UiSchema.TaggedEnum({
  Toggled: { group: Group, value: Schema.Array(Schema.String) },
});

type ToggleGroupDemoMessage = typeof ToggleGroupDemoMessage.Type;

// One group of toggles, named for a screen reader by what it sets.
const group = (
  h: Html.H<ToggleGroupDemoMessage>,
  name: Group,
  props: Readonly<{
    value: ReadonlyArray<string>;
    multiple?: boolean;
    orientation?: "horizontal" | "vertical";
  }>,
) => {
  const { items } = groups[name];

  return ToggleGroup(h, {
    key: name,
    props: {
      ...props,
      items: items.map(({ value, disabled = false }) => ({ value, disabled })),
    },
    onEmit: ({ value }) => ToggleGroupDemoMessage.Toggled({ group: name, value }),
    view: (toggleGroup) =>
      toggleGroup
        .root(h.div.attr("aria-label", groups[name].name))
        .children(
          items.map(({ value, label }) =>
            toggleGroup.item({ element: h.button.key(value), value }).children(label),
          ),
        ),
  });
};

const labelOf = (name: Group, value: string) =>
  groups[name].items.find((item) => item.value === value)?.label ?? value;

const ToggleGroupDemo = Html.component({
  name: "ToggleGroupDemo",
  model: Schema.Struct({
    alignment: Schema.Array(Schema.String),
    marks: Schema.Array(Schema.String),
    view: Schema.Array(Schema.String),
  }),
  message: ToggleGroupDemoMessage,
}).make({
  init: () => ({ alignment: ["left"], marks: ["bold"], view: ["write"] }),
  update: {
    Toggled: ($, { group, value }) => $.evolve({ [group]: value }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div.class(sx(styles.demo)).children(
          group(h, "alignment", { value: model.alignment }),
          // Pressing the pressed item releases it, so a group may have none.
          h.p
            .class(sx(styles.status))
            .children(
              model.alignment.length === 0
                ? "No alignment set."
                : `Aligned ${model.alignment.map((value) => labelOf("alignment", value).toLowerCase()).join(", ")}.`,
            ),
        ),
      ),
      example(
        h,
        {
          heading: "Several at once",
          caption: "With multiple, pressing an item leaves the others as they are.",
          code: "ToggleGroup(h, { props: { value, items, multiple: true }, onEmit, view })",
        },
        canvas(h, "multiple").children(
          h.div
            .class(sx(styles.demo))
            .children(
              group(h, "marks", { value: model.marks, multiple: true }),
              h.p
                .class(sx(styles.status))
                .children(
                  model.marks.length === 0
                    ? "Plain text."
                    : `${model.marks.map((value) => labelOf("marks", value)).join(", ")}.`,
                ),
            ),
        ),
      ),
      example(
        h,
        {
          heading: "Vertical",
          caption:
            "The items stand in a column, and Up and Down move between them, past a disabled one.",
          code: 'ToggleGroup(h, { props: { value, items, orientation: "vertical" }, onEmit, view })',
        },
        canvas(h, "vertical").children(
          group(h, "view", { value: model.view, orientation: "vertical" }),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Forms",
  summary: "A set of toggles where pressing one releases the others, or several stay pressed.",
  page: (h) => ToggleGroupDemo(h, {}),
};
