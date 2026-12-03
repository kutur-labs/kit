// A page with a RangeCalendar as `RangeCalendarContent` draws it: a range across a week's end,
// bounds and a read-only calendar. The render and browser tests mount it.

import { RangeCalendar, RangeCalendarContent } from "@kutur-kit/effect-ui-stylex/range-calendar";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { DateTime, Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { today } from "./visit.ts";

const s = stylex.create({
  // Under a finger the calendar is 308px wide, which a 320px screen holds with 4px each side.
  page: { display: "grid", justifyItems: "start", paddingBlock: space.x6, paddingInline: space.x1 },
});

const Range = Schema.Struct({ start: Schema.DateTimeUtc, end: Schema.DateTimeUtc });

const Message = UiSchema.TaggedEnum({
  Picked: { start: Schema.DateTimeUtc, end: Schema.DateTimeUtc },
  Turned: { month: Schema.DateTimeUtc },
});

const iso = DateTime.formatIsoDateUtc;

export const Stay = Html.component({
  name: "Stay",
  props: Schema.Struct({
    /** The range as the page starts, as two ISO dates, or `null` for none. */
    value: Schema.NullOr(Schema.Struct({ start: Schema.String, end: Schema.String })),
    min: Schema.optional(Schema.String),
    readOnly: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({ range: Schema.NullOr(Range), month: Schema.DateTimeUtc }),
  message: Message,
}).make({
  init: ($) => ({
    range:
      $.props.value === null
        ? null
        : {
            start: DateTime.makeUnsafe($.props.value.start),
            end: DateTime.makeUnsafe($.props.value.end),
          },
    month: DateTime.makeUnsafe("2026-11-01T00:00:00Z"),
  }),

  update: {
    Picked: ($, { start, end }) => $.evolve({ range: { start, end } }),
    Turned: ($, { month }) => $.evolve({ month }),
  },

  view: (h, model) =>
    h.main.attrs(stylex.attrs(s.page)).children(
      RangeCalendar(h, {
        props: {
          value: model.range,
          month: model.month,
          today,
          min: h.props.min === undefined ? undefined : DateTime.makeUnsafe(h.props.min),
          readOnly: h.props.readOnly,
          locale: "en-GB",
        },
        onEmit: {
          Picked: ({ start, end }) => Message.Picked({ start, end }),
          RequestedMonth: ({ month }) => Message.Turned({ month }),
        },
        view: (range) => RangeCalendarContent(h, range),
      }),
      h.output.children(
        model.range === null ? "No stay" : `${iso(model.range.start)} to ${iso(model.range.end)}`,
      ),
    ),
});
