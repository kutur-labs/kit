// Calendar: a month between two arrows over a grid of days. The app holds the picked day and the
// month that shows, and passes today, so the server and the browser draw the same grid.

import type { Html } from "@effect/ui/html";
import type { DateTime } from "effect";

import { Calendar, CalendarContent } from "@kutur-kit/effect-ui/calendar";

export const Visit = <Msg>(
  h: Html.H<Msg>,
  model: Readonly<{ date: DateTime.Utc | null; month: DateTime.Utc; today: DateTime.Utc }>,
  on: Readonly<{ picked: (date: DateTime.Utc) => Msg; turned: (month: DateTime.Utc) => Msg }>,
) =>
  Calendar(h, {
    props: { value: model.date, month: model.month, today: model.today, locale: "en-GB" },
    onEmit: {
      Picked: (event) => on.picked(event.date),
      RequestedMonth: (event) => on.turned(event.month),
    },
    view: (calendar) => CalendarContent(h, calendar),
  });
