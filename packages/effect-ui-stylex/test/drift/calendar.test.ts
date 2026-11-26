// What CalendarStyle relies on that no type shows: the data attributes the view of
// @effect/ui-kit's Calendar writes on each part, which the State types are read from, the
// `aria-selected` the cell's documentation names, and that it writes no inline declaration a
// part's styles would lose to. test/types/parts.ts checks the parts.
import { Calendar } from "@effect/ui-kit";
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

type Props = Parameters<typeof Calendar.init>[0];

const scene = (props: Omit<Props, "month" | "today">) =>
  Scene.start(
    Calendar,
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

// Every state the view draws a part in: a month with a selected day, today, an unavailable day
// and the days of the months around it; the same with focus on a day; a month cut short at both
// ends by min and max; a disabled calendar and a read-only one.
const scenes = () => [
  scene({ value: on("2026-11-15") }),
  scene({ value: null }).given({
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

it("@effect/ui-kit writes the data attributes CalendarStyle's states are read from", () => {
  const whole = { "data-disabled": [""], "data-readonly": [""] };
  const step = { "data-disabled": [""] };

  const found = seen();

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The data attributes Calendar's view writes changed. Read each State in src/internal/calendar.ts from the new ones, and document a new one as a State field.",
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
    },
  });
});

it("@effect/ui-kit's view writes no inline style on Calendar's parts, which own nothing", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"Calendar">()({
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
