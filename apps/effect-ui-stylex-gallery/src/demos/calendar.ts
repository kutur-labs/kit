import type { Demo } from "../demo.ts";
import type { Component } from "@effect/ui";
import type { Calendar as UiCalendar } from "@effect/ui-kit/Calendar";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Calendar } from "@kutur-kit/effect-ui-stylex-theme/calendar";
import { color, fontSize, space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { DateTime, Schema } from "effect";

import { canvas, example, sections } from "../demo.ts";

const styles = stylex.create({
  demo: { display: "grid", justifyItems: "center", gap: space.md },
  status: { margin: 0, color: color.muted, fontSize: fontSize.md },
});

/**
 * A fixed today, so the server and the browser draw the same month whenever each runs.
 * src/demos/date-picker.ts takes it too.
 */
export const today = DateTime.makeUnsafe("2026-11-08T00:00:00Z");

const months = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

/**
 * A date as `13 November 2026`. Spelled out here rather than by `Intl`, whose words may differ
 * between the server's ICU data and the browser's.
 */
export const long = (date: DateTime.Utc) => {
  const { day, month, year } = DateTime.toPartsUtc(date);

  return `${day} ${months[month - 1] ?? ""} ${year}`;
};

/** The parts of a calendar that a `DatePicker` has too, for the month it draws in its popup. */
export type MonthParts = Pick<
  Component.Headless.Parts<typeof UiCalendar>,
  | "root"
  | "heading"
  | "previous"
  | "next"
  | "grid"
  | "weekday"
  | "cell"
  | "day"
  | "weeks"
  | "weekdays"
  | "title"
>;

/**
 * One month as the theme lays it out: the heading between the two arrows, over the grid. A
 * `DatePicker` has the same parts, so src/demos/date-picker.ts draws its popup with this too.
 * `isUnavailable` marks the days nobody can pick, which stay where the arrow keys reach them.
 */
export const month = <Msg>(
  h: Html.H<Msg>,
  calendar: MonthParts,
  isUnavailable: (date: DateTime.Utc) => boolean = () => false,
) =>
  calendar
    .root(h.div)
    .children(
      calendar.heading(h.h2).children(calendar.title),
      calendar
        .previous(h.button.attr("aria-label", "Previous month"))
        .children(Calendar.previousIcon(h)),
      calendar.next(h.button.attr("aria-label", "Next month")).children(Calendar.nextIcon(h)),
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
                        .day({ element: h.button, date, unavailable: isUnavailable(date) })
                        .children(String(DateTime.getPartUtc(date, "day"))),
                    ),
                ),
              ),
            ),
          ),
        ),
    );

const Which = Schema.Literals(["deadline", "visit"]);

const CalendarDemoMessage = UiSchema.TaggedEnum({
  PickedDate: { calendar: Which, date: Schema.DateTimeUtc },
  RequestedMonth: { calendar: Which, month: Schema.DateTimeUtc },
});

const Picked = Schema.Struct({
  date: Schema.NullOr(Schema.DateTimeUtc),
  month: Schema.DateTimeUtc,
});

const november = DateTime.makeUnsafe("2026-11-01T00:00:00Z");

const isSunday = (date: DateTime.Utc) => DateTime.getPartUtc(date, "weekDay") === 0;

const CalendarDemo = Html.component({
  name: "CalendarDemo",
  model: Schema.Struct({ deadline: Picked, visit: Picked }),
  message: CalendarDemoMessage,
}).make({
  init: () => ({
    deadline: { date: DateTime.makeUnsafe("2026-11-13T00:00:00Z"), month: november },
    visit: { date: null, month: november },
  }),
  update: {
    PickedDate: ($, { calendar, date }) =>
      $.evolve({ [calendar]: (picked: typeof Picked.Type) => ({ ...picked, date }) }),
    RequestedMonth: ($, { calendar, month }) =>
      $.evolve({ [calendar]: (picked: typeof Picked.Type) => ({ ...picked, month }) }),
  },
  view: (h, model) =>
    sections(h).children(
      canvas(h, "demo").children(
        h.div.class(sx(styles.demo)).children(
          Calendar(h, {
            key: "deadline",
            props: {
              value: model.deadline.date,
              month: model.deadline.month,
              today,
              locale: "en-GB",
            },
            onEmit: {
              Picked: ({ date }) => CalendarDemoMessage.PickedDate({ calendar: "deadline", date }),
              RequestedMonth: ({ month }) =>
                CalendarDemoMessage.RequestedMonth({ calendar: "deadline", month }),
            },
            view: (calendar) => month(h, calendar),
          }),
          h.p
            .class(sx(styles.status))
            .children(
              model.deadline.date === null
                ? "No date selected."
                : `Selected ${long(model.deadline.date)}.`,
            ),
        ),
      ),
      example(
        h,
        {
          heading: "Limits and closed days",
          caption:
            "Days before min and after max are disabled, and the arrows stop at their months. An unavailable day keeps its place for the arrow keys and cannot be picked.",
          code: "Calendar(h, { props: { min, max, … }, view: (calendar) => calendar.day({ element: h.button, date, unavailable }) })",
        },
        canvas(h, "limits").children(
          h.div.class(sx(styles.demo)).children(
            Calendar(h, {
              key: "visit",
              props: {
                value: model.visit.date,
                month: model.visit.month,
                today,
                min: today,
                max: DateTime.makeUnsafe("2026-12-18T00:00:00Z"),
                locale: "en-GB",
              },
              onEmit: {
                Picked: ({ date }) => CalendarDemoMessage.PickedDate({ calendar: "visit", date }),
                RequestedMonth: ({ month }) =>
                  CalendarDemoMessage.RequestedMonth({ calendar: "visit", month }),
              },
              // The reading room is closed on Sundays.
              view: (calendar) => month(h, calendar, isSunday),
            }),
            h.p
              .class(sx(styles.status))
              .children(
                model.visit.date === null
                  ? "No visit booked."
                  : `Visit on ${long(model.visit.date)}.`,
              ),
          ),
        ),
      ),
      example(
        h,
        {
          heading: "Disabled",
          caption: "A disabled calendar is dimmed, and no day or arrow takes a press.",
          code: "Calendar(h, { props: { disabled: true, … }, onEmit, view })",
        },
        canvas(h, "disabled").children(
          Calendar(h, {
            key: "closed",
            props: {
              value: DateTime.makeUnsafe("2026-11-20T00:00:00Z"),
              month: november,
              today,
              locale: "en-GB",
              disabled: true,
            },
            onEmit: { Picked: () => undefined, RequestedMonth: () => undefined },
            view: (calendar) => month(h, calendar),
          }),
        ),
      ),
    ),
});

export const demo: Demo = {
  group: "Forms",
  summary: "A month grid for picking a date with the pointer or the keyboard.",
  page: (h) => CalendarDemo(h, {}),
};
