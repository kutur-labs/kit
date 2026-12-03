// A page with a Calendar as `CalendarContent` draws it: a picked day, today, the days of other
// months, bounds, closed days and several months. The render and browser tests mount it.

import type { Size, Tone } from "@kutur-kit/effect-ui-stylex/looks";

import { Calendar, CalendarContent } from "@kutur-kit/effect-ui-stylex/calendar";
import { sizes as sized } from "@kutur-kit/effect-ui-stylex/looks";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { DateTime, Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

/** A fixed today, so the server and the browser draw the same month whenever each runs. */
export const today = DateTime.makeUnsafe("2026-11-08T00:00:00Z");

const sizes = ["sm", "md", "lg"] as const satisfies ReadonlyArray<Size>;

const tones = ["neutral", "accent", "danger"] as const satisfies ReadonlyArray<Tone>;

const s = stylex.create({
  // Under a finger the calendar is 308px wide, which a 320px screen holds with 4px each side.
  page: { display: "grid", justifyItems: "start", paddingBlock: space.x6, paddingInline: space.x1 },
});

const Message = UiSchema.TaggedEnum({
  Picked: { date: Schema.DateTimeUtc },
  Turned: { month: Schema.DateTimeUtc },
});

const date = (iso: string | undefined) =>
  iso === undefined ? undefined : DateTime.makeUnsafe(iso);

const isSunday = (day: DateTime.Utc) => DateTime.getPartUtc(day, "weekDay") === 0;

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
    h.main.attrs(stylex.attrs(s.page, h.props.size !== undefined && sized[h.props.size])).children(
      Calendar(h, {
        props: {
          value: model.date,
          month: model.month,
          today,
          min: date(h.props.min),
          max: date(h.props.max),
          disabled: h.props.disabled,
          months: h.props.months,
          locale: "en-GB",
        },
        onEmit: {
          Picked: ({ date: picked }) => Message.Picked({ date: picked }),
          RequestedMonth: ({ month }) => Message.Turned({ month }),
        },
        view: (calendar) =>
          CalendarContent(h, calendar, {
            tone: h.props.tone,
            unavailable: h.props.closed === true ? isSunday : undefined,
          }),
      }),
      h.output.children(model.date === null ? "No date" : DateTime.formatIsoDateUtc(model.date)),
    ),
});
