// An Input as an app writes it: compiles only while `InputStyle.styled` keeps `Input`'s call
// shape.
import { UiSchema } from "@effect/ui";
import { Input } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { InputStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  input: {
    minBlockSize: 44,
    paddingInline: 12,
    borderColor: { default: "gray", ":focus-visible": "royalblue" },
    backgroundColor: { default: "white", ":read-only": "whitesmoke" },
  },
  disabled: { opacity: 0.5, cursor: "not-allowed" },
});

const Text = InputStyle.styled(Input, {
  root: (state) => [styles.input, state.disabled && styles.disabled],
});

// What `Input` is assignable to, the styled one is too.
export const sameCall: typeof Input = Text;

// Two cases, so a wrapper that inferred Msg from one onUpdate alone would reject the other's `h`.
const ProfileMessage = UiSchema.TaggedEnum({
  UpdatedName: { value: Schema.String },
  UpdatedEmail: { value: Schema.String },
});

export const Profile = Html.component({
  name: "Profile",
  model: Schema.Struct({ name: Schema.String, email: Schema.String, saving: Schema.Boolean }),
  message: ProfileMessage,
}).make({
  init: () => ({ name: "Ada", email: "", saving: false }),
  update: {
    UpdatedName: ($, { value }) => $.evolve({ name: value }),
    UpdatedEmail: ($, { value }) => $.evolve({ email: value }),
  },
  view: (h, model) =>
    h.form(
      h.label(
        "Name",
        Text(h, {
          props: { value: model.name, disabled: model.saving },
          onUpdate: ({ value }) => ProfileMessage.UpdatedName({ value }),
        })
          .class("name")
          .attr("name", "name"),
      ),
      // The app's own builder, and an input that reports nothing.
      Text(h, {
        element: h.input.attrs({ type: "email", "aria-label": "Email" }),
        props: { value: model.email },
        onUpdate: ({ value }) => ProfileMessage.UpdatedEmail({ value }),
      }),
      Text(h, { props: { value: "fixed" } }).attr("readonly", ""),
    ),
});
