// A page with a Field as its drawn elements compose it: a label, an Input with an icon and a
// clear button in its caps, a description and an error. The render and browser tests mount it.

import type { Size } from "@kutur-kit/effect-ui-stylex/looks";

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldInput,
  FieldLabel,
  FieldRoot,
} from "@kutur-kit/effect-ui-stylex/field";
import { Icon } from "@kutur-kit/effect-ui-stylex/icons";
import { InputClear } from "@kutur-kit/effect-ui-stylex/input";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

const sizes = ["sm", "md", "lg"] as const satisfies ReadonlyArray<Size>;

const s = stylex.create({
  page: {
    display: "grid",
    gap: space.x4,
    maxInlineSize: "22rem",
    paddingBlock: space.x6,
    paddingInline: space.x6,
  },
  end: { justifySelf: "end" },
});

// An app's own glyph, drawn as the library draws its own: in the line's box.
const At = <Msg>(h: Html.H<Msg>) =>
  Icon(
    h,
    "M8 10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
    "M10.5 5.5v3.25a1.75 1.75 0 0 0 3.5 0V8a6 6 0 1 0-2.4 4.8",
  );

const Message = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Cleared: {},
  Submitted: {},
});

export const Account = Html.component({
  name: "Account",
  props: Schema.Struct({
    /** The email as the page starts. */
    email: Schema.String,
    /** Whether the form was sent as the page starts, which shows an address that is wrong. */
    submitted: Schema.optional(Schema.Boolean),
    size: Schema.optional(Schema.Literals(sizes)),
    disabled: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({ email: Schema.String, submitted: Schema.Boolean }),
  message: Message,
}).make({
  init: ($) => ({ email: $.props.email, submitted: $.props.submitted ?? false }),

  update: {
    Typed: ($, { value }) => $.evolve({ email: value }),
    Cleared: ($) => $.evolve({ email: "" }),
    Submitted: ($) => $.evolve({ submitted: true }),
  },

  view: (h, model) => {
    // Wrong once the form was sent without an address in it.
    const invalid = model.submitted && !model.email.includes("@");

    return h.main.attrs(stylex.attrs(s.page)).children(
      Field(h, {
        props: {
          invalid: model.submitted ? invalid : undefined,
          disabled: h.props.disabled,
          described: true,
          filled: model.email !== "",
        },
        view: (field) =>
          FieldRoot(h, field, { size: h.props.size }).children(
            FieldLabel(h, field).children("Email"),
            FieldInput(h, field, {
              props: { value: model.email },
              onUpdate: ({ value }) => Message.Typed({ value }),
              leading: At(h),
              // Always drawn, and hidden while there is nothing to clear: the text keeps its room.
              trailing: InputClear(h, {
                label: "Clear the email",
                hidden: model.email === "",
                onPress: Message.Cleared(),
              }),
            }).attrs({
              type: "email",
              name: "email",
              autocomplete: "email",
              placeholder: "ada@example.com",
            }),
            FieldDescription(h, field).children("We only use it to sign you in."),
            FieldError(h, field)?.children("Enter an email address."),
          ),
      }),
      Button(h, {
        variant: "solid",
        size: h.props.size,
        style: s.end,
        onPress: Message.Submitted(),
      }).children("Continue"),
    );
  },
});
