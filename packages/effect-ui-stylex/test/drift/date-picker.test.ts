// What DatePickerStyle relies on that no type shows: the attributes the view of @effect/ui-kit's
// DatePicker writes on each part, which the State types are read from, and the inline
// declarations it writes, which `Owns` keeps out of the parts' styles. test/types/parts.ts checks
// the parts.
import { Calendar, DatePicker } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import { DateTime } from "effect";
import { expect, it } from "vitest";

import { observed } from "../scene.ts";
import { writes } from "./owns.ts";

const parts = [
  "input",
  "trigger",
  "positioner",
  "popup",
  "root",
  "heading",
  "previous",
  "next",
  "grid",
  "weekday",
  "cell",
  "day",
] as const;

const on = (day: string) => DateTime.makeUnsafe(`${day}T00:00:00Z`);

const month = on("2026-11-01");

const booked = on("2026-11-20");

type Props = Parameters<typeof DatePicker.init>[0];

const scene = (props: Omit<Props, "month" | "today" | "value"> & Partial<Pick<Props, "value">>) =>
  Scene.start(
    DatePicker,
    { value: null, ...props, month, today: on("2026-11-26"), locale: "en-US" },
    {
      elements: Html,
      view: (picker, h) =>
        h.div(
          picker.input(h.input.attr("data-testid", "input")),
          picker.trigger(h.button.attr("data-testid", "trigger")),
          picker.positioner(h.div.attr("data-testid", "positioner")).children(
            picker.popup(h.div.attr("data-testid", "popup")).children(
              picker.root(h.div.attr("data-testid", "root")).children(
                picker.heading(h.h2.attr("data-testid", "heading")),
                picker.previous(h.button.attr("data-testid", "previous")),
                picker.next(h.button.attr("data-testid", "next")),
                picker.grid(h.table.attr("data-testid", "grid")).children(
                  h.thead(
                    h.tr(
                      picker.weekdays.map((_, index) =>
                        picker.weekday({ element: h.th.attr("data-testid", "weekday"), index }),
                      ),
                    ),
                  ),
                  h.tbody(
                    picker.weeks.map((week) =>
                      h.tr(
                        week.map((date) =>
                          picker.cell({ element: h.td.attr("data-testid", "cell"), date }).children(
                            picker.day({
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
            ),
          ),
        ),
    },
  );

// Every state the view draws a part in: open and closed, on each side and alignment, where the
// browser placed it, drawn in place, disabled, read-only and required, and the calendar with a
// selected day, with focus on a day and cut short at both ends by min and max.
const scenes = () => [
  scene({ open: true, value: on("2026-11-15") }),
  scene({ open: false }),
  scene({ open: true, side: "top", align: "center" }),
  scene({ open: true, side: "left", align: "end" }),
  scene({ open: true, side: "right" }),
  scene({ open: true, side: "inline-start" }),
  scene({ open: true, side: "inline-end" }),
  scene({ open: true }).given({
    placement: { side: "top", align: "end", anchorHidden: true, arrowUncentered: true },
  }),
  scene({ open: false, topLayer: false }),
  scene({ open: true, disabled: true }),
  scene({ open: true, readOnly: true }),
  scene({ open: false, required: true }),
  scene({ open: true }).givenChild(Calendar, {
    focusedDay: on("2026-11-10"),
    focused: true,
    shownMonth: month,
    pendingFocus: null,
    rtl: false,
  }),
  scene({ open: true, min: on("2026-11-10"), max: on("2026-11-20") }),
];

const seen = () => {
  // The trigger's `popupOpen` is read from `aria-expanded`. The cell has no data attribute; its
  // documentation names `aria-selected`.
  const also = { trigger: ["aria-expanded"], cell: ["aria-selected"] };

  const found = Object.fromEntries(
    parts.map((part) => [part, observed(part === "trigger" || part === "cell" ? also[part] : [])]),
  );

  for (const drawn of scenes()) {
    for (const part of parts) {
      for (const element of drawn.all(Locator.testId(part))) found[part]?.add(element);
    }
  }

  return found;
};

it("@effect/ui-kit writes the attributes DatePickerStyle's states are read from", () => {
  const placed = {
    "data-open": [""],
    "data-closed": [""],
    "data-side": ["bottom", "inline-end", "inline-start", "left", "right", "top"],
    "data-align": ["center", "end", "start"],
  };

  const whole = { "data-disabled": [""], "data-readonly": [""] };
  const step = { "data-disabled": [""] };
  const found = seen();

  // data-date-picker-input and data-date-picker-trigger are how the picker finds its anchor and
  // its trigger: each holds the picker's id.
  const own = [
    scene({ open: true }).get(Locator.testId("trigger")).attrs?.["data-date-picker-trigger"],
  ];

  expect(
    Object.fromEntries(parts.map((part) => [part, found[part]?.data()])),
    "The attributes DatePicker's view writes changed. Read each State in src/date-picker-style.ts and src/internal/calendar.ts from the new ones, and document a new one as a State field.",
  ).toEqual({
    input: {
      "data-disabled": [""],
      "data-readonly": [""],
      "data-required": [""],
      "data-date-picker-input": own,
    },
    trigger: {
      "aria-expanded": ["false", "true"],
      "data-popup-open": [""],
      "data-disabled": [""],
      "data-readonly": [""],
      "data-date-picker-trigger": own,
    },
    positioner: placed,
    popup: placed,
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

it("@effect/ui-kit writes inline what DatePicker's positioner owns, and the custom properties it documents", () => {
  const found = seen();

  expect(Object.fromEntries(parts.map((part) => [part, found[part]?.inline()]))).toEqual(
    writes<"DatePicker">()({
      input: [],
      trigger: [],
      positioner: ["position", "inset", "margin"],
      popup: [],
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

  expect(found["positioner"]?.custom()).toEqual(["--available-height", "--available-width"]);
});
