// A page with a TimeField in a Field, with a clock in its start cap. The render and browser tests
// mount it.

import type { Size } from "@kutur-kit/effect-ui-stylex/looks";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldRoot,
} from "@kutur-kit/effect-ui-stylex/field";
import { ClockIcon } from "@kutur-kit/effect-ui-stylex/icons";
import { TimeField, TimeFieldInput, TimeOfDay } from "@kutur-kit/effect-ui-stylex/time-field";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

const sizes = ["sm", "md", "lg"] as const satisfies ReadonlyArray<Size>;

const s = stylex.create({
  page: {
    display: "grid",
    gap: space.x6,
    maxInlineSize: "18rem",
    paddingBlock: space.x6,
    paddingInline: space.x6,
  },
});

const Message = UiSchema.TaggedEnum({
  Committed: { time: Schema.NullOr(TimeOfDay) },
});

export const Meeting = Html.component({
  name: "Meeting",
  props: Schema.Struct({
    /** The start as the page starts, as `HH:mm`, or `null` for none. */
    start: Schema.NullOr(Schema.String),
    /** The locale the time is read and written in. `en-GB`, which counts 24 hours, when left out. */
    locale: Schema.optional(Schema.String),
    /** Draws the clock in the input's start cap. */
    clock: Schema.optional(Schema.Boolean),
    invalid: Schema.optional(Schema.Boolean),
    disabled: Schema.optional(Schema.Boolean),
    size: Schema.optional(Schema.Literals(sizes)),
  }),
  model: Schema.Struct({ start: Schema.NullOr(TimeOfDay) }),
  message: Message,
}).make({
  init: ($) => ({ start: $.props.start === null ? null : TimeOfDay.make($.props.start) }),

  update: {
    Committed: ($, { time }) => $.evolve({ start: time }),
  },

  view: (h, model) =>
    h.main.attrs(stylex.attrs(s.page)).children(
      Field(h, {
        props: { invalid: h.props.invalid, disabled: h.props.disabled, described: true },
        view: (field) =>
          TimeField(h, {
            props: {
              value: model.start,
              locale: h.props.locale ?? "en-GB",
              name: "start",
              disabled: field.disabled,
            },
            onEmit: { Committed: ({ time }) => Message.Committed({ time }) },
            view: (timeField) =>
              FieldRoot(h, field, { size: h.props.size }).children(
                FieldLabel(h, field).children("Starts at"),
                TimeFieldInput(h, timeField, {
                  element: field.control(h.input),
                  invalid: field.invalid,
                  leading: h.props.clock === true ? ClockIcon(h) : undefined,
                }),
                FieldDescription(h, field).children("When the call begins."),
                FieldError(h, field)?.children("Pick a time within opening hours."),
              ),
          }),
      }),
      h.output.children(model.start ?? "No time"),
    ),
});
