import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Button } from "@kutur-kit/effect-ui-stylex-theme/button";
import { Input } from "@kutur-kit/effect-ui-stylex-theme/input";
import { Toggle } from "@kutur-kit/effect-ui-stylex-theme/toggle";
import { ToggleGroup } from "@kutur-kit/effect-ui-stylex-theme/toggle-group";
import {
  color,
  fontSize,
  fontWeight,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import { Toolbar } from "@kutur-kit/effect-ui-stylex-theme/toolbar";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  editor: { display: "grid", gap: space.lg, inlineSize: "100%", maxInlineSize: "36rem" },
  // An Input fills its container, so the toolbar gives this one a width. A flex container, so the
  // input's line adds no room under it.
  find: { display: "flex", inlineSize: "8rem" },
  // The line the toolbar formats.
  sample: { margin: 0, fontSize: fontSize.md, lineHeight: lineHeight.md },
  bold: { fontWeight: fontWeight.strong },
  left: { textAlign: "start" },
  centre: { textAlign: "center" },
  right: { textAlign: "end" },
  note: { margin: 0, color: color.muted, fontSize: fontSize.sm, lineHeight: lineHeight.sm },
  column: { display: "grid", justifyItems: "start", gap: space.md },
});

const Alignment = Schema.Literals(["left", "centre", "right"]);

type Alignment = typeof Alignment.Type;

const alignments = [
  { value: "left", label: "Left" },
  { value: "centre", label: "Centre" },
  { value: "right", label: "Right" },
] satisfies ReadonlyArray<Readonly<{ value: Alignment; label: string }>>;

const clipboard = [
  { value: "cut", label: "Cut" },
  { value: "copy", label: "Copy" },
  { value: "paste", label: "Paste" },
];

const ToolbarDemoMessage = UiSchema.TaggedEnum({
  ToggledBold: { pressed: Schema.Boolean },
  ToggledAlign: { value: Schema.Array(Schema.String) },
  PressedReset: {},
  UpdatedFind: { value: Schema.String },
  PressedClipboard: { action: Schema.String },
});

