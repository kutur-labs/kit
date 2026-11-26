// A Form as an app writes it: compiles only while `FormStyle.styled` keeps `Form`'s call shape and
// its part's own.
import { UiSchema } from "@effect/ui";
import { Form } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { FormStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  form: { display: "grid", gap: 16, maxInlineSize: 480 },
});

const Sheet = FormStyle.styled(Form, { root: styles.form });

const SignupMessage = UiSchema.TaggedEnum({
  SubmittedForm: { email: Schema.String },
  PressedReset: {},
});

export const Signup = Html.component({
  name: "Signup",
  model: Schema.Struct({ email: Schema.String }),
  message: SignupMessage,
}).make({
  init: () => ({ email: "" }),
  update: {
    SubmittedForm: ($, { email }) => $.evolve({ email }),
    PressedReset: ($) => $.evolve({ email: "" }),
  },
  view: (h) =>
    Sheet(h, {
      onEmit: ({ fields }) => SignupMessage.SubmittedForm({ email: fields["email"] ?? "" }),
      view: (form) =>
        // The result still chains, and the form's children send the app's other messages.
        form
          .root(h.form.attr("aria-label", "Sign up"))
          .class("signup")
          .children(
            h.input.attrs({ name: "email", type: "email" }),
            h.button.attr("type", "submit").children("Sign up"),
            h.button
              .attr("type", "button")
              .on("click", SignupMessage.PressedReset())
              .children("Reset"),
          ),
    }),
});
