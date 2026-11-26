// A Calendar as an app writes it: compiles only while `CalendarStyle.styled` keeps `Calendar`'s
// call shape and each part's own, options objects included.
import { UiSchema } from "@effect/ui";
import { Calendar } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { CalendarStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";
import { DateTime, Schema } from "effect";

const styles = stylex.create({
  root: { display: "grid", gap: 8 },
  dimmed: { opacity: 0.5 },
  step: { paddingInline: 8 },
  weekday: { fontWeight: 400, color: "gray" },
  cell: { padding: 0, ':is([aria-selected="true"])': { backgroundColor: "lightblue" } },
  day: { inlineSize: 32, blockSize: 32, ":focus-visible": { outlineWidth: 2 } },
  selected: { backgroundColor: "blue", color: "white" },
  today: { fontWeight: 700 },
  outside: { color: "gray" },
  unavailable: { textDecorationLine: "line-through" },
});

const look = {
  root: (state) => [styles.root, state.disabled && styles.dimmed],
  previous: (state) => [styles.step, state.disabled && styles.dimmed],
  next: (state) => [styles.step, state.disabled && styles.dimmed],
  weekday: styles.weekday,
  cell: styles.cell,
  day: (state) => [
    styles.day,
    state.selected && styles.selected,
    state.today && styles.today,
    state.outsideMonth && styles.outside,
    state.unavailable && styles.unavailable,
    state.disabled && styles.dimmed,
  ],
} satisfies CalendarStyle.Styles;

const Month = CalendarStyle.styled(Calendar, look);

// Two cases, so a wrapper that inferred Msg from one handler would reject the other's `h`.
const BookingMessage = UiSchema.TaggedEnum({
  PickedDate: { date: Schema.DateTimeUtc },
  RequestedMonth: { month: Schema.DateTimeUtc },
});

export const Booking = Html.component({
  name: "Booking",
  model: Schema.Struct({ date: Schema.NullOr(Schema.DateTimeUtc), month: Schema.DateTimeUtc }),
  message: BookingMessage,
}).make({
  init: () => ({ date: null, month: DateTime.makeUnsafe("2026-11-01T00:00:00Z") }),
  update: {
    PickedDate: ($, { date }) => $.evolve({ date }),
    RequestedMonth: ($, { month }) => $.evolve({ month }),
  },
  view: (h, model) =>
    Month(h, {
      props: {
        value: model.date,
        month: model.month,
        today: DateTime.makeUnsafe("2026-11-26T00:00:00Z"),
      },
      onEmit: {
        Picked: ({ date }) => BookingMessage.PickedDate({ date }),
        RequestedMonth: ({ month }) => BookingMessage.RequestedMonth({ month }),
      },
      view: (calendar) =>
        calendar.root(h.div).children(
          // The plain values of the parts object stay beside the parts.
          calendar.heading(h.h2).children(calendar.title),
          calendar.previous(h.button).children("Previous"),
          calendar.next(h.button).children("Next"),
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
