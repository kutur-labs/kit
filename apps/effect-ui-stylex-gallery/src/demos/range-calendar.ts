import type { Demo } from "../demo.ts";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { RangeCalendar } from "@kutur-kit/effect-ui-stylex-theme/range-calendar";
import {
  color,
  fontSize,
  lineHeight,
  space,
} from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { DateTime, Duration, Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  column: { display: "grid", justifyItems: "center", gap: space.md },
  status: { color: color.muted, fontSize: fontSize.sm, lineHeight: lineHeight.sm },
});

const Range = Schema.Struct({ start: Schema.DateTimeUtc, end: Schema.DateTimeUtc });

type Range = typeof Range.Type;

const Calendar = Schema.Literals(["stay", "bounded", "booked"]);

type Calendar = typeof Calendar.Type;

const RangeCalendarDemoMessage = UiSchema.TaggedEnum({
  PickedRange: { calendar: Calendar, range: Range },
  RequestedMonth: { calendar: Calendar, month: Schema.DateTimeUtc },
});

type RangeCalendarDemoMessage = typeof RangeCalendarDemoMessage.Type;

// The day the page is drawn for. A demo reads no clock: the server and the browser must draw the
// same month, with the same day marked as today.
const today = DateTime.makeUnsafe("2026-11-26T00:00:00Z");

const november = DateTime.makeUnsafe("2026-11-01T00:00:00Z");

const day = (date: DateTime.Utc) =>
  DateTime.formatUtc(date, { locale: "en-GB", day: "numeric", month: "long" });

// The range in words: its nights, and its first and last day. A range may start and end on one
// day.
const inWords = ({ start, end }: Range) => {
  const nights = Math.round(Duration.toDays(DateTime.distance(start, end)));

  return nights === 0
    ? `A day visit on ${day(start)}`
    : `${nights} ${nights === 1 ? "night" : "nights"}, ${day(start)} to ${day(end)}`;
};

// One month with its heading, its two arrows and its grid of days, and the range in words under
// it. `min` and `max` bound the days that can be picked.
const calendar = (
  h: Html.H<RangeCalendarDemoMessage>,
  name: Calendar,
  props: Readonly<{
    value: Range | null;
    month: DateTime.Utc;
    min?: DateTime.Utc;
    max?: DateTime.Utc;
    readOnly?: boolean;
  }>,
) =>
  h.div.class(sx(styles.column)).children(
    RangeCalendar(h, {
      key: name,
      props: { ...props, today, locale: "en-GB" },
      onEmit: {
        Picked: ({ start, end }) =>
          RangeCalendarDemoMessage.PickedRange({ calendar: name, range: { start, end } }),
        RequestedMonth: ({ month }) =>
          RangeCalendarDemoMessage.RequestedMonth({ calendar: name, month }),
      },
      view: (parts) =>
        parts
          .root(h.div)
          .children(
            parts.heading(h.h2).children(parts.title),
            parts
              .previous(h.button.attr("aria-label", "Previous month"))
              .children(RangeCalendar.previousIcon(h)),
            parts
              .next(h.button.attr("aria-label", "Next month"))
              .children(RangeCalendar.nextIcon(h)),
            parts
              .grid(h.table)
              .children(
                h.thead(
                  h.tr(
                    parts.weekdays.map((weekday, index) =>
                      parts
                        .weekday({ element: h.th, index })
                        .attr("abbr", weekday.long)
                        .children(weekday.short),
                    ),
                  ),
                ),
                h.tbody(
                  parts.weeks.map((week) =>
                    h.tr(
                      week.map((date) =>
                        parts
                          .cell({ element: h.td, date })
                          .children(
                            parts
                              .day({ element: h.button, date })
                              .children(String(DateTime.getPartUtc(date, "day"))),
                          ),
                      ),
                    ),
                  ),
                ),
              ),
          ),
    }),
    h.output
      .class(sx(styles.status))
      .children(props.value === null ? "No days picked" : inWords(props.value)),
  );

const View = Schema.Struct({ value: Schema.NullOr(Range), month: Schema.DateTimeUtc });

const RangeCalendarDemo = Html.component({
  name: "RangeCalendarDemo",
  model: Schema.Struct({ stay: View, bounded: View, booked: View }),
  message: RangeCalendarDemoMessage,
}).make({
  init: () => ({
    stay: {
      value: {
        start: DateTime.makeUnsafe("2026-11-10T00:00:00Z"),
        end: DateTime.makeUnsafe("2026-11-18T00:00:00Z"),
      },
      month: november,
    },
    bounded: { value: null, month: november },
    booked: {
      value: {
        start: DateTime.makeUnsafe("2026-11-27T00:00:00Z"),
        end: DateTime.makeUnsafe("2026-11-29T00:00:00Z"),
      },
      month: november,
    },
  }),
  update: {
    PickedRange: ($, { calendar, range }) =>
      $.evolve({ [calendar]: { ...$.model[calendar], value: range } }),
    RequestedMonth: ($, { calendar, month }) =>
      $.evolve({ [calendar]: { ...$.model[calendar], month } }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(calendar(h, "stay", model.stay)),
      example(
        h,
        {
          heading: "Bounded",
          caption:
            "Days before min and after max take no press, and the arrows stop at their months: here today and the eight weeks after it.",
          code: "RangeCalendar(h, { props: { value, month, today, min, max }, onEmit, view })",
        },
        canvas(h, "bounded").children(
          calendar(h, "bounded", {
            ...model.bounded,
            min: today,
            max: DateTime.add(today, { weeks: 8 }),
          }),
        ),
      ),
      example(
        h,
        {
          heading: "Read-only",
          caption: "The calendar shows its range and its months, and picks nothing.",
          code: "RangeCalendar(h, { props: { value, month, today, readOnly: true }, onEmit, view })",
        },
        canvas(h, "read-only").children(calendar(h, "booked", { ...model.booked, readOnly: true })),
      ),
    ),
});

export const demo: Demo = {
  group: "Forms",
  summary: "A month of days to pick a first and a last day from.",
  page: (h) => RangeCalendarDemo(h, {}),
};
