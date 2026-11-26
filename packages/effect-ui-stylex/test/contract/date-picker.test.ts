import { Calendar, DatePicker } from "@effect/ui-kit";
import { Html } from "@effect/ui/html";
import { Locator, Scene } from "@effect/ui/testing";
import * as stylex from "@stylexjs/stylex";
import { DateTime, Schema } from "effect";
import { describe, expect, it } from "vitest";

import { DatePickerStyle } from "../../src/index.ts";
import { hidden, popoverBox } from "../../src/internal/functional-styles.ts";
import { classesOf, tokensOf } from "../scene.ts";

// Each part's and each flag's style sets its own property, so StyleX keeps the class of every
// flag that is on, and a part that got another part's styles shows.
const s = stylex.create({
  input: { color: "black" },
  trigger: { cursor: "pointer" },
  // An author display, which beats the user agent's rule for the hidden attribute.
  positioner: { display: "grid", overflow: "clip" },
  popup: { padding: 16 },
  root: { rowGap: 8 },
  heading: { fontSize: 20 },
  previous: { paddingLeft: 4 },
  next: { paddingRight: 4 },
  grid: { borderSpacing: 2 },
  weekday: { fontWeight: 400 },
  cell: { verticalAlign: "middle" },
  day: { width: 32 },
  disabled: { opacity: 0.5 },
  readOnly: { fontStyle: "italic" },
  required: { outlineColor: "red" },
  popupOpen: { textDecorationLine: "underline" },
  open: { visibility: "visible" },
  selected: { backgroundColor: "blue" },
  today: { outlineStyle: "solid" },
  outsideMonth: { fontVariant: "small-caps" },
  unavailable: { textTransform: "uppercase" },
  focused: { outlineWidth: 2 },
});

// A style for each value an enumerated attribute takes, so a value read wrongly shows.
const sides = stylex.create({
  bottom: { transformOrigin: "top" },
  top: { transformOrigin: "bottom" },
  left: { transformOrigin: "right" },
  right: { transformOrigin: "left" },
  "inline-start": { transformOrigin: "100% 50%" },
  "inline-end": { transformOrigin: "0% 50%" },
});

const aligns = stylex.create({
  center: { textAlign: "center" },
  start: { textAlign: "start" },
  end: { textAlign: "end" },
});

const placed = (state: DatePickerStyle.PopupState) => [
  state.open && s.open,
  sides[state.side],
  aligns[state.align],
];

const whole = (state: DatePickerStyle.CalendarState) => [
  state.disabled && s.disabled,
  state.readOnly && s.readOnly,
];

const look = {
  input: (state) => [
    s.input,
    state.disabled && s.disabled,
    state.readOnly && s.readOnly,
    state.required && s.required,
  ],
  trigger: (state) => [
    s.trigger,
    state.popupOpen && s.popupOpen,
    state.disabled && s.disabled,
    state.readOnly && s.readOnly,
  ],
  positioner: (state) => [s.positioner, placed(state)],
  popup: (state) => [s.popup, placed(state)],
  calendar: {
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
  },
} satisfies DatePickerStyle.Styles;

const Departure = DatePickerStyle.styled(DatePicker, look);

// A second styles object that sets, on each part, the property the first sets there.
const later = stylex.create({
  input: { color: "navy" },
  trigger: { cursor: "default" },
  positioner: { display: "flex", overflow: "hidden" },
  popup: { padding: 24 },
  root: { rowGap: 12 },
  heading: { fontSize: 24 },
  previous: { paddingLeft: 8 },
  next: { paddingRight: 8 },
  grid: { borderSpacing: 4 },
  weekday: { fontWeight: 700 },
  cell: { verticalAlign: "top" },
  day: { width: 40 },
});

