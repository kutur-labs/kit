// Calendar: the elements of effect/ui/kit's Calendar, drawn. Each month it shows is a heading over
// a grid of days, seven controls of the size around it wide, and the months stand side by side
// between two arrows. RangeCalendar and DatePicker hand their views the same parts, so their pages
// take these functions too.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiCalendar from "effect/ui/kit/Calendar";
import type * as View from "effect/ui/View";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import * as DateTime from "effect/DateTime";

import { ChevronLeft, ChevronRight } from "../design/icons.ts";
import { button } from "./button.css.ts";
import {
  arrow,
  cell,
  day as dayButton,
  grid,
  heading,
  month,
  root,
  step,
  weekday,
} from "./calendar.css.ts";

export { Calendar } from "effect/ui/kit/Calendar";

/**
 * What `Calendar`'s view gets: the parts every month shares, the `weekdays`' names and the
 * `months` it shows.
 */
export type CalendarParts = Component.Headless.Parts<typeof UiCalendar.Calendar>;

/**
 * One of `CalendarParts`' `months`: the `month`, its `title`, its `weeks` and the parts of its
 * heading and grid.
 */
export type CalendarMonthParts = CalendarParts["months"][number];

/** The `<div>` around the months and the arrows, which lays them out side by side. */
export const CalendarRoot = <Msg>(
  h: Html.H<Msg>,
  calendar: Pick<CalendarParts, "root">,
  options: Recipe.Options<typeof root> = {},
) =>
  Style.on(h, "div", root, {
    props: { tone: options.tone },
    override: options.style,
    part: calendar.root,
  });

/** The `<h2>` with a month's name, over its grid. Chain the month's `title` on it. */
export const CalendarHeading = <Msg>(
  h: Html.H<Msg>,
  month: Pick<CalendarMonthParts, "heading">,
  options: Recipe.Options<typeof heading> = {},
) => Style.on(h, "h2", heading, { override: options.style, part: month.heading });

/** What the arrows take: the name of the button, which a screen reader reads. */
export interface CalendarStepOptions {
  readonly label?: string | undefined;
}

// A quiet square button with one arrow. The `button` recipe on a `<button>` and not a `Button`:
// effect/ui/kit writes the arrow's `disabled`, which a `Button` would write over with its own.
const stepProps = {
  variant: "ghost",
  tone: undefined,
  size: undefined,
  icon: "only",
  active: undefined,
  disabled: undefined,
} as const;

/**
 * The button that shows the month before, at the start of the first month's heading. effect/ui/kit
 * disables it at `min`'s month.
 */
export const CalendarPrevious = <Msg>(
  h: Html.H<Msg>,
  calendar: Pick<CalendarParts, "previous">,
  options: CalendarStepOptions = {},
) =>
  Style.on(h, "button", button, {
    props: stepProps,
    override: step.previous,
    part: calendar.previous,
  })
    .attr("aria-label", options.label ?? "Previous month")
    .children(Style.on(h, "span", arrow).children(ChevronLeft(h)));

/** The button that shows the month after, at the end of the last month's heading. */
export const CalendarNext = <Msg>(
  h: Html.H<Msg>,
  calendar: Pick<CalendarParts, "next">,
  options: CalendarStepOptions = {},
) =>
  Style.on(h, "button", button, { props: stepProps, override: step.next, part: calendar.next })
    .attr("aria-label", options.label ?? "Next month")
    .children(Style.on(h, "span", arrow).children(ChevronRight(h)));

/** The `<table>` of a month's days, under its heading. */
export const CalendarGrid = <Msg>(
  h: Html.H<Msg>,
  month: Pick<CalendarMonthParts, "grid">,
  options: Recipe.Options<typeof grid> = {},
) => Style.on(h, "table", grid, { override: options.style, part: month.grid });

/** The `<th>` with a day's name, over its column. `index` counts from the week's first day. */
export const CalendarWeekday = <Msg>(
  h: Html.H<Msg>,
  calendar: Pick<CalendarParts, "weekday">,
  index: number,
  options: Recipe.Options<typeof weekday> = {},
) =>
  Style.on(h, "th", weekday, {
    override: options.style,
    part: (element) => calendar.weekday({ element, index }),
  });

/** The `<td>` that holds a day, in its month's grid. */
export const CalendarCell = <Msg>(
  h: Html.H<Msg>,
  month: Pick<CalendarMonthParts, "cell">,
  date: DateTime.DateTime,
  options: Recipe.Options<typeof cell> = {},
) =>
  Style.on(h, "td", cell, {
    override: options.style,
    part: (element) => month.cell({ element, date }),
  });

/** A day, as `CalendarDay` and `RangeCalendarDay` take it. */
export interface Day {
  readonly date: DateTime.DateTime;
  /** A day nobody can pick, which keeps its place for the arrow keys. Struck through. */
  readonly unavailable?: boolean | undefined;
}

/**
 * A day's `<button>`, in its month's grid: filled in the tone while picked, set by its weight
 * while it is today, muted in another month, struck through while unavailable and dimmed while
 * disabled, as a copy of a day another grid shows is. effect/ui/kit writes each of these on the
 * day, which is where its look reads them.
 */
export const CalendarDay = <Msg>(
  h: Html.H<Msg>,
  month: Pick<CalendarMonthParts, "day">,
  day: Day,
  options: Recipe.Options<typeof dayButton> = {},
) =>
  Style.on(h, "button", dayButton, {
    override: options.style,
    part: (element) => month.day({ element, date: day.date, unavailable: day.unavailable }),
  });

/** The number a day's button shows. */
export const dayOfMonth = (date: DateTime.DateTime) => String(DateTime.getPartUtc(date, "day"));

/** What `CalendarContent` takes: the tone of a picked day and an override of the root. */
export type CalendarContentOptions = Recipe.Options<typeof root> & {
  /** The days nobody can pick, which keep their place for the arrow keys. */
  readonly unavailable?: ((date: DateTime.Utc) => boolean) | undefined;
  /** The arrows' names. `"Previous month"` and `"Next month"` when left out. */
  readonly previousLabel?: string | undefined;
  readonly nextLabel?: string | undefined;
};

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
  calendar: Pick<CalendarParts, "root" | "previous" | "next" | "weekday" | "weekdays"> & {
    readonly months: ReadonlyArray<Month>;
  },
  options: Omit<CalendarContentOptions, "unavailable">,
  day: (month: Month, date: DateTime.Utc) => View.Content<Msg>,
) =>
  CalendarRoot(h, calendar, { tone: options.tone, style: options.style }).children(
    calendar.months.map((each, index) =>
      Style.on(h, "div", month).children(
        CalendarHeading(h, each).children(each.title),
        index === 0 && CalendarPrevious(h, calendar, { label: options.previousLabel }),
        index === calendar.months.length - 1 &&
          CalendarNext(h, calendar, { label: options.nextLabel }),
        CalendarGrid(h, each).children(
          h.thead(
            h.tr(
              calendar.weekdays.map((name, column) =>
                CalendarWeekday(h, calendar, column).children(name.short),
              ),
            ),
          ),
          h.tbody(
            each.weeks.map((week) =>
              h.tr(week.map((date) => CalendarCell(h, each, date).children(day(each, date)))),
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
  calendarMonths(h, calendar, options, (each, date) =>
    CalendarDay(h, each, { date, unavailable: options.unavailable?.(date) }).children(
      dayOfMonth(date),
    ),
  );
