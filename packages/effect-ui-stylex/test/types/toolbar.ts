// A Toolbar as an app writes it: compiles only while `ToolbarStyle.styled` keeps `Toolbar`'s call
// shape and each part's own, the items' options objects included, and while an item part still
// stacks with a Button outside it and a ToggleGroup's item inside it.
import { UiSchema } from "@effect/ui";
import { Button, ToggleGroup, Toolbar } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { ButtonStyle, ToggleGroupStyle, ToolbarStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  bar: { display: "flex", gap: 4, padding: 4 },
  column: { flexDirection: "column" },
  group: { display: "flex", gap: 2 },
  tool: {
    minBlockSize: 44,
    minInlineSize: 44,
    outline: { default: "none", ":focus-visible": "2px solid royalblue" },
  },
  dimmed: { opacity: 0.5 },
  pressed: { backgroundColor: "gainsboro" },
  rule: { backgroundColor: "gainsboro" },
  tall: { inlineSize: 1, alignSelf: "stretch" },
  flat: { blockSize: 1 },
  search: { minInlineSize: 160 },
  label: { fontWeight: 700 },
});

const Bar = ToolbarStyle.styled(Toolbar, {
  root: (state) => [styles.bar, state.orientation === "vertical" && styles.column],
  group: styles.group,
  button: (state) => [styles.tool, state.disabled && styles.dimmed],
  link: styles.tool,
  input: (state) => [styles.search, state.disabled && styles.dimmed],
  separator: (state) => [styles.rule, state.orientation === "vertical" ? styles.tall : styles.flat],
});

const Action = ButtonStyle.styled(Button, { root: styles.label });

const Alignment = ToggleGroupStyle.styled(ToggleGroup, {
  item: (state) => state.pressed && styles.pressed,
});

const alignments = ["left", "right"];

const EditorMessage = UiSchema.TaggedEnum({
  PressedSave: {},
  ToggledAlign: { value: Schema.Array(Schema.String) },
});

export const Editor = Html.component({
  name: "Editor",
  model: Schema.Struct({ align: Schema.Array(Schema.String), saved: Schema.Boolean }),
  message: EditorMessage,
}).make({
  init: () => ({ align: ["left"], saved: false }),
  update: {
    PressedSave: ($) => $.evolve({ saved: true }),
    ToggledAlign: ($, { value }) => $.evolve({ align: value }),
  },
  view: (h, model) =>
    Bar(h, {
      props: {
        items: [
          { value: "save", disabled: model.saved },
          ...alignments.map((value) => ({ value, group: "align" })),
          { value: "help" },
          { value: "search" },
        ],
        groups: [{ value: "align" }],
      },
      view: (toolbar) =>
        toolbar
          .root(h.div.attr("aria-label", "Formatting"))
          .class("toolbar")
          .children(
            // A styled Button outside the item part, which reads the toolbar's disabled too.
            Action(h, {
              element: toolbar.button({ element: h.button, value: "save" }),
              props: { disabled: toolbar.isDisabled("save") },
              onPress: EditorMessage.PressedSave(),
            }).children("Save"),
            toolbar.separator(h.div),
            toolbar.group({ element: h.div, value: "align" }).children(
              Alignment(h, {
                props: { value: model.align, items: alignments.map((value) => ({ value })) },
                onEmit: ({ value }) => EditorMessage.ToggledAlign({ value }),
                view: (toggleGroup) =>
                  toggleGroup.root(h.div).children(
                    alignments.map((value) =>
                      // A styled ToggleGroup's item inside the item part, and the result still
                      // chains.
                      toolbar
                        .button({ element: toggleGroup.item({ element: h.button, value }), value })
                        .class("tool")
                        .children(value),
                    ),
                  ),
              }),
            ),
            toolbar.link({ element: h.a.attr("href", "/help"), value: "help" }).children("Help"),
            toolbar
              .input({ element: h.input.attr("aria-label", "Search"), value: "search" })
              .attr("placeholder", toolbar.orientation),
          ),
    }),
});
