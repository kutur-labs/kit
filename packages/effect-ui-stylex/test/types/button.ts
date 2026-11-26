// The README's Button, as an app writes it: compiles only while `ButtonStyle.styled` keeps
// `Button`'s call shape.
import { UiSchema } from "@effect/ui";
import { Button } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { ButtonStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  button: {
    minBlockSize: 44,
    paddingInline: 16,
    backgroundColor: { default: "black", ":hover": "dimgray" },
    color: "white",
    outline: { default: "none", ":focus-visible": "2px solid royalblue" },
  },
  disabled: { opacity: 0.5, cursor: "not-allowed" },
});

const Save = ButtonStyle.styled(Button, {
  root: (state) => [styles.button, state.disabled && styles.disabled],
});

// What `Button` is assignable to, the styled one is too.
export const sameCall: typeof Button = Save;

// Two cases, so a wrapper that inferred Msg from onPress alone would reject the other's `h`.
const EditorMessage = UiSchema.TaggedEnum({ PressedSave: {}, PressedCancel: {} });

export const Editor = Html.component({
  name: "Editor",
  model: Schema.Struct({ saving: Schema.Boolean }),
  message: EditorMessage,
}).make({
  init: () => ({ saving: false }),
  update: {
    PressedSave: ($) => $.evolve({ saving: true }),
    PressedCancel: ($) => $.evolve({ saving: false }),
  },
  view: (h, model) =>
    h.form(
      Save(h, {
        props: { disabled: model.saving, focusableWhenDisabled: true, type: "submit" },
        onPress: EditorMessage.PressedSave(),
      })
        .class("save")
        .children(model.saving ? "Saving" : "Save"),
      // The app's own builder, and no options at all.
      Save(h, { element: h.button.attr("form", "editor"), onPress: EditorMessage.PressedCancel() }),
      Save(h).children("Help"),
    ),
});
