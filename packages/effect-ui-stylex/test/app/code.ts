// A page with an OTPField in a Field: a label that focuses the first slot, six slots and a line
// that reports what was typed. The browser tests mount it.

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldRoot,
} from "@kutur-kit/effect-ui-stylex/field";
import { OTPField, OTPFieldInput, OTPFieldRoot } from "@kutur-kit/effect-ui-stylex/otp-field";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Redacted, Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

const s = stylex.create({
  page: { display: "grid", gap: space.x4, paddingBlock: space.x6, paddingInline: space.x6 },
});

const Message = UiSchema.TaggedEnum({
  Updated: { value: Schema.Redacted(Schema.String) },
  Completed: {},
  Rejected: {},
});

export const Code = Html.component({
  name: "Code",
  props: Schema.Struct({
    /** The code as the page starts. */
    value: Schema.String,
    readOnly: Schema.optional(Schema.Boolean),
    disabled: Schema.optional(Schema.Boolean),
    invalid: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({
    code: Schema.Redacted(Schema.String),
    status: Schema.Literals(["entering", "complete", "rejected"]),
  }),
  message: Message,
}).make({
  init: ($) => ({ code: Redacted.make($.props.value), status: "entering" as const }),

  update: {
    Updated: ($, { value }) => $.evolve({ code: value, status: "entering" as const }),
    Completed: ($) => $.evolve({ status: "complete" as const }),
    Rejected: ($) => $.evolve({ status: "rejected" as const }),
  },

  view: (h, model) =>
    h.main.attrs(stylex.attrs(s.page)).children(
      // The field and the code share an id: the label's `for` is the first slot's.
      Field(h, {
        props: {
          id: "code",
          invalid: h.props.invalid,
          disabled: h.props.disabled,
          described: true,
        },
        view: (field) =>
          FieldRoot(h, field).children(
            FieldLabel(h, field).children("Verification code"),
            OTPField(h, {
              props: {
                id: "code",
                value: model.code,
                length: 6,
                name: "code",
                readOnly: h.props.readOnly,
                disabled: field.disabled,
              },
              onEmit: {
                Updated: ({ value }) => Message.Updated({ value }),
                Completed: () => Message.Completed(),
                Rejected: () => Message.Rejected(),
              },
              view: (otpField) =>
                OTPFieldRoot(h, otpField).children(
                  Array.from({ length: otpField.length }, (_, index) =>
                    OTPFieldInput(h, otpField, index, {
                      invalid: field.invalid && !field.disabled,
                    }),
                  ),
                ),
            }),
            FieldDescription(h, field).children("Sent to your phone."),
            FieldError(h, field)?.children("That code has expired."),
          ),
      }),
      h.output.children(
        {
          complete: "Code entered.",
          rejected: "Digits only.",
          entering: `${Redacted.value(model.code).length} of 6 digits.`,
        }[model.status],
      ),
    ),
});
