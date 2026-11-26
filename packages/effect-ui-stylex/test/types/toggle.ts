// A Toggle as an app writes it: compiles only while `ToggleStyle.styled` keeps `Toggle`'s call
// shape.
import { UiSchema } from "@effect/ui";
import { Toggle } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { ToggleStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  tool: {
    minBlockSize: 44,
    minInlineSize: 44,
    backgroundColor: { default: "transparent", ":hover": "whitesmoke" },
    outline: { default: "none", ":focus-visible": "2px solid royalblue" },
  },
  pressed: { backgroundColor: "gainsboro", fontWeight: 700 },
  disabled: { opacity: 0.5, cursor: "not-allowed" },
});

const Tool = ToggleStyle.styled(Toggle, {
  root: (state) => [
    styles.tool,
    state.pressed && styles.pressed,
    state.disabled && styles.disabled,
  ],
});

// What `Toggle` is assignable to, the styled one is too.
export const sameCall: typeof Toggle = Tool;

// Two cases, so a wrapper that inferred Msg from one onToggle alone would reject the other's `h`.
const EditorMessage = UiSchema.TaggedEnum({
  ToggledBold: { pressed: Schema.Boolean },
  ToggledItalic: { pressed: Schema.Boolean },
});

export const Editor = Html.component({
  name: "Editor",
  model: Schema.Struct({ bold: Schema.Boolean, italic: Schema.Boolean }),
  message: EditorMessage,
}).make({
  init: () => ({ bold: false, italic: false }),
  update: {
    ToggledBold: ($, { pressed }) => $.evolve({ bold: pressed }),
    ToggledItalic: ($, { pressed }) => $.evolve({ italic: pressed }),
  },
  view: (h, model) =>
    h.div(
      Tool(h, {
        props: { pressed: model.bold },
        onToggle: ({ pressed }) => EditorMessage.ToggledBold({ pressed }),
      })
        .class("tool")
        .attr("aria-label", "Bold")
        .children("B"),
      // The app's own builder, and a toggle that reports nothing.
      Tool(h, {
        element: h.button.attr("aria-label", "Italic"),
        props: { pressed: model.italic, disabled: model.bold },
        onToggle: ({ pressed }) => EditorMessage.ToggledItalic({ pressed }),
      }).children("I"),
      Tool(h, { props: { pressed: true, disabled: true } }).children("U"),
    ),
});
