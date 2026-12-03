// RangeCalendar: a stay picked with two presses, drawn as a band from its first day to its last.

import type { DateTime } from "effect";
import type { Html } from "effect/ui/html";

import { RangeCalendar, RangeCalendarContent } from "@kutur-kit/effect-ui-stylex/range-calendar";

type Stay = Readonly<{ start: DateTime.Utc; end: DateTime.Utc }>;

export const Dates = <Msg>(
  h: Html.H<Msg>,
  model: Readonly<{ stay: Stay | null; month: DateTime.Utc; today: DateTime.Utc }>,
  on: Readonly<{ picked: (stay: Stay) => Msg; turned: (month: DateTime.Utc) => Msg }>,
) =>
  RangeCalendar(h, {
    props: { value: model.stay, month: model.month, today: model.today, locale: "en-GB" },
    onEmit: {
      Picked: (event) => on.picked({ start: event.start, end: event.end }),
      RequestedMonth: (event) => on.turned(event.month),
    },
    view: (range) => RangeCalendarContent(h, range),
  });
