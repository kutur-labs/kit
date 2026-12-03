// The ToggleGroup page: segments in a well that share one value, one at a time or several, in a
// row or a column, with icons and in every size.

import type { Size } from "@kutur-kit/effect-ui-stylex/looks";
import type { ToggleGroupItem as Item } from "@kutur-kit/effect-ui-stylex/toggle-group";

import { Icon, type Draws } from "@kutur-kit/effect-ui-stylex/icons";
import {
  ToggleGroup,
  ToggleGroupItem,
  ToggleGroupRoot,
} from "@kutur-kit/effect-ui-stylex/toggle-group";
import { color, font, space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { pageHeader, row, section, stack } from "../kit.ts";

const Group = Schema.Literals(["align", "marks", "mode", "icons", "sm", "md", "lg"]);

type Group = typeof Group.Type;

type Option = Item &
  Readonly<{
    label: string;
    /** The icon an item shows alone, named by its label. */
    glyph?: (<Msg>(h: Draws<Msg>) => ReturnType<typeof Icon<Msg>>) | undefined;
  }>;

const glyphs = {
  list: <Msg>(h: Draws<Msg>) =>
    Icon(h, "M5.5 4h8", "M5.5 8h8", "M5.5 12h8", "M2.5 4h.01", "M2.5 8h.01", "M2.5 12h.01"),
  grid: <Msg>(h: Draws<Msg>) =>
    Icon(
      h,
      "M2.5 2.5h4.25v4.25H2.5Z",
      "M9.25 2.5h4.25v4.25H9.25Z",
      "M2.5 9.25h4.25v4.25H2.5Z",
      "M9.25 9.25h4.25v4.25H9.25Z",
    ),
  board: <Msg>(h: Draws<Msg>) =>
    Icon(h, "M2.5 2.5h3v11h-3Z", "M6.5 2.5h3v7h-3Z", "M10.5 2.5h3v9h-3Z"),
};

const alignments: ReadonlyArray<Option> = [
  { value: "left", label: "Left" },
  { value: "centre", label: "Centre" },
  { value: "right", label: "Right" },
];

const marks: ReadonlyArray<Option> = [
  { value: "bold", label: "Bold" },
  { value: "italic", label: "Italic" },
  { value: "underline", label: "Underline" },
];

const modes: ReadonlyArray<Option> = [
  { value: "write", label: "Write" },
  { value: "preview", label: "Preview" },
  { value: "split", label: "Split", disabled: true },
];

const views: ReadonlyArray<Option> = [
  { value: "list", label: "List", glyph: glyphs.list },
  { value: "grid", label: "Grid", glyph: glyphs.grid },
  { value: "board", label: "Board", glyph: glyphs.board },
];

const sizes = ["sm", "md", "lg"] as const satisfies ReadonlyArray<Size>;

const s = stylex.create({
  column: { display: "grid", justifyItems: "center", gap: space.x4 },
  sample: {
    margin: 0,
    color: color.fgMuted,
    fontSize: font.md,
    fontWeight: font.quiet,
    lineHeight: font.lineMd,
  },
  rows: { display: "grid", justifyItems: "center", gap: space.x4 },
});

const ToggleGroupPageMessage = UiSchema.TaggedEnum({
  Toggled: { group: Group, value: Schema.Array(Schema.String) },
});

type Message = typeof ToggleGroupPageMessage.Type;

const sentence = (pressed: ReadonlyArray<string>) =>
  pressed.length === 0
    ? "Plain text."
    : `${marks.flatMap(({ value, label }) => (pressed.includes(value) ? [label] : [])).join(", ")}.`;

/** ToggleGroup's page. */
export const ToggleGroupPage = Html.component({
  name: "ToggleGroupPage",
  model: Schema.Struct({ values: Schema.Record(Schema.String, Schema.Array(Schema.String)) }),
  message: ToggleGroupPageMessage,
}).make({
  init: () => ({
    values: {
      align: ["left"],
      marks: ["bold"],
      mode: ["write"],
      icons: ["grid"],
      sm: ["list"],
      md: ["list"],
      lg: ["list"],
    },
  }),

  update: {
    Toggled: ($, { group, value }) =>
      $.evolve({ values: (values) => ({ ...values, [group]: value }) }),
  },

  view: (h, model) => {
    const group = (
      name: Group,
      label: string,
      options: ReadonlyArray<Option>,
      look: Readonly<{
        multiple?: boolean;
        orientation?: "horizontal" | "vertical";
        icons?: boolean;
        size?: Size;
      }> = {},
    ) =>
      ToggleGroup(h, {
        key: name,
        props: {
          value: model.values[name] ?? [],
          items: options.map(({ value, disabled }) => ({ value, disabled })),
          multiple: look.multiple,
          orientation: look.orientation,
        },
        onEmit: {
          Toggled: ({ value }): Message => ToggleGroupPageMessage.Toggled({ group: name, value }),
        },
        view: (toggleGroup) =>
          ToggleGroupRoot(h, toggleGroup, { size: look.size })
            .attr("aria-label", label)
            .children(
              options.map((option) =>
                look.icons === true
                  ? ToggleGroupItem(h, toggleGroup, option, { icon: "only" })
                      .attr("aria-label", option.label)
                      .children(option.glyph?.(h))
                  : ToggleGroupItem(h, toggleGroup, option).children(option.label),
              ),
            ),
      });

    const aligned = model.values["align"]?.[0];

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/effect-ui-stylex/toggle-group",
        title: "ToggleGroup",
        lead: "effect/ui/kit's ToggleGroup, drawn: segments in a well as tall as a control, the pressed one raised out of it, so the group stands in a row of buttons and fields at their height.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "One at a time",
          caption:
            "Pressing a segment releases the others, and pressing it again releases it. The arrow keys move between them and Tab leaves the group.",
          code: "ToggleGroupRoot(h, toggleGroup).children(items.map((item) => ToggleGroupItem(h, toggleGroup, item)))",
        },
        h.div
          .attrs(stylex.attrs(s.column))
          .children(
            group("align", "Alignment", alignments),
            h.p
              .attrs(stylex.attrs(s.sample))
              .children(
                aligned === undefined
                  ? "No alignment set."
                  : `Aligned ${alignments.find(({ value }) => value === aligned)?.label.toLowerCase() ?? ""}.`,
              ),
          ),
      ),

      section(
        h,
        {
          id: "multiple",
          heading: "Several at once",
          caption: "With multiple, each segment is pressed and released on its own.",
          code: "ToggleGroup(h, { props: { value, items, multiple: true }, onEmit, view })",
        },
        h.div
          .attrs(stylex.attrs(s.column))
          .children(
            group("marks", "Text style", marks, { multiple: true }),
            h.p.attrs(stylex.attrs(s.sample)).children(sentence(model.values["marks"] ?? [])),
          ),
      ),

      section(
        h,
        {
          id: "vertical",
          heading: "In a column",
          caption:
            "A vertical group stands its segments one under the other and moves with Up and Down. A disabled segment is dimmed and skipped.",
          code: 'ToggleGroup(h, { props: { value, items, orientation: "vertical" }, view })',
        },
        group("mode", "Editor", modes, { orientation: "vertical" }),
      ),

      section(
        h,
        {
          id: "icons",
          heading: "Icons",
          caption:
            "An icon alone makes a square segment, its icon where it would be in a control of the group's size. Name each with aria-label.",
          code: 'ToggleGroupItem(h, toggleGroup, item, { icon: "only" }).attr("aria-label", "Grid")',
        },
        group("icons", "View", views, { icons: true }),
      ),

      section(
        h,
        {
          id: "sizes",
          heading: "Sizes",
          caption:
            "As tall as every control of its size. A segment is four pixels inside the well, its corner concentric with the well's.",
          code: 'ToggleGroupRoot(h, toggleGroup, { size: "lg" })',
        },
        h.div.attrs(stylex.attrs(s.rows)).children(
          sizes.map((size) =>
            row(h)
              .key(size)
              .children(group(size, `View, ${size}`, views, { size })),
          ),
        ),
      ),
    );
  },
});
