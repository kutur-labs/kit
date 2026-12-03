// A page with a Form around a Fieldset of two Fields, its actions and what a submit reports. The
// page checks what the form reads on submit. The render and browser tests mount it.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import {
  Field,
  FieldError,
  FieldInput,
  FieldLabel,
  FieldRoot,
} from "@kutur-kit/effect-ui-stylex/field";
import { Fieldset, FieldsetLegend, FieldsetRoot } from "@kutur-kit/effect-ui-stylex/fieldset";
import { Form, FormActions, FormRoot } from "@kutur-kit/effect-ui-stylex/form";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

const s = stylex.create({
  page: { maxInlineSize: "22rem", paddingBlock: space.x6, paddingInline: space.x6 },
});

const Message = UiSchema.TaggedEnum({
  Typed: { name: Schema.Literals(["name", "email"]), value: Schema.String },
  Submitted: { fields: Schema.Record(Schema.String, Schema.String) },
});

export const Signup = Html.component({
  name: "Signup",
  props: Schema.Struct({
    /** Whether the fieldset is disabled, with every control in it. */
    disabled: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({
    name: Schema.String,
    email: Schema.String,
    missing: Schema.Struct({ name: Schema.Boolean, email: Schema.Boolean }),
    signedUp: Schema.NullOr(Schema.String),
  }),
  message: Message,
}).make({
  init: () => ({ name: "", email: "", missing: { name: false, email: false }, signedUp: null }),

  update: {
    Typed: ($, { name, value }) => $.evolve({ [name]: value }),
    Submitted: ($, { fields }) => {
      const name = (fields["name"] ?? "").trim();
      const email = (fields["email"] ?? "").trim();
      const missing = { name: name === "", email: !email.includes("@") };

      return $.evolve({
        missing,
        signedUp: missing.name || missing.email ? null : `${name}, ${email}`,
      });
    },
  },

  view: (h, model) =>
    h.main.attrs(stylex.attrs(s.page)).children(
      Form(h, {
        onEmit: ({ fields }) => Message.Submitted({ fields }),
        view: (form) =>
          FormRoot(h, form).children(
            Fieldset(h, {
              props: { disabled: h.props.disabled },
              view: (fieldset) =>
                FieldsetRoot(h, fieldset).children(
                  FieldsetLegend(h, fieldset).children("Contact"),
                  Field(h, {
                    key: "name",
                    props: { invalid: model.missing.name || undefined },
                    view: (field) =>
                      FieldRoot(h, field).children(
                        FieldLabel(h, field).children("Name"),
                        FieldInput(h, field, {
                          props: { value: model.name },
                          onUpdate: ({ value }) => Message.Typed({ name: "name", value }),
                        }).attrs({
                          name: "name",
                          autocomplete: "name",
                        }),
                        FieldError(h, field)?.children("Enter your name."),
                      ),
                  }),
                  Field(h, {
                    key: "email",
                    props: { invalid: model.missing.email || undefined },
                    view: (field) =>
                      FieldRoot(h, field).children(
                        FieldLabel(h, field).children("Email"),
                        FieldInput(h, field, {
                          props: { value: model.email },
                          onUpdate: ({ value }) => Message.Typed({ name: "email", value }),
                        }).attrs({
                          type: "email",
                          name: "email",
                          autocomplete: "email",
                        }),
                        FieldError(h, field)?.children("Enter an email address."),
                      ),
                  }),
                ),
            }),
            FormActions(h).children(
              Button(h, { variant: "solid", props: { type: "submit" } }).children("Sign up"),
              h.output.children(model.signedUp === null ? "" : `Signed up ${model.signedUp}`),
            ),
          ),
      }),
    ),
});
