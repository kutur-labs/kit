// The Calendar page: a month between its arrows over a grid of days as tall as the controls
// around it, with today, a picked day, bounds, closed days and a calendar of each size.

import type { DateTime } from "effect";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import { Calendar, CalendarContent } from "@kutur-kit/ui/calendar";
import { text } from "@kutur-kit/ui/looks";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";

import { day, long, november, today, weekends } from "../dates.ts";
import { pageHeader, section, stack } from "../kit.ts";
import { dates } from "./dates.css.ts";
import { sized } from "./pages.css.ts";

const Which = Schema.Literals(["deadline", "visit", "small"]);

type Which = typeof Which.Type;

const CalendarPageMessage = UiSchema.TaggedEnum({
  Picked: { calendar: Which, date: Schema.DateTimeUtc },
  Turned: { calendar: Which, month: Schema.DateTimeUtc },
});

const Picked = Schema.Struct({
  date: Schema.NullOr(Schema.DateTimeUtc),
  month: Schema.DateTimeUtc,
});

type Picked = typeof Picked.Type;

/** Calendar's page. */
export const CalendarPage = Html.component({
  name: "CalendarPage",
  model: Schema.Struct({ deadline: Picked, visit: Picked, small: Picked }),
  message: CalendarPageMessage,
}).make({
  init: () => ({
    deadline: { date: day("2026-11-13"), month: november },
    visit: { date: null, month: november },
    small: { date: day("2026-11-20"), month: november },
  }),

  update: {
    Picked: ($, { calendar, date }) =>
      $.evolve({ [calendar]: (picked: Picked) => ({ ...picked, date }) }),
    Turned: ($, { calendar, month }) =>
      $.evolve({ [calendar]: (picked: Picked) => ({ ...picked, month }) }),
  },

  view: (h, model) => {
    // A calendar of the page's, with what it holds in the model.
    const calendar = (
      which: Which,
      {
        closed,
        ...props
      }: Readonly<{ min?: DateTime.Utc; max?: DateTime.Utc; closed?: true }> = {},
      options: Parameters<typeof CalendarContent>[2] = {},
    ) =>
      Calendar(h, {
        key: which,
        props: {
          value: model[which].date,
          month: model[which].month,
          today,
          locale: "en-GB",
          unavailable: closed && weekends(model[which].month),
          ...props,
        },
        onEmit: {
          Picked: ({ date }) => CalendarPageMessage.Picked({ calendar: which, date }),
          RequestedMonth: ({ month }) => CalendarPageMessage.Turned({ calendar: which, month }),
        },
        view: (parts) => CalendarContent(h, parts, options),
      });

    const said = (picked: Picked, none: string, some: string) =>
      Style.on(h, "p", text.muted).children(
        picked.date === null ? none : `${some} ${long(picked.date)}.`,
      );

    return stack(h).children(
      pageHeader(h, {
        eyebrow: "@kutur-kit/ui/calendar",
        title: "Calendar",
        lead: "effect/ui/kit's Calendar, drawn: the month between two arrows over a grid of days, each as tall as a control of the size around it.",
      }),

      section(
        h,
        {
          id: "demo",
          heading: "Pick a day",
          caption:
            "A picked day is filled in the accent. Today is set by its weight and a dot under its number, so a fill only ever means a pick or the pointer. The arrow keys move between the days.",
          code: "Calendar(h, { props: { value, month, today }, onEmit, view: (calendar) => CalendarContent(h, calendar) })",
        },
        Style.on(h, "div", dates.calendar).children(
          calendar("deadline"),
          said(model.deadline, "No date picked.", "Due"),
        ),
      ),

      section(
        h,
        {
          id: "limits",
          heading: "Bounds and closed days",
          caption:
            "Days before min and after max are disabled, and the arrows stop at their months. A day nobody can pick, here a weekend, keeps its place for the arrow keys and is struck through.",
          code: "Calendar(h, { props: { …, min, max, unavailable: weekends(month) }, onEmit, view: (calendar) => CalendarContent(h, calendar) })",
        },
        Style.on(h, "div", dates.calendar).children(
          calendar("visit", { min: today, max: day("2026-12-18"), closed: true }),

          said(model.visit, "No visit booked.", "Visit on"),
        ),
      ),

      section(
        h,
        {
          id: "variants",
          heading: "Size and tone",
          caption:
            "A calendar takes the size around it, as every control does: here small, with days a small control tall. The tone fills the picked day; the neutral one draws it in the text color.",
          code: 'Style.on(h, "div", sizes.sm).children(Calendar(h, { …, view: (calendar) => CalendarContent(h, calendar, { tone: "neutral" }) }))',
        },
        Style.on(h, "div", dates.calendars).children(
          Style.on(h, "div", sized, { props: { size: "sm" } }).children(
            calendar("small", {}, { tone: "neutral" }),
          ),
        ),
      ),
    );
  },
});
