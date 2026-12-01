// Calendar: the elements of @effect/ui-kit's Calendar, drawn. The month sits between two arrows
// over a grid of days, seven controls of the size around it wide. RangeCalendar and DatePicker
// hand their views the same parts, so their pages take these functions too.

import type { Tone } from "./looks.ts";
import type { View } from "@effect/ui";
import type { Calendar } from "@effect/ui-kit/Calendar";
import type * as Component from "@effect/ui/Component";
import type { Html } from "@effect/ui/html";
import type { Not, Styled } from "@kutur-kit/effect-ui-stylex/style";

import * as stylex from "@stylexjs/stylex";
import * as DateTime from "effect/DateTime";

import { buttonStyles } from "./button.ts";
import { ChevronLeft, ChevronRight } from "./icons.ts";
import { calendar as look, focus, tones } from "./looks.ts";

export { Calendar } from "@effect/ui-kit/Calendar";

/**
 * What `Calendar`'s view gets: its parts, the `weeks` of the month it shows, the `weekdays`'
 * names, the `month` and its `title`.
 */
export type CalendarParts = Component.Headless.Parts<typeof Calendar>;

/** The `<div>` around the heading, the arrows and the grid, which lays them out. */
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

/** The `<h2>` with the month's name, between the arrows. Chain `calendar.title` on it. */
export const CalendarHeading = <Msg>(
  h: Html.H<Msg>,
  calendar: Pick<CalendarParts, "heading">,
  options: Styled = {},
) => calendar.heading(h.h2.attrs(stylex.attrs(look.heading, options.style)));

/** What the arrows take: the name of the button, which a screen reader reads. */
export type CalendarStepOptions = Readonly<{ label?: string | undefined }>;

// A quiet square button with one arrow, which turns over on a right-to-left page. A `<button>`
// with a button's look and not a `Button`: @effect/ui-kit writes the arrow's `disabled`, which a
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
 * The button that shows the month before, at the start of the heading's line. @effect/ui-kit
 * disables it at `min`'s month.
 */
export const CalendarPrevious = <Msg>(
  h: Html.H<Msg>,
  calendar: Pick<CalendarParts, "previous">,
  options: CalendarStepOptions = {},
) => calendar.previous(step(h, "previous")).attr("aria-label", options.label ?? "Previous month");

/** The button that shows the month after, at the end of the heading's line. */
export const CalendarNext = <Msg>(
  h: Html.H<Msg>,
  calendar: Pick<CalendarParts, "next">,
  options: CalendarStepOptions = {},
) => calendar.next(step(h, "next")).attr("aria-label", options.label ?? "Next month");

/** The `<table>` of the days, under the heading's line. */
export const CalendarGrid = <Msg>(
  h: Html.H<Msg>,
  calendar: Pick<CalendarParts, "grid">,
  options: Styled = {},
) => calendar.grid(h.table.attrs(stylex.attrs(look.grid, options.style)));

/** The `<th>` with a day's name, over its column. `index` counts from the week's first day. */
export const CalendarWeekday = <Msg>(
  h: Html.H<Msg>,
  calendar: Pick<CalendarParts, "weekday">,
  index: number,
  options: Styled = {},
) => calendar.weekday({ element: h.th.attrs(stylex.attrs(look.weekday, options.style)), index });

/** The `<td>` that holds a day. */
export const CalendarCell = <Msg>(
  h: Html.H<Msg>,
  calendar: Pick<CalendarParts, "cell">,
  date: DateTime.DateTime,
  options: Styled = {},
) => calendar.cell({ element: h.td.attrs(stylex.attrs(look.cell, options.style)), date });

/** A day, as `CalendarDay` and `RangeCalendarDay` take it. */
export type Day = Readonly<{
  date: DateTime.DateTime;
  /** A day nobody can pick, which keeps its place for the arrow keys. Struck through. */
  unavailable?: boolean | undefined;
}>;

/**
 * A day's `<button>`: filled in the tone while picked, set by its weight and a dot while it is
 * today, muted in another month, struck through while unavailable and dimmed while disabled.
 * @effect/ui-kit writes each of these on the day, which is where its look reads them.
 */
export const CalendarDay = <Msg>(
  h: Html.H<Msg>,
  calendar: Pick<CalendarParts, "day">,
  day: Day,
  options: Styled<Not<"boxShadow">> = {},
) =>
  calendar.day({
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
 * One month around the days `day` draws, for RangeCalendar's and DatePicker's to share: the
 * heading between the arrows over the grid, the days' names over their columns.
 */
export const calendarMonth = <Msg>(
  h: Html.H<Msg>,
  calendar: Omit<MonthParts, "day">,
  options: Omit<CalendarContentOptions, "unavailable">,
  day: (date: DateTime.Utc) => View.Content<Msg>,
) =>
  CalendarRoot(h, calendar, { tone: options.tone, style: options.style }).children(
    CalendarHeading(h, calendar).children(calendar.title),
    CalendarPrevious(h, calendar, { label: options.previousLabel }),
    CalendarNext(h, calendar, { label: options.nextLabel }),
    CalendarGrid(h, calendar).children(
      h.thead(
        h.tr(
          calendar.weekdays.map((weekday, index) =>
            CalendarWeekday(h, calendar, index).children(weekday.short),
          ),
        ),
      ),
      h.tbody(
        calendar.weeks.map((week) =>
          h.tr(week.map((date) => CalendarCell(h, calendar, date).children(day(date)))),
        ),
      ),
    ),
  );

/**
 * The whole calendar: the month between its arrows, over the days' names and the days. Draw the
 * elements above yourself for another anatomy, such as a day that shows more than its number.
 */
export const CalendarContent = <Msg>(
  h: Html.H<Msg>,
  calendar: MonthParts,
  options: CalendarContentOptions = {},
) =>
  calendarMonth(h, calendar, options, (date) =>
    CalendarDay(h, calendar, { date, unavailable: options.unavailable?.(date) }).children(
      dayOfMonth(date),
    ),
  );
