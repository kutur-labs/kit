// A page with a NumberField in a Field: its label in the scrub area, a minus and a plus in the
// caps, a description, and a line that reports the number. The render and browser tests mount it.

import type { Size } from "@kutur-kit/effect-ui-stylex/looks";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldRoot,
} from "@kutur-kit/effect-ui-stylex/field";
import {
  NumberField,
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldRoot,
  NumberFieldScrubArea,
  NumberFieldScrubAreaCursor,
} from "@kutur-kit/effect-ui-stylex/number-field";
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
    maxInlineSize: "14rem",
    paddingBlock: space.x6,
    paddingInline: space.x6,
  },
});

const Message = UiSchema.TaggedEnum({
  Updated: { value: Schema.NullOr(Schema.Finite) },
});

export const Seats = Html.component({
  name: "Seats",
  props: Schema.Struct({
    value: Schema.NullOr(Schema.Finite),
    readOnly: Schema.optional(Schema.Boolean),
    disabled: Schema.optional(Schema.Boolean),
    invalid: Schema.optional(Schema.Boolean),
    size: Schema.optional(Schema.Literals(sizes)),
  }),
  model: Schema.Struct({ seats: Schema.NullOr(Schema.Finite) }),
  message: Message,
}).make({
  init: ($) => ({ seats: $.props.value }),

  update: {
    Updated: ($, { value }) => $.evolve({ seats: value }),
  },

  view: (h, model) =>
    h.main.attrs(stylex.attrs(s.page)).children(
      Field(h, {
        props: {
          invalid: h.props.invalid,
          disabled: h.props.disabled,
          described: true,
          filled: model.seats !== null,
        },
        view: (field) =>
          FieldRoot(h, field, { size: h.props.size }).children(
            NumberField(h, {
              props: {
                value: model.seats,
                min: 1,
                max: 5,
                name: "seats",
                locale: "en-GB",
                readOnly: h.props.readOnly,
                disabled: field.disabled,
              },
              onEmit: {
                Updated: ({ value }) => Message.Updated({ value }),
                Committed: () => undefined,
              },
              view: (numberField) =>
                NumberFieldRoot(h, numberField).children(
                  // A drag across the label changes the number.
                  NumberFieldScrubArea(h, numberField).children(
                    FieldLabel(h, field).children("Seats"),
                    NumberFieldScrubAreaCursor(h, numberField),
                  ),
                  NumberFieldGroup(h, numberField).children(
                    NumberFieldDecrement(h, numberField),
                    NumberFieldInput(h, numberField, {
                      element: field.control(h.input),
                      invalid: field.invalid && !field.disabled,
                    }),
                    NumberFieldIncrement(h, numberField),
                  ),
                ),
            }),
            FieldDescription(h, field).children("Up to five on this plan."),
            FieldError(h, field)?.children("Pick at least one seat."),
          ),
      }),
      h.output.children(model.seats === null ? "No seats" : `${model.seats} of 5 seats`),
    ),
});
