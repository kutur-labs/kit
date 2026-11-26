import { Calendar } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { DateTime, Schema } from "effect";
import { describe, expect, it } from "vitest";

import { CalendarStyle } from "../../src/index.ts";
import { classesOf, tokensOf } from "../scene.ts";

// Each part's and each flag's style sets its own property, so StyleX keeps the class of every
// flag that is on, and a part that got another part's styles shows.
const s = stylex.create({
  root: { color: "black" },
  heading: { fontSize: 20 },
  previous: { paddingLeft: 4 },
  next: { paddingRight: 4 },
  grid: { borderSpacing: 2 },
  weekday: { fontWeight: 400 },
  cell: { padding: 0 },
  day: { width: 32 },
  disabled: { opacity: 0.5 },
  readOnly: { cursor: "default" },
  selected: { backgroundColor: "blue" },
  today: { textDecorationLine: "underline" },
  outsideMonth: { visibility: "hidden" },
  unavailable: { fontStyle: "italic" },
  focused: { outlineWidth: 2 },
});

const whole = (state: CalendarStyle.State) => [
  state.disabled && s.disabled,
  state.readOnly && s.readOnly,
];

const look = {
  root: (state) => [s.root, whole(state)],
  heading: (state) => [s.heading, whole(state)],
  previous: (state) => [s.previous, state.disabled && s.disabled],
  next: (state) => [s.next, state.disabled && s.disabled],
  grid: (state) => [s.grid, whole(state)],
  weekday: s.weekday,
  cell: s.cell,
  day: (state) => [
    s.day,
    state.selected && s.selected,
    state.today && s.today,
    state.outsideMonth && s.outsideMonth,
    state.unavailable && s.unavailable,
    state.disabled && s.disabled,
    state.focused && s.focused,
  ],
} satisfies CalendarStyle.Styles;

const Month = CalendarStyle.styled(Calendar, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  root: { color: "navy" },
  heading: { fontSize: 24 },
  previous: { paddingLeft: 8 },
  next: { paddingRight: 8 },
  grid: { borderSpacing: 4 },
  weekday: { fontWeight: 700 },
  cell: { padding: 2 },
  day: { width: 40 },
});

const Relooked = CalendarStyle.styled(Calendar, look, {
  root: later.root,
  heading: later.heading,
  previous: later.previous,
  next: later.next,
  grid: later.grid,
  weekday: later.weekday,
  cell: later.cell,
  day: later.day,
});

const on = (day: string) => DateTime.makeUnsafe(`${day}T00:00:00Z`);

// November 2026 in weeks that start on Monday: the grid runs from October 26 to December 6.
const month = on("2026-11-01");

const today = on("2026-11-26");

const booked = on("2026-11-20");

const Props = Schema.Struct({
  value: Schema.NullOr(Schema.DateTimeUtc),
  min: Schema.optional(Schema.DateTimeUtc),
  max: Schema.optional(Schema.DateTimeUtc),
  disabled: Schema.optional(Schema.Boolean),
  readOnly: Schema.optional(Schema.Boolean),
});

const booking = (Styled: typeof Month) =>
  Html.component({
    name: "Booking",
    props: Props,
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) =>
      Styled(h, {
        props: { ...h.props, month, today, firstDayOfWeek: 1, locale: "en-US" },
        onEmit: { Picked: () => undefined, RequestedMonth: () => undefined },
        view: (calendar) =>
          calendar.root(h.div.attr("data-testid", "root")).children(
            calendar.heading(h.h2.attr("data-testid", "heading")).children(calendar.title),
            calendar.previous(h.button.attr("data-testid", "previous")).children("Previous"),
            calendar.next(h.button.attr("data-testid", "next")).children("Next"),
            calendar.grid(h.table.attr("data-testid", "grid")).children(
              h.thead(
                h.tr(
                  calendar.weekdays.map((weekday, index) =>
                    calendar
                      .weekday({ element: h.th.attr("data-testid", `weekday-${index}`), index })
                      .children(weekday.short),
                  ),
                ),
              ),
              h.tbody(
                calendar.weeks.map((week) =>
                  h.tr(
                    week.map((date) => {
                      const iso = DateTime.formatIsoDateUtc(date);

                      return calendar
                        .cell({ element: h.td.attr("data-testid", `cell-${iso}`), date })
                        .children(
                          calendar
                            .day({
                              element: h.button.class("before").attr("data-testid", `day-${iso}`),
                              date,
                              unavailable: DateTime.Equivalence(date, booked),
                            })
                            .class("after")
                            .children(iso),
                        );
                    }),
                  ),
                ),
              ),
            ),
          ),
      }),
  });

const Booking = booking(Month);

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// A day's classes, without the class the app chained on the part's result.
const dayClasses = (scene: Scene.Steps.Any, day: string) =>
  classes(scene, `day-${day}`).filter((token) => token !== "after");