const Relooked = DatePickerStyle.styled(DatePicker, look, {
  input: later.input,
  trigger: later.trigger,
  positioner: later.positioner,
  popup: later.popup,
  calendar: {
    root: later.root,
    heading: later.heading,
    previous: later.previous,
    next: later.next,
    grid: later.grid,
    weekday: later.weekday,
    cell: later.cell,
    day: later.day,
  },
});

// Styles for the picker's own parts alone, as an app writes before it styles the calendar.
const Bare = DatePickerStyle.styled(DatePicker, { popup: s.popup });

const on = (day: string) => DateTime.makeUnsafe(`${day}T00:00:00Z`);

// November 2026 in weeks that start on Monday: the grid runs from October 26 to December 6.
const month = on("2026-11-01");

const today = on("2026-11-26");

const booked = on("2026-11-20");

const Props = Schema.Struct({
  open: Schema.Boolean,
  value: Schema.optional(Schema.DateTimeUtc),
  min: Schema.optional(Schema.DateTimeUtc),
  disabled: Schema.optional(Schema.Boolean),
  readOnly: Schema.optional(Schema.Boolean),
  required: Schema.optional(Schema.Boolean),
  side: Schema.optional(
    Schema.Literals(["top", "bottom", "left", "right", "inline-start", "inline-end"]),
  ),
  align: Schema.optional(Schema.Literals(["start", "center", "end"])),
  topLayer: Schema.optional(Schema.Boolean),
});

const onEmit = {
  Picked: () => undefined,
  RequestedOpen: () => undefined,
  RequestedClose: () => undefined,
  RequestedMonth: () => undefined,
};

