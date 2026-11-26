// What RangeCalendarStyle relies on that no type shows: the data attributes the view of
// @effect/ui-kit's RangeCalendar writes on each part, which the State types are read from, the
// `aria-selected` the cell's documentation names, and that it writes no inline declaration a
// part's styles would lose to. test/types/parts.ts checks the parts.
import { Calendar, RangeCalendar } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { DateTime } from "effect";
import { expect, it } from "vitest";

import { observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = ["root", "heading", "previous", "next", "grid", "weekday", "cell", "day"] as const;

const on = (day: string) => DateTime.makeUnsafe(`${day}T00:00:00Z`);

const month = on("2026-11-01");

const booked = on("2026-11-20");

const stay = { start: on("2026-11-12"), end: on("2026-11-14") };

type Props = Parameters<typeof RangeCalendar.init>[0];

const scene = (props: Omit<Props, "month" | "today">) =>
  Scene.start(
    RangeCalendar,
    { ...props, month, today: on("2026-11-26"), locale: "en-US" },
    {
      elements: Html,
      view: (calendar, h) =>
        calendar.root(h.div.attr("data-testid", "root")).children(
          calendar.heading(h.h2.attr("data-testid", "heading")),
          calendar.previous(h.button.attr("data-testid", "previous")),
          calendar.next(h.button.attr("data-testid", "next")),
          calendar.grid(h.table.attr("data-testid", "grid")).children(
            h.thead(
              h.tr(
                calendar.weekdays.map((_, index) =>
                  calendar.weekday({ element: h.th.attr("data-testid", "weekday"), index }),
                ),
              ),
            ),
            h.tbody(
              calendar.weeks.map((week) =>
                h.tr(
                  week.map((date) =>
                    calendar.cell({ element: h.td.attr("data-testid", "cell"), date }).children(
                      calendar.day({
                        element: h.button.attr("data-testid", "day"),
                        date,
                        unavailable: DateTime.Equivalence(date, booked),
                      }),
                    ),
                  ),
                ),
              ),
            ),
          ),
        ),
    },
  );

// Every state the view draws a part in: a month with a committed range, today, an unavailable day
// and the days of the months around it; another range being picked over it; focus on a day of the
// Calendar inside; a month cut short at both ends by min and max; a disabled range calendar and a
// read-only one.
const scenes = () => [
  scene({ value: stay }),
  scene({ value: stay }).given({ draft: { anchor: on("2026-11-18"), target: on("2026-11-17") } }),
  scene({ value: null }).givenChild(Calendar, {
    focusedDay: on("2026-11-10"),
    focused: true,
    shownMonth: month,
    pendingFocus: null,
    rtl: false,
  }),
  scene({ value: null, min: on("2026-11-10"), max: on("2026-11-20") }),
  scene({ value: null, disabled: true }),
  scene({ value: null, readOnly: true }),
];

const seen = () => {
  // The cell has no data attribute; its documentation names `aria-selected`.
  const found = Object.fromEntries(
    parts.map((part) => [part, observed(part === "cell" ? ["aria-selected"] : [])]),
  );

  for (const drawn of scenes()) {
    for (const part of parts) {
      for (const element of drawn.all(Locator.testId(part))) found[part]?.add(element);
    }
  }

  return found;
};

it("@effect/ui-kit writes the data attributes RangeCalendarStyle's states are read from", () => {
  const whole = { "data-disabled": [""], "data-readonly": [""] };
  const step = { "data-disabled": [""] };

  const found = seen();

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The data attributes RangeCalendar's view writes changed. Read each State in src/range-calendar-style.ts and src/internal/calendar.ts from the new ones, and document a new one as a State field.",
  ).toEqual({
    root: whole,
    heading: whole,
    previous: step,
    next: step,
    grid: whole,
    weekday: {},
    cell: { "aria-selected": ["false", "true"] },
    day: {
      "data-selected": [""],
      "data-today": [""],
      "data-outside-month": [""],
      "data-unavailable": [""],
      "data-disabled": [""],
      "data-focused": [""],
      "data-range-start": [""],
      "data-range-end": [""],
      "data-in-range": [""],
    },
  });
});

it("@effect/ui-kit's view writes no inline style on RangeCalendar's parts, which own nothing", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"RangeCalendar">()({
      root: [],
      heading: [],
      previous: [],
      next: [],
      grid: [],
      weekday: [],
      cell: [],
      day: [],
    }),
  );
});
