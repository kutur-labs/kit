// A page with a Calendar as `CalendarContent` draws it: a picked day, today, the days of other
// months, bounds, closed days and several months. The render and browser tests mount it.

import type { Size, Tone } from "./kinds.ts";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Calendar, CalendarContent } from "@kutur-kit/ui/calendar";
import { DateTime, Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { s } from "./visit.css.ts";

/** A fixed today, so the server and the browser draw the same month whenever each runs. */
export const today = DateTime.makeUnsafe("2026-11-08T00:00:00Z");

const sizes = ["sm", "md", "lg"] as const satisfies ReadonlyArray<Size>;

const tones = ["neutral", "accent", "danger"] as const satisfies ReadonlyArray<Tone>;

const Message = UiSchema.TaggedEnum({
  Picked: { date: Schema.DateTimeUtc },
  Turned: { month: Schema.DateTimeUtc },
});

const date = (iso: string | undefined) =>
  iso === undefined ? undefined : DateTime.makeUnsafe(iso);

/** The Sundays of the shown months, from the first grid's leading days on. */
const sundays = [1, 8, 15, 22, 29, 36].map((day) =>
  DateTime.add(DateTime.makeUnsafe("2026-11-01T00:00:00Z"), { days: day - 1 }),
);

export const Visit = Html.component({
  name: "Visit",
  props: Schema.Struct({
    /** The picked day as the page starts, as an ISO date, or `null` for none. */
    value: Schema.NullOr(Schema.String),
    min: Schema.optional(Schema.String),
    max: Schema.optional(Schema.String),
    disabled: Schema.optional(Schema.Boolean),
    /** Closes Sundays: they keep their place and cannot be picked. */
    closed: Schema.optional(Schema.Boolean),
    size: Schema.optional(Schema.Literals(sizes)),
    tone: Schema.optional(Schema.Literals(tones)),
    /** How many months it shows side by side. One when left out. */
    months: Schema.optional(Schema.Int),
  }),
  model: Schema.Struct({ date: Schema.NullOr(Schema.DateTimeUtc), month: Schema.DateTimeUtc }),
  message: Message,
}).make({
  init: ($) => ({
    date: $.props.value === null ? null : DateTime.makeUnsafe($.props.value),
    month: DateTime.makeUnsafe("2026-11-01T00:00:00Z"),
  }),

  update: {
    Picked: ($, { date: picked }) => $.evolve({ date: picked }),
    Turned: ($, { month }) => $.evolve({ month }),
  },

  view: (h, model) =>
    Style.on(h, "main", s.page, { props: { size: h.props.size } }).children(
      Calendar(h, {
        props: {
          value: model.date,
          month: model.month,
          today,
          min: date(h.props.min),
          max: date(h.props.max),
          disabled: h.props.disabled,
          months: h.props.months,
          unavailable: h.props.closed === true ? sundays : undefined,
          locale: "en-GB",
        },
        onEmit: {
          Picked: ({ date: picked }) => Message.Picked({ date: picked }),
          RequestedMonth: ({ month }) => Message.Turned({ month }),
        },
        view: (calendar) =>
          CalendarContent(h, calendar, {
            tone: h.props.tone,
          }),
      }),
      h.output.children(model.date === null ? "No date" : DateTime.formatIsoDateUtc(model.date)),
    ),
});
