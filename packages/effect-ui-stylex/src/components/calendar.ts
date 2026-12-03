// Calendar: the elements of effect/ui/kit's Calendar, drawn. Each month it shows is a heading over
// a grid of days, seven controls of the size around it wide, and the months stand side by side
// between two arrows. RangeCalendar and DatePicker hand their views the same parts, so their pages
// take these functions too.

import type { Tone } from "../design/looks.ts";
import type { Not, Styled } from "../mechanism/style.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as Calendar from "effect/ui/kit/Calendar";
import type * as View from "effect/ui/View";

import * as stylex from "@stylexjs/stylex";
import * as DateTime from "effect/DateTime";

import { ChevronLeft, ChevronRight } from "../design/icons.ts";
import { calendar as look, focus, tones } from "../design/looks.ts";
import { buttonStyles } from "./button.ts";

export { Calendar } from "effect/ui/kit/Calendar";

/**
 * What `Calendar`'s view gets: the parts every month shares, the `weekdays`' names and the
 * `months` it shows.
 */
export type CalendarParts = Component.Headless.Parts<typeof Calendar.Calendar>;

/**
 * One of `CalendarParts`' `months`: the `month`, its `title`, its `weeks` and the parts of its
 * heading and grid.
 */
export type CalendarMonthParts = CalendarParts["months"][number];

/** The `<div>` around the months and the arrows, which lays them out side by side. */
export const CalendarRoot = <Msg>(
  h: Html.H<Msg>,
  calendar: Pick<CalendarParts, "root">,
  options: Styled &
    Readonly<{
      /** The fill of a picked day. `accent` when left out. */
      tone?: Tone | undefined;
    }> = {},
) =>
  calendar.root(
    h.div.attrs(stylex.attrs(look.root, tones[options.tone ?? "accent"], options.style)),
  );

/** The `<h2>` with a month's name, over its grid. Chain the month's `title` on it. */
export const CalendarHeading = <Msg>(
  h: Html.H<Msg>,
  month: Pick<CalendarMonthParts, "heading">,
  options: Styled = {},
) => month.heading(h.h2.attrs(stylex.attrs(look.heading, options.style)));

/** What the arrows take: the name of the button, which a screen reader reads. */
export type CalendarStepOptions = Readonly<{ label?: string | undefined }>;

// A quiet square button with one arrow, which turns over on a right-to-left page. A `<button>`
// with a button's look and not a `Button`: effect/ui/kit writes the arrow's `disabled`, which a
// `Button` would write over with its own.
const step = <Msg>(h: Html.H<Msg>, place: "previous" | "next") =>
  h.button
    .attrs(stylex.attrs(buttonStyles({ variant: "ghost", icon: "only" }), look.step, look[place]))
    .children(
      h.span
        .attrs(stylex.attrs(look.arrow))
        .children(place === "previous" ? ChevronLeft(h) : ChevronRight(h)),
    );

/**
 * The button that shows the month before, at the start of the first month's heading. effect/ui/kit
 * disables it at `min`'s month.
 */
export const CalendarPrevious = <Msg>(
  h: Html.H<Msg>,
  calendar: Pick<CalendarParts, "previous">,
  options: CalendarStepOptions = {},
) => calendar.previous(step(h, "previous")).attr("aria-label", options.label ?? "Previous month");

/** The button that shows the month after, at the end of the last month's heading. */
export const CalendarNext = <Msg>(
  h: Html.H<Msg>,
  calendar: Pick<CalendarParts, "next">,
  options: CalendarStepOptions = {},
) => calendar.next(step(h, "next")).attr("aria-label", options.label ?? "Next month");

/** The `<table>` of a month's days, under its heading. */
export const CalendarGrid = <Msg>(
  h: Html.H<Msg>,
  month: Pick<CalendarMonthParts, "grid">,
  options: Styled = {},
) => month.grid(h.table.attrs(stylex.attrs(look.grid, options.style)));

/** The `<th>` with a day's name, over its column. `index` counts from the week's first day. */
export const CalendarWeekday = <Msg>(
  h: Html.H<Msg>,
  calendar: Pick<CalendarParts, "weekday">,
  index: number,
  options: Styled = {},
) => calendar.weekday({ element: h.th.attrs(stylex.attrs(look.weekday, options.style)), index });

