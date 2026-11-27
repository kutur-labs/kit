// A page with the theme's RangeCalendar, which the browser tests mount and audit.
import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { RangeCalendar } from "@kutur-kit/effect-ui-stylex-theme/range-calendar";
import { color, space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { DateTime, Schema } from "effect";

const styles = stylex.create({
  // Under a finger the calendar is seven 44px days wide, 308px, which a 320px screen holds beside
  // this padding and no more.
  page: { padding: space.xs, color: color.text, fontFamily: "system-ui, sans-serif" },
});

const Range = Schema.Struct({ start: Schema.DateTimeUtc, end: Schema.DateTimeUtc });

const StayMessage = UiSchema.TaggedEnum({
  PickedStay: Range.fields,
  RequestedMonth: { month: Schema.DateTimeUtc },
});

export const Stay = Html.component({
  name: "Stay",
  model: Schema.Struct({ stay: Schema.NullOr(Range), month: Schema.DateTimeUtc }),
  message: StayMessage,
}).make({
  init: () => ({
    stay: {
      start: DateTime.makeUnsafe("2026-11-10T00:00:00Z"),
      end: DateTime.makeUnsafe("2026-11-18T00:00:00Z"),
    },
    month: DateTime.makeUnsafe("2026-11-01T00:00:00Z"),
  }),
  update: {
    PickedStay: ($, { start, end }) => $.evolve({ stay: { start, end } }),
    RequestedMonth: ($, { month }) => $.evolve({ month }),
  },
  view: (h, model) =>
    RangeCalendar(h, {
      props: {
        value: model.stay,
        month: model.month,
        today: DateTime.makeUnsafe("2026-11-26T00:00:00Z"),
        locale: "en-GB",
      },
      onEmit: {
        Picked: ({ start, end }) => StayMessage.PickedStay({ start, end }),
        RequestedMonth: ({ month }) => StayMessage.RequestedMonth({ month }),
      },
      view: (calendar) =>
        h.main
          .class(sx(styles.page))
          .children(
            calendar
              .root(h.div)
              .children(
                calendar.heading(h.h2).children(calendar.title),
                calendar
                  .previous(h.button.attr("aria-label", "Previous month"))
                  .children(RangeCalendar.previousIcon(h)),
                calendar
                  .next(h.button.attr("aria-label", "Next month"))
                  .children(RangeCalendar.nextIcon(h)),
                calendar
                  .grid(h.table)
                  .children(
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
                            calendar
                              .cell({ element: h.td, date })
                              .children(
                                calendar
                                  .day({ element: h.button, date })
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