const trip = (Styled: typeof Departure) =>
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
        props: {
          ...h.props,
          value: h.props.value ?? null,
          month,
          today,
          firstDayOfWeek: 1,
          locale: "en-US",
        },
        onEmit,
        view: (picker) =>
          h.div(
            picker.input(h.input.attr("data-testid", "input")),
            picker.trigger(h.button.attr("data-testid", "trigger")).children("Choose date"),
            picker.positioner(h.div.attr("data-testid", "positioner")).children(
              picker
                .popup(h.div.class("before").attr("data-testid", "popup"))
                .class("after")
                .children(
                  picker.root(h.div.attr("data-testid", "root")).children(
                    picker.heading(h.h2.attr("data-testid", "heading")).children(picker.title),
                    picker.previous(h.button.attr("data-testid", "previous")).children("Previous"),
                    picker.next(h.button.attr("data-testid", "next")).children("Next"),
                    picker.grid(h.table.attr("data-testid", "grid")).children(
                      h.thead(
                        h.tr(
                          picker.weekdays.map((weekday, index) =>
                            picker
                              .weekday({
                                element: h.th.attr("data-testid", `weekday-${index}`),
                                index,
                              })
                              .children(weekday.short),
                          ),
                        ),
                      ),
                      h.tbody(
                        picker.weeks.map((week) =>
                          h.tr(
                            week.map((date) => {
                              const iso = DateTime.formatIsoDateUtc(date);

                              return picker
                                .cell({ element: h.td.attr("data-testid", `cell-${iso}`), date })
                                .children(
                                  picker
                                    .day({
                                      element: h.button.attr("data-testid", `day-${iso}`),
                                      date,
                                      unavailable: DateTime.Equivalence(date, booked),
                                    })
                                    .children(iso),
                                );
                            }),
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
            ),
          ),
      }),
  });

const Trip = trip(Departure);

const classes = (scene: Scene.Steps.Any, id: string) => classesOf(scene.get(Locator.testId(id)));

// The popup's classes, without the class the app chained on the part's result.
const popupClasses = (scene: Scene.Steps.Any) =>
  classes(scene, "popup").filter((token) => token !== "after");

// What the placed parts show below the input's start, where the popup starts.
const below = [sides.bottom, aligns.start];

describe("DatePickerStyle.styled", () => {
  it("styles each part of an open picker and of its calendar with its own styles", () => {
    const scene = Scene.start(Trip, { open: true });

    expect(classes(scene, "input")).toEqual(tokensOf(s.input));
    expect(classes(scene, "trigger")).toEqual(tokensOf(s.trigger, s.popupOpen));
    expect(classes(scene, "positioner")).toEqual(
      tokensOf(popoverBox.reset, s.positioner, s.open, below),
    );
    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, s.open, below));
    expect(classes(scene, "root")).toEqual(tokensOf(s.root));
    expect(classes(scene, "heading")).toEqual(tokensOf(s.heading));
    expect(classes(scene, "previous")).toEqual(tokensOf(s.previous));
    expect(classes(scene, "next")).toEqual(tokensOf(s.next));
    expect(classes(scene, "grid")).toEqual(tokensOf(s.grid));
    expect(classes(scene, "weekday-0")).toEqual(tokensOf(s.weekday));
    expect(classes(scene, "cell-2026-11-10")).toEqual(tokensOf(s.cell));
    expect(classes(scene, "day-2026-11-10")).toEqual(tokensOf(s.day));
  });

  it("styles the trigger, the positioner and the popup of a closed picker", () => {
    const scene = Scene.start(Trip, { open: false });

    expect(classes(scene, "trigger")).toEqual(tokensOf(s.trigger));
    expect(classes(scene, "positioner")).toEqual(tokensOf(popoverBox.reset, s.positioner, below));
    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, below));
  });

  it.each([
    { side: "top", align: "start" },
    { side: "bottom", align: "center" },
    { side: "left", align: "end" },
    { side: "right", align: "start" },
    { side: "inline-start", align: "center" },
    { side: "inline-end", align: "end" },
  ] as const)("styles the placed parts of a picker at $side $align", ({ side, align }) => {
    const scene = Scene.start(Trip, { open: true, side, align });
    const at = [s.open, sides[side], aligns[align]];

    expect(classes(scene, "positioner")).toEqual(tokensOf(popoverBox.reset, s.positioner, at));
    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, at));
  });

  it("styles the placed parts by where the popup ended up, not by the props", () => {
    const scene = Scene.start(Trip, { open: true, side: "bottom", align: "start" }).givenChild(
      DatePicker,
      { placement: { side: "top", align: "end", anchorHidden: false, arrowUncentered: false } },
    );

    const at = [s.open, sides.top, aligns.end];

    expect(classes(scene, "positioner")).toEqual(tokensOf(popoverBox.reset, s.positioner, at));
    expect(popupClasses(scene)).toEqual(tokensOf(s.popup, at));
  });

  it("hides the positioner of a closed picker drawn in place, whatever display its styles set", () => {
    const scene = Scene.start(Trip, { open: false, topLayer: false });

    expect(classes(scene, "positioner")).toEqual(
      tokensOf(popoverBox.reset, s.positioner, below, hidden.element),
    );

    scene.props({ open: true, topLayer: false });
    expect(classes(scene, "positioner")).toEqual(
      tokensOf(popoverBox.reset, s.positioner, s.open, below),
    );
  });

  it.each([
    { prop: "disabled", input: [s.disabled], trigger: [s.disabled], buttons: [s.disabled] },
    { prop: "readOnly", input: [s.readOnly], trigger: [s.readOnly], buttons: [] },
    { prop: "required", input: [s.required], trigger: [], buttons: [] },
  ] as const)(
    "styles the input, the trigger and the calendar of a $prop picker",
    ({ prop, input, trigger, buttons }) => {
      const scene = Scene.start(Trip, { open: false, [prop]: true });
      // The calendar has no `required`.
      const calendar = prop === "required" ? [] : input;

      expect(classes(scene, "input")).toEqual(tokensOf(s.input, input));
      expect(classes(scene, "trigger")).toEqual(tokensOf(s.trigger, trigger));
      expect(classes(scene, "root")).toEqual(tokensOf(s.root, calendar));
      expect(classes(scene, "heading")).toEqual(tokensOf(s.heading, calendar));
      expect(classes(scene, "grid")).toEqual(tokensOf(s.grid, calendar));
      expect(classes(scene, "previous")).toEqual(tokensOf(s.previous, buttons));
      expect(classes(scene, "next")).toEqual(tokensOf(s.next, buttons));
      expect(classes(scene, "day-2026-11-10")).toEqual(tokensOf(s.day, buttons));
    },
  );

  it("styles each day of the calendar by what it is in the month", () => {
    const scene = Scene.start(Trip, {
      open: true,
      value: on("2026-11-15"),
      min: on("2026-11-05"),
    }).givenChild(Calendar, {
      focusedDay: on("2026-11-10"),
      focused: true,
      shownMonth: month,
      pendingFocus: null,
      rtl: false,
    });

    expect(classes(scene, "day-2026-11-15")).toEqual(tokensOf(s.day, s.selected));
    expect(classes(scene, "day-2026-11-26")).toEqual(tokensOf(s.day, s.today));
    expect(classes(scene, "day-2026-11-20")).toEqual(tokensOf(s.day, s.unavailable));
    expect(classes(scene, "day-2026-11-10")).toEqual(tokensOf(s.day, s.focused));
    expect(classes(scene, "day-2026-11-04")).toEqual(tokensOf(s.day, s.disabled));
    expect(classes(scene, "day-2026-12-01")).toEqual(tokensOf(s.day, s.outsideMonth));
    expect(classes(scene, "day-2026-11-11")).toEqual(tokensOf(s.day));
    expect(classes(scene, "previous")).toEqual(tokensOf(s.previous, s.disabled));
    expect(classes(scene, "next")).toEqual(tokensOf(s.next));
  });

  it("draws the calendar of a picker whose styles have no calendar group without a class", () => {
    const scene = Scene.start(trip(Bare), { open: true });

    expect(popupClasses(scene)).toEqual(tokensOf(s.popup));

    for (const part of [
      "root",
      "heading",
      "previous",
      "next",
      "grid",
      "weekday-0",
      "cell-2026-11-10",
      "day-2026-11-10",
    ]) {
      expect(classes(scene, part)).toEqual([]);
    }
  });

  it("lets a later styles object win property by property on each part", () => {
    const scene = Scene.start(trip(Relooked), { open: true, value: on("2026-11-15") });

    expect(classes(scene, "input")).toEqual(tokensOf(later.input));
    expect(classes(scene, "trigger")).toEqual(tokensOf(later.trigger, s.popupOpen));
    expect(classes(scene, "positioner")).toEqual(
      tokensOf(popoverBox.reset, later.positioner, s.open, below),
    );
    expect(popupClasses(scene)).toEqual(tokensOf(later.popup, s.open, below));
    expect(classes(scene, "root")).toEqual(tokensOf(later.root));
    expect(classes(scene, "heading")).toEqual(tokensOf(later.heading));
    expect(classes(scene, "previous")).toEqual(tokensOf(later.previous));
    expect(classes(scene, "next")).toEqual(tokensOf(later.next));
    expect(classes(scene, "grid")).toEqual(tokensOf(later.grid));
    expect(classes(scene, "weekday-6")).toEqual(tokensOf(later.weekday));
    expect(classes(scene, "cell-2026-11-15")).toEqual(tokensOf(later.cell));
    expect(classes(scene, "day-2026-11-15")).toEqual(tokensOf(later.day, s.selected));

    // Each later style sets only the property the first sets, so it replaces that class.
    for (const part of [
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
    ] as const) {
      expect(tokensOf(s[part], later[part])).toEqual(tokensOf(later[part]));
      expect(tokensOf(later[part])).not.toEqual(tokensOf(s[part]));
    }
  });

  it("keeps the popup's class beside the one the app chains on the part's result", () => {
    const scene = Scene.start(Trip, { open: true });

    expect(classes(scene, "popup")).toEqual(["after", ...tokensOf(s.popup, s.open, below)].sort());
  });
});