describe("CalendarStyle.styled", () => {
  it("styles each part with its own styles", () => {
    const scene = Scene.start(Booking, { value: null });

    expect(classes(scene, "root")).toEqual(tokensOf(s.root));
    expect(classes(scene, "heading")).toEqual(tokensOf(s.heading));
    expect(classes(scene, "previous")).toEqual(tokensOf(s.previous));
    expect(classes(scene, "next")).toEqual(tokensOf(s.next));
    expect(classes(scene, "grid")).toEqual(tokensOf(s.grid));
    expect(classes(scene, "weekday-0")).toEqual(tokensOf(s.weekday));
    expect(classes(scene, "cell-2026-11-10")).toEqual(tokensOf(s.cell));
    expect(dayClasses(scene, "2026-11-10")).toEqual(tokensOf(s.day));
  });

  it("styles each day by what it is in the month", () => {
    const scene = Scene.start(Booking, { value: on("2026-11-15") });

    expect(dayClasses(scene, "2026-11-15")).toEqual(tokensOf(s.day, s.selected));
    expect(dayClasses(scene, "2026-11-26")).toEqual(tokensOf(s.day, s.today));
    expect(dayClasses(scene, "2026-11-20")).toEqual(tokensOf(s.day, s.unavailable));
    expect(dayClasses(scene, "2026-10-31")).toEqual(tokensOf(s.day, s.outsideMonth));
    expect(dayClasses(scene, "2026-12-01")).toEqual(tokensOf(s.day, s.outsideMonth));
    expect(dayClasses(scene, "2026-11-10")).toEqual(tokensOf(s.day));
  });

  it("styles the days outside min and max as disabled, and the button with no month to go to", () => {
    const scene = Scene.start(Booking, { value: null, min: on("2026-11-10") });

    expect(dayClasses(scene, "2026-11-09")).toEqual(tokensOf(s.day, s.disabled));
    expect(dayClasses(scene, "2026-11-10")).toEqual(tokensOf(s.day));
    expect(classes(scene, "previous")).toEqual(tokensOf(s.previous, s.disabled));
    expect(classes(scene, "next")).toEqual(tokensOf(s.next));
    // Only the days and the button: the calendar itself is not disabled.
    expect(classes(scene, "root")).toEqual(tokensOf(s.root));

    scene.props({ value: null, max: on("2026-11-20") });
    expect(dayClasses(scene, "2026-11-21")).toEqual(tokensOf(s.day, s.disabled));
    expect(classes(scene, "previous")).toEqual(tokensOf(s.previous));
    expect(classes(scene, "next")).toEqual(tokensOf(s.next, s.disabled));
  });

  it("styles every part of a disabled calendar but the weekdays and the cells", () => {
    const scene = Scene.start(Booking, { value: null, disabled: true });

    expect(classes(scene, "root")).toEqual(tokensOf(s.root, s.disabled));
    expect(classes(scene, "heading")).toEqual(tokensOf(s.heading, s.disabled));
    expect(classes(scene, "previous")).toEqual(tokensOf(s.previous, s.disabled));
    expect(classes(scene, "next")).toEqual(tokensOf(s.next, s.disabled));
    expect(classes(scene, "grid")).toEqual(tokensOf(s.grid, s.disabled));
    expect(classes(scene, "weekday-0")).toEqual(tokensOf(s.weekday));
    expect(classes(scene, "cell-2026-11-10")).toEqual(tokensOf(s.cell));
    expect(dayClasses(scene, "2026-11-10")).toEqual(tokensOf(s.day, s.disabled));
  });

  it("styles the root, the heading and the grid of a read-only calendar, and leaves its buttons", () => {
    const scene = Scene.start(Booking, { value: null, readOnly: true });

    expect(classes(scene, "root")).toEqual(tokensOf(s.root, s.readOnly));
    expect(classes(scene, "heading")).toEqual(tokensOf(s.heading, s.readOnly));
    expect(classes(scene, "grid")).toEqual(tokensOf(s.grid, s.readOnly));
    expect(classes(scene, "previous")).toEqual(tokensOf(s.previous));
    expect(classes(scene, "next")).toEqual(tokensOf(s.next));
    expect(dayClasses(scene, "2026-11-10")).toEqual(tokensOf(s.day));
  });

  it("styles the day that has focus", () => {
    const scene = Scene.start(Booking, { value: null }).givenChild(Calendar, {
      focusedDay: on("2026-11-10"),
      focused: true,
      shownMonth: month,
      pendingFocus: null,
      rtl: false,
    });

    expect(dayClasses(scene, "2026-11-10")).toEqual(tokensOf(s.day, s.focused));
    expect(dayClasses(scene, "2026-11-11")).toEqual(tokensOf(s.day));
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(booking(Relooked), { value: on("2026-11-15"), readOnly: true });

    expect(classes(scene, "root")).toEqual(tokensOf(later.root, s.readOnly));
    expect(classes(scene, "heading")).toEqual(tokensOf(later.heading, s.readOnly));
    expect(classes(scene, "previous")).toEqual(tokensOf(later.previous));
    expect(classes(scene, "next")).toEqual(tokensOf(later.next));
    expect(classes(scene, "grid")).toEqual(tokensOf(later.grid, s.readOnly));
    expect(classes(scene, "weekday-6")).toEqual(tokensOf(later.weekday));
    expect(classes(scene, "cell-2026-11-15")).toEqual(tokensOf(later.cell));
    expect(dayClasses(scene, "2026-11-15")).toEqual(tokensOf(later.day, s.selected));

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of [
      "root",
      "heading",
      "previous",
      "next",
      "grid",
      "weekday",
      "cell",
      "day",
    ] as const) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });

  it("keeps a day's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Booking, { value: null });

    expect(classes(scene, "day-2026-11-10")).toEqual(["after", ...tokensOf(s.day)].sort());
  });
});
