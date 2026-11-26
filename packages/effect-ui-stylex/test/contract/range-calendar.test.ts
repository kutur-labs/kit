import { Calendar, RangeCalendar } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { DateTime, Schema } from "effect";
import { describe, expect, it } from "vitest";

import { RangeCalendarStyle } from "../../src/index.ts";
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
  rangeStart: { borderStartStartRadius: 8 },
  rangeEnd: { borderEndEndRadius: 8 },
  inRange: { outlineStyle: "solid" },
});

const whole = (state: RangeCalendarStyle.State) => [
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
    state.rangeStart && s.rangeStart,
    state.rangeEnd && s.rangeEnd,
    state.inRange && s.inRange,
  ],
} satisfies RangeCalendarStyle.Styles;

const Nights = RangeCalendarStyle.styled(RangeCalendar, look);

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

const Relooked = RangeCalendarStyle.styled(RangeCalendar, look, {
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

const booked = on("2026-11-27");

// The committed stay, three days long.
const stay = { start: on("2026-11-12"), end: on("2026-11-14") };

const Props = Schema.Struct({
  value: Schema.NullOr(Schema.Struct({ start: Schema.DateTimeUtc, end: Schema.DateTimeUtc })),
  max: Schema.optional(Schema.DateTimeUtc),
  disabled: Schema.optional(Schema.Boolean),
  readOnly: Schema.optional(Schema.Boolean),
});

const trip = (Styled: typeof Nights) =>
  Html.component({
    name: "Trip",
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

const Trip = trip(Nights);

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// A day's classes, without the class the app chained on the part's result.
const dayClasses = (scene: Scene.Steps.Any, day: string) =>
  classes(scene, `day-${day}`).filter((token) => token !== "after");

describe("RangeCalendarStyle.styled", () => {
  it("styles each part with its own styles", () => {
    const scene = Scene.start(Trip, { value: null });

    expect(classes(scene, "root")).toEqual(tokensOf(s.root));
    expect(classes(scene, "heading")).toEqual(tokensOf(s.heading));
    expect(classes(scene, "previous")).toEqual(tokensOf(s.previous));
    expect(classes(scene, "next")).toEqual(tokensOf(s.next));
    expect(classes(scene, "grid")).toEqual(tokensOf(s.grid));
    expect(classes(scene, "weekday-0")).toEqual(tokensOf(s.weekday));
    expect(classes(scene, "cell-2026-11-10")).toEqual(tokensOf(s.cell));
    expect(dayClasses(scene, "2026-11-10")).toEqual(tokensOf(s.day));
  });

  it("styles the first, the last and every day of the committed range", () => {
    const scene = Scene.start(Trip, { value: stay });
    const within = [s.selected, s.inRange];

    expect(dayClasses(scene, "2026-11-11")).toEqual(tokensOf(s.day));
    expect(dayClasses(scene, "2026-11-12")).toEqual(tokensOf(s.day, within, s.rangeStart));
    expect(dayClasses(scene, "2026-11-13")).toEqual(tokensOf(s.day, within));
    expect(dayClasses(scene, "2026-11-14")).toEqual(tokensOf(s.day, within, s.rangeEnd));
    expect(dayClasses(scene, "2026-11-15")).toEqual(tokensOf(s.day));
  });

  it("styles the range being picked as the range shown, and keeps the committed one selected", () => {
    // Pressed on the 18th, with the pointer now on the 17th.
    const scene = Scene.start(Trip, { value: stay }).givenChild(RangeCalendar, {
      draft: { anchor: on("2026-11-18"), target: on("2026-11-17") },
    });

    expect(dayClasses(scene, "2026-11-12")).toEqual(tokensOf(s.day, s.selected));
    expect(dayClasses(scene, "2026-11-14")).toEqual(tokensOf(s.day, s.selected));
    expect(dayClasses(scene, "2026-11-17")).toEqual(tokensOf(s.day, s.inRange, s.rangeStart));
    expect(dayClasses(scene, "2026-11-18")).toEqual(tokensOf(s.day, s.inRange, s.rangeEnd));
  });

  it("styles a range of one day as both its start and its end", () => {
    const scene = Scene.start(Trip, { value: null }).givenChild(RangeCalendar, {
      draft: { anchor: on("2026-11-18"), target: on("2026-11-18") },
    });

    expect(dayClasses(scene, "2026-11-18")).toEqual(
      tokensOf(s.day, s.inRange, s.rangeStart, s.rangeEnd),
    );
  });

  it("styles each day by what a Calendar's day is styled by", () => {
    const scene = Scene.start(Trip, { value: null, max: on("2026-11-28") }).givenChild(Calendar, {
      focusedDay: on("2026-11-10"),
      focused: true,
      shownMonth: month,
      pendingFocus: null,
      rtl: false,
    });

    expect(dayClasses(scene, "2026-11-10")).toEqual(tokensOf(s.day, s.focused));
    expect(dayClasses(scene, "2026-11-26")).toEqual(tokensOf(s.day, s.today));
    expect(dayClasses(scene, "2026-11-27")).toEqual(tokensOf(s.day, s.unavailable));
    expect(dayClasses(scene, "2026-11-29")).toEqual(tokensOf(s.day, s.disabled));
    expect(dayClasses(scene, "2026-10-31")).toEqual(tokensOf(s.day, s.outsideMonth));
    expect(classes(scene, "previous")).toEqual(tokensOf(s.previous));
    expect(classes(scene, "next")).toEqual(tokensOf(s.next, s.disabled));
  });

  it.each([
    { prop: "disabled", whole: [s.disabled], buttons: [s.disabled] },
    { prop: "readOnly", whole: [s.readOnly], buttons: [] },
  ] as const)("styles the parts of a $prop range calendar", ({ prop, whole, buttons }) => {
    const scene = Scene.start(Trip, { value: null, [prop]: true });

    expect(classes(scene, "root")).toEqual(tokensOf(s.root, whole));
    expect(classes(scene, "heading")).toEqual(tokensOf(s.heading, whole));
    expect(classes(scene, "grid")).toEqual(tokensOf(s.grid, whole));
    expect(classes(scene, "previous")).toEqual(tokensOf(s.previous, buttons));
    expect(classes(scene, "next")).toEqual(tokensOf(s.next, buttons));
    expect(dayClasses(scene, "2026-11-10")).toEqual(tokensOf(s.day, buttons));
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(trip(Relooked), { value: stay, readOnly: true });

    expect(classes(scene, "root")).toEqual(tokensOf(later.root, s.readOnly));
    expect(classes(scene, "heading")).toEqual(tokensOf(later.heading, s.readOnly));
    expect(classes(scene, "previous")).toEqual(tokensOf(later.previous));
    expect(classes(scene, "next")).toEqual(tokensOf(later.next));
    expect(classes(scene, "grid")).toEqual(tokensOf(later.grid, s.readOnly));
    expect(classes(scene, "weekday-6")).toEqual(tokensOf(later.weekday));
    expect(classes(scene, "cell-2026-11-13")).toEqual(tokensOf(later.cell));
    expect(dayClasses(scene, "2026-11-13")).toEqual(tokensOf(later.day, s.selected, s.inRange));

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
    const scene = Scene.start(Trip, { value: null });

    expect(classes(scene, "day-2026-11-10")).toEqual(["after", ...tokensOf(s.day)].sort());
  });
});