const ToolbarDemo = Html.component({
  name: "ToolbarDemo",
  model: Schema.Struct({
    bold: Schema.Boolean,
    align: Alignment,
    find: Schema.String,
    clipboard: Schema.NullOr(Schema.String),
  }),
  message: ToolbarDemoMessage,
}).make({
  init: () => ({ bold: false, align: "left" as const, find: "", clipboard: null }),
  update: {
    ToggledBold: ($, { pressed }) => $.evolve({ bold: pressed }),
    // One alignment always holds: a press on the pressed one asks for none, and changes nothing.
    ToggledAlign: ($, { value }) =>
      $.evolve({ align: Alignment.literals.find((name) => value.includes(name)) ?? $.model.align }),
    PressedReset: ($) => $.evolve({ bold: false, align: "left" as const }),
    UpdatedFind: ($, { value }) => $.evolve({ find: value }),
    PressedClipboard: ($, { action }) => $.evolve({ clipboard: action }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div.class(sx(styles.editor)).children(
          Toolbar(h, {
            key: "formatting",
            props: {
              items: [
                { value: "bold" },
                ...alignments.map(({ value }) => ({ value, group: "align" })),
                // With nothing to reset the item is disabled. It keeps its place in the arrow
                // keys' order, so a keyboard finds it.
                { value: "reset", disabled: !model.bold && model.align === "left" },
                { value: "shortcuts" },
                { value: "find" },
              ],
              groups: [{ value: "align" }],
            },
            view: (toolbar) =>
              toolbar.root(h.div.attr("aria-label", "Formatting")).children(
                // A Toggle outside the toolbar's part, which gives the item its look.
                Toggle(h, {
                  element: toolbar.button({ element: h.button, value: "bold" }),
                  props: { pressed: model.bold },
                  onToggle: ({ pressed }) => ToolbarDemoMessage.ToggledBold({ pressed }),
                }).children("Bold"),
                toolbar.separator(h.div),
                toolbar.group({ element: h.div, value: "align" }).children(
                  ToggleGroup(h, {
                    props: {
                      value: [model.align],
                      items: alignments.map(({ value }) => ({ value })),
                    },
                    onEmit: ({ value }) => ToolbarDemoMessage.ToggledAlign({ value }),
                    view: (group) =>
                      group.root(h.div.attr("aria-label", "Alignment")).children(
                        alignments.map(({ value, label }) =>
                          // A ToggleGroup's item inside the toolbar's part.
                          toolbar
                            .button({
                              element: group.item({ element: h.button.key(value), value }),
                              value,
                            })
                            .children(label),
                        ),
                      ),
                  }),
                ),
                toolbar.separator(h.div),
                Button(h, {
                  element: toolbar.button({ element: h.button, value: "reset" }),
                  onPress: ToolbarDemoMessage.PressedReset(),
                }).children("Reset"),
                toolbar
                  .link({ element: h.a.attr("href", "#shortcuts"), value: "shortcuts" })
                  .children("Shortcuts"),
                // The one text input, and the last item: Left and Right move its caret.
                h.div.class(sx(styles.find)).children(
                  Input(h, {
                    element: toolbar.input({
                      element: h.input.attr("aria-label", "Find"),
                      value: "find",
                    }),
                    props: { value: model.find },
                    onUpdate: ({ value }) => ToolbarDemoMessage.UpdatedFind({ value }),
                  }).attr("placeholder", "Find"),
                ),
              ),
          }),
          h.p
            .class(sx(styles.sample, model.bold && styles.bold, styles[model.align]))
            .children("The quick brown fox jumps over the lazy dog."),
          h.p
            .id("shortcuts")
            .class(sx(styles.note))
            .children(
              "Tab reaches the toolbar once. The arrow keys move between its items, and Home and End reach the first and the last.",
            ),
        ),
      ),
      example(
        h,
        {
          heading: "Vertical",
          caption: "The items stand in a column, and Up and Down move between them.",
          code: 'Toolbar(h, { props: { orientation: "vertical", items }, view })',
        },
        canvas(h, "vertical").children(
          h.div.class(sx(styles.column)).children(
            Toolbar(h, {
              key: "clipboard",
              props: {
                orientation: "vertical",
                items: clipboard.map(({ value }) => ({ value })),
              },
              view: (toolbar) =>
                toolbar.root(h.div.attr("aria-label", "Clipboard")).children(
                  clipboard.map(({ value, label }) =>
                    Button(h, {
                      element: toolbar.button({ element: h.button.key(value), value }),
                      onPress: ToolbarDemoMessage.PressedClipboard({ action: label }),
                    }).children(label),
                  ),
                ),
            }),
            h.output
              .class(sx(styles.note))
              .children(model.clipboard === null ? "Nothing yet" : `Last: ${model.clipboard}`),
          ),
        ),
      ),
      example(
        h,
        {
          heading: "Disabled",
          caption:
            "Every button and input is dimmed and takes no press. Each keeps its place in the arrow keys' order.",
          code: "Toolbar(h, { props: { disabled: true, items }, view })",
        },
        canvas(h, "disabled").children(
          Toolbar(h, {
            key: "locked",
            props: {
              disabled: true,
              items: [{ value: "bold" }, { value: "undo" }, { value: "find" }],
            },
            view: (toolbar) =>
              toolbar.root(h.div.attr("aria-label", "Formatting, locked")).children(
                Toggle(h, {
                  element: toolbar.button({ element: h.button, value: "bold" }),
                  props: { pressed: true },
                }).children("Bold"),
                Button(h, {
                  element: toolbar.button({ element: h.button, value: "undo" }),
                }).children("Undo"),
                h.div.class(sx(styles.find)).children(
                  Input(h, {
                    element: toolbar.input({
                      element: h.input.attr("aria-label", "Find, locked"),
                      value: "find",
                    }),
                    props: { value: "fox" },
                  }),
                ),
              ),
          }),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Layout",
  summary: "A row of controls that takes one stop in the tab order.",
  page: (h) => ToolbarDemo(h, {}),
};
