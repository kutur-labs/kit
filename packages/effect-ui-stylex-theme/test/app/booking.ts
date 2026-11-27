// A page with the theme's Calendar, which the browser tests mount and audit.
import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Calendar } from "@kutur-kit/effect-ui-stylex-theme/calendar";
import { color, space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { DateTime, Schema } from "effect";

const styles = stylex.create({
  // Under a finger the calendar is seven 44px days wide, 308px, which a 320px screen holds beside
  // this padding and no more.
  page: { padding: space.xs, color: color.text, fontFamily: "system-ui, sans-serif" },
});

const BookingMessage = UiSchema.TaggedEnum({
  PickedDate: { date: Schema.DateTimeUtc },
  RequestedMonth: { month: Schema.DateTimeUtc },
});

export const Booking = Html.component({
  name: "Booking",
  props: Schema.Struct({ disabled: Schema.Boolean }),
  model: Schema.Struct({ date: Schema.NullOr(Schema.DateTimeUtc), month: Schema.DateTimeUtc }),
  message: BookingMessage,
}).make({
  init: () => ({ date: null, month: DateTime.makeUnsafe("2026-11-01T00:00:00Z") }),
  update: {
    PickedDate: ($, { date }) => $.evolve({ date }),
    RequestedMonth: ($, { month }) => $.evolve({ month }),
  },
  view: (h, model) =>
    Calendar(h, {
      props: {
        value: model.date,
        month: model.month,
        today: DateTime.makeUnsafe("2026-11-26T00:00:00Z"),
        // No month before November has a day to pick, and none is on or after the 29th.
        min: DateTime.makeUnsafe("2026-11-03T00:00:00Z"),
        max: DateTime.makeUnsafe("2026-12-28T00:00:00Z"),
        locale: "en-GB",
        disabled: h.props.disabled,
      },
      onEmit: {
        Picked: ({ date }) => BookingMessage.PickedDate({ date }),
        RequestedMonth: ({ month }) => BookingMessage.RequestedMonth({ month }),
      },
      view: (calendar) =>
        h.main.class(sx(styles.page)).children(
          calendar.root(h.div).children(
            calendar.heading(h.h2).children(calendar.title),
            calendar
              .previous(h.button.attr("aria-label", "Previous month"))
              .children(Calendar.previousIcon(h)),
            calendar.next(h.button.attr("aria-label", "Next month")).children(Calendar.nextIcon(h)),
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
                        calendar
                          // Sundays are closed.
                          .day({
                            element: h.button,
                            date,
                            unavailable: DateTime.getPartUtc(date, "weekDay") === 0,
                          })
                          .children(String(DateTime.getPartUtc(date, "day"))),
                      ),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
    }),
});
