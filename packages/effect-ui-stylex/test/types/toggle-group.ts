// A ToggleGroup as an app writes it: compiles only while `ToggleGroupStyle.styled` keeps
// `ToggleGroup`'s call shape and each part's own, the item's options object included.
import { UiSchema } from "@effect/ui";
import { ToggleGroup } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { ToggleGroupStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  group: { display: "inline-flex", gap: 2 },
  column: { flexDirection: "column" },
  tool: {
    minBlockSize: 44,
    minInlineSize: 44,
    outline: { default: "none", ":focus-visible": "2px solid royalblue" },
  },
  pressed: { backgroundColor: "gainsboro" },
  dimmed: { opacity: 0.5 },
});

const Alignment = ToggleGroupStyle.styled(ToggleGroup, {
  root: (state) => [
    styles.group,
    state.orientation === "vertical" && styles.column,
    state.disabled && styles.dimmed,
  ],
  item: (state) => [styles.tool, state.pressed && styles.pressed, state.disabled && styles.dimmed],
});

const alignments = ["left", "center", "right"];

const EditorMessage = UiSchema.TaggedEnum({
  ToggledAlign: { value: Schema.Array(Schema.String) },
  PressedReset: {},
});

export const Editor = Html.component({
  name: "Editor",
  model: Schema.Struct({ align: Schema.Array(Schema.String) }),
  message: EditorMessage,
}).make({
  init: () => ({ align: ["left"] }),
  update: {
    ToggledAlign: ($, { value }) => $.evolve({ align: value }),
    PressedReset: ($) => $.evolve({ align: ["left"] }),
  },
  view: (h, model) =>
    Alignment(h, {
      props: { value: model.align, items: alignments.map((value) => ({ value })) },
      onEmit: ({ value }) => EditorMessage.ToggledAlign({ value }),
      view: (toggleGroup) =>
        toggleGroup
          .root(h.div.attr("aria-label", "Text alignment"))
          .class("alignment")
          .children(
            alignments.map((value) =>
              // The result still chains.
              toggleGroup
                .item({ element: h.button.attr("aria-label", `Align ${value}`), value })
                .class("tool")
                .children(value),
            ),
            h.button
              .on("click", EditorMessage.PressedReset())
              .children(toggleGroup.multiple ? "Reset all" : toggleGroup.orientation),
          ),
    }),
});
