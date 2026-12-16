// RangeCalendar: effect/ui/kit's RangeCalendar, drawn as Calendar is, with a band through the
// days of the range. Its view gets Calendar's parts: draw the arrows and each month's heading,
// grid and cells with Calendar's functions, and the days with `RangeCalendarDay`.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiRangeCalendar from "effect/ui/kit/RangeCalendar";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { calendarMonths, dayOfMonth, type CalendarContentOptions, type Day } from "./calendar.ts";
import { day as dayButton } from "./range-calendar.css.ts";

export { RangeCalendar } from "effect/ui/kit/RangeCalendar";

/** What `RangeCalendar`'s view gets: Calendar's parts and values, and the range's `anchor`. */
export type RangeCalendarParts = Component.Headless.Parts<typeof UiRangeCalendar.RangeCalendar>;

/** One of `RangeCalendarParts`' `months`, as `CalendarMonthParts` is one of Calendar's. */
export type RangeCalendarMonthParts = RangeCalendarParts["months"][number];

/**
 * A day's `<button>`, as `CalendarDay` draws it, in a band from the range's first day to its
 * last, which are filled in the tone. The band follows the pointer and the keyboard while a
 * range is picked, and the days of the range picked before keep a faint fill. Its corners are
 * the band's, so `style` sets no `borderRadius`.
 */
export const RangeCalendarDay = <Msg>(
  h: Html.H<Msg>,
  month: Pick<RangeCalendarMonthParts, "day">,
  day: Day,
  options: Recipe.Options<typeof dayButton> = {},
) =>
  Style.on(h, "button", dayButton, {
    override: options.style,
    part: (element) => month.day({ element, date: day.date, unavailable: day.unavailable }),
  });

/** The whole range calendar, as `CalendarContent` draws a calendar. */
export const RangeCalendarContent = <Msg>(
  h: Html.H<Msg>,
  range: Pick<RangeCalendarParts, "root" | "previous" | "next" | "weekday" | "weekdays" | "months">,
  options: CalendarContentOptions = {},
) =>
  calendarMonths(h, range, options, (month, date) =>
    RangeCalendarDay(h, month, { date, unavailable: options.unavailable?.(date) }).children(
      dayOfMonth(date),
    ),
  );
