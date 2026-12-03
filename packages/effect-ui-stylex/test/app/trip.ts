// A page with a DateField in a Field and a DatePicker whose trigger lies in its input's end cap.
// The render and browser tests mount it.

import type { Size } from "@kutur-kit/effect-ui-stylex/looks";

import { DateField, DateFieldInput } from "@kutur-kit/effect-ui-stylex/date-field";
import {
  DatePicker,
  DatePickerContent,
  DatePickerInput,
  DatePickerTrigger,
} from "@kutur-kit/effect-ui-stylex/date-picker";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldRoot,
} from "@kutur-kit/effect-ui-stylex/field";
import { field as look, sizes as sized } from "@kutur-kit/effect-ui-stylex/looks";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { DateTime, Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { today } from "./visit.ts";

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
  Returned: { date: Schema.NullOr(Schema.DateTimeUtc) },
  Due: { date: Schema.NullOr(Schema.DateTimeUtc) },
  Opened: {},
  Closed: {},
  Turned: { month: Schema.DateTimeUtc },
});

const parsed = (iso: string | null) => (iso === null ? null : DateTime.makeUnsafe(iso));

export const Trip = Html.component({
  name: "Trip",
  props: Schema.Struct({
    /** The return date as the page starts, as an ISO date, or `null` for none. */
    back: Schema.NullOr(Schema.String),
    /** The due date as the page starts. */
    due: Schema.NullOr(Schema.String),
    /** Whether the picker's calendar shows as the page starts. */
    open: Schema.Boolean,
    invalid: Schema.optional(Schema.Boolean),
    disabled: Schema.optional(Schema.Boolean),
    size: Schema.optional(Schema.Literals(sizes)),
  }),
  model: Schema.Struct({
    back: Schema.NullOr(Schema.DateTimeUtc),
    due: Schema.NullOr(Schema.DateTimeUtc),
    open: Schema.Boolean,
    month: Schema.DateTimeUtc,
  }),
  message: Message,
}).make({
  init: ($) => ({
    back: parsed($.props.back),
    due: parsed($.props.due),
    open: $.props.open,
    month: DateTime.makeUnsafe("2026-11-01T00:00:00Z"),
  }),

  update: {
    Returned: ($, { date }) => $.evolve({ back: date }),
    Due: ($, { date }) => $.evolve({ due: date }),
    Opened: ($) => $.evolve({ open: true }),
    Closed: ($) => $.evolve({ open: false }),
    Turned: ($, { month }) => $.evolve({ month }),
  },

  view: (h, model) =>
    h.main.attrs(stylex.attrs(s.page)).children(
      Field(h, {
        props: { invalid: h.props.invalid, disabled: h.props.disabled, described: true },
        view: (field) =>
          DateField(h, {
            props: {
              value: model.back,
              locale: "en-GB",
              name: "back",
              disabled: field.disabled,
            },
            onEmit: { Committed: ({ date }) => Message.Returned({ date }) },
            view: (dateField) =>
              FieldRoot(h, field, { size: h.props.size }).children(
                FieldLabel(h, field).children("Return"),
                DateFieldInput(h, dateField, {
                  element: field.control(h.input),
                  invalid: field.invalid,
                }),
                FieldDescription(h, field).children("The day you fly home."),
                FieldError(h, field)?.children("Pick a day after the trip starts."),
              ),
          }),
      }),
      DatePicker(h, {
        props: {
          value: model.due,
          open: model.open,
          month: model.month,
          today,
          min: today,
          locale: "en-GB",
          disabled: h.props.disabled,
          sideOffset: 6,
        },
        onEmit: {
          Picked: ({ date }) => Message.Due({ date }),
          RequestedOpen: () => Message.Opened(),
          RequestedClose: () => Message.Closed(),
          RequestedMonth: ({ month }) => Message.Turned({ month }),
        },
        view: (picker) =>
          h.div
            .attrs(stylex.attrs(look.root, h.props.size !== undefined && sized[h.props.size]))
            .children(
              h.label.attrs({ for: "due", ...stylex.attrs(look.label) }).children("Due date"),
              DatePickerInput(h, picker, {
                trailing: DatePickerTrigger(h, picker, { label: "Choose the due date" }),
              }).attr("id", "due"),
              DatePickerContent(h, picker, { label: "Due date" }),
            ),
      }),
      h.output.children(model.due === null ? "No due date" : DateTime.formatIsoDateUtc(model.due)),
    ),
});
