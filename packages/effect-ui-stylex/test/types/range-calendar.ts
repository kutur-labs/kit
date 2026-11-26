// A RangeCalendar as an app writes it: compiles only while `RangeCalendarStyle.styled` keeps
// `RangeCalendar`'s call shape and each part's own, options objects included.
import { UiSchema } from "@effect/ui";
import { RangeCalendar } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { RangeCalendarStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { DateTime, Schema } from "effect";

const styles = stylex.create({
  day: { inlineSize: 32, blockSize: 32, borderRadius: 0 },
  band: { backgroundColor: "lightblue" },
  start: { borderStartStartRadius: 16, borderEndStartRadius: 16 },
  end: { borderStartEndRadius: 16, borderEndEndRadius: 16 },
  committed: { fontWeight: 700 },
  dimmed: { opacity: 0.5 },
});

const look = {
  day: (state) => [
    styles.day,
    state.inRange && styles.band,
    state.rangeStart && styles.start,
    state.rangeEnd && styles.end,
    state.selected && styles.committed,
    (state.disabled || state.unavailable) && styles.dimmed,
  ],
} satisfies RangeCalendarStyle.Styles;

const Nights = RangeCalendarStyle.styled(RangeCalendar, look);

const Range = Schema.Struct({ start: Schema.DateTimeUtc, end: Schema.DateTimeUtc });

// Two cases, so a wrapper that inferred Msg from one handler would reject the other's `h`.
const StayMessage = UiSchema.TaggedEnum({
  PickedStay: Range.fields,
  RequestedMonth: { month: Schema.DateTimeUtc },
});

export const Stay = Html.component({
  name: "Stay",
  model: Schema.Struct({ stay: Schema.NullOr(Range), month: Schema.DateTimeUtc }),
  message: StayMessage,
}).make({
  init: () => ({ stay: null, month: DateTime.makeUnsafe("2026-11-01T00:00:00Z") }),
  update: {
    PickedStay: ($, { start, end }) => $.evolve({ stay: { start, end } }),
    RequestedMonth: ($, { month }) => $.evolve({ month }),
  },
  view: (h, model) =>
    Nights(h, {
      props: {
        value: model.stay,
        month: model.month,
        today: DateTime.makeUnsafe("2026-11-26T00:00:00Z"),
      },
      onEmit: {
        Picked: ({ start, end }) => StayMessage.PickedStay({ start, end }),
        RequestedMonth: ({ month }) => StayMessage.RequestedMonth({ month }),
      },
      view: (calendar) =>
        calendar.root(h.div).children(
          calendar.heading(h.h2).children(calendar.title),
          calendar.previous(h.button).children("Previous"),
          calendar.next(h.button).children("Next"),
          // The plain values of the parts object stay beside the parts, `anchor` included.
          calendar.anchor === null ? "Pick the first night" : "Pick the last night",
          calendar.grid(h.table).children(
            h.thead(
              h.tr(
                calendar.weekdays.map((weekday, index) =>
                  calendar.weekday({ element: h.th, index }).children(weekday.short),
                ),
              ),
            ),
            h.tbody(
              calendar.weeks.map((week) =>
                h.tr(
                  week.map((date) =>
                    calendar.cell({ element: h.td, date }).children(
                      // A day's optional `unavailable` passes through, and its result still chains.
                      calendar
                        .day({
                          element: h.button,
                          date,
                          unavailable: DateTime.getPartUtc(date, "weekDay") === 0,
                        })
                        .class("day")
                        .children(String(DateTime.getPartUtc(date, "day"))),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
    }),
});