/** The `<td>` that holds a day, in its month's grid. */
export const CalendarCell = <Msg>(
  h: Html.H<Msg>,
  month: Pick<CalendarMonthParts, "cell">,
  date: DateTime.DateTime,
  options: Styled = {},
) => month.cell({ element: h.td.attrs(stylex.attrs(look.cell, options.style)), date });

/** A day, as `CalendarDay` and `RangeCalendarDay` take it. */
export type Day = Readonly<{
  date: DateTime.DateTime;
  /** A day nobody can pick, which keeps its place for the arrow keys. Struck through. */
  unavailable?: boolean | undefined;
}>;

/**
 * A day's `<button>`, in its month's grid: filled in the tone while picked, set by its weight and
 * a dot while it is today, muted in another month, struck through while unavailable and dimmed
 * while disabled, as a copy of a day another grid shows is. effect/ui/kit writes each of these
 * on the day, which is where its look reads them.
 */
export const CalendarDay = <Msg>(
  h: Html.H<Msg>,
  month: Pick<CalendarMonthParts, "day">,
  day: Day,
  options: Styled<Not<"boxShadow">> = {},
) =>
  month.day({
    element: h.button.attrs(stylex.attrs(focus.ring, look.day, options.style)),
    date: day.date,
    unavailable: day.unavailable,
  });

/** The number a day's button shows. */
export const dayOfMonth = (date: DateTime.DateTime) => String(DateTime.getPartUtc(date, "day"));

/** What `CalendarContent` takes. */
export type CalendarContentOptions = Styled &
  Readonly<{
    /** The fill of a picked day. `accent` when left out. */
    tone?: Tone | undefined;
    /** The days nobody can pick, which keep their place for the arrow keys. */
    unavailable?: ((date: DateTime.Utc) => boolean) | undefined;
    /** The arrows' names. `"Previous month"` and `"Next month"` when left out. */
    previousLabel?: string | undefined;
    nextLabel?: string | undefined;
  }>;

/** The parts `CalendarContent` draws, which RangeCalendar's and DatePicker's views get too. */
export type MonthParts = Pick<
  CalendarParts,
  "root" | "previous" | "next" | "weekday" | "weekdays" | "months"
>;

/**
 * The months around the days `day` draws, for RangeCalendar's and DatePicker's to share: each
 * month's heading over its grid, the days' names over their columns, the previous month's arrow
 * by the first heading and the next month's by the last.
 */
export const calendarMonths = <
  Msg,
  Month extends Pick<CalendarMonthParts, "heading" | "grid" | "cell" | "weeks" | "title">,
>(
  h: Html.H<Msg>,
  calendar: Pick<CalendarParts, "root" | "previous" | "next" | "weekday" | "weekdays"> &
    Readonly<{ months: ReadonlyArray<Month> }>,
  options: Omit<CalendarContentOptions, "unavailable">,
  day: (month: Month, date: DateTime.Utc) => View.Content<Msg>,
) =>
  CalendarRoot(h, calendar, { tone: options.tone, style: options.style }).children(
    calendar.months.map((month, index) =>
      h.div
        .attrs(stylex.attrs(look.month))
        .children(
          CalendarHeading(h, month).children(month.title),
          index === 0 && CalendarPrevious(h, calendar, { label: options.previousLabel }),
          index === calendar.months.length - 1 &&
            CalendarNext(h, calendar, { label: options.nextLabel }),
          CalendarGrid(h, month).children(
            h.thead(
              h.tr(
                calendar.weekdays.map((weekday, column) =>
                  CalendarWeekday(h, calendar, column).children(weekday.short),
                ),
              ),
            ),
            h.tbody(
              month.weeks.map((week) =>
                h.tr(week.map((date) => CalendarCell(h, month, date).children(day(month, date)))),
              ),
            ),
          ),
        ),
    ),
  );

/**
 * The whole calendar: each month between the arrows, over the days' names and the days. Draw the
 * elements above yourself for another anatomy, such as a day that shows more than its number.
 */
export const CalendarContent = <Msg>(
  h: Html.H<Msg>,
  calendar: MonthParts,
  options: CalendarContentOptions = {},
) =>
  calendarMonths(h, calendar, options, (month, date) =>
    CalendarDay(h, month, { date, unavailable: options.unavailable?.(date) }).children(
      dayOfMonth(date),
    ),
  );
