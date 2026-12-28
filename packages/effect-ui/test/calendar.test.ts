// Calendar on the server, with no browser: the months `CalendarContent` draws, as the HTML an
// app's first paint has. A day's state is on its attributes, which effect/ui/kit writes and its
// look reads, so every day has the same classes.
import { describe, expect, it } from "@effect/vitest";
import { DateTime, Effect } from "effect";

import {
  Calendar,
  CalendarContent,
  type CalendarContentOptions,
} from "../src/components/calendar.ts";
import { done, drawn } from "./draw.ts";
import { rules, valueOf, withAttribute, withText, within, type Rendered } from "./html.ts";

const at = (iso: string) => DateTime.makeUnsafe(`${iso}T00:00:00Z`);

// A fixed today, so the month is the same whenever the test runs.
const today = at("2026-11-08");

interface Shown {
  readonly value: string | null;
  readonly min?: string;
  readonly max?: string;
  readonly disabled?: boolean;
  readonly months?: number;
  readonly unavailable?: ReadonlyArray<string>;
  readonly calendar?: "persian";
  readonly locale?: string;
}

const visit = (shown: Shown, options: CalendarContentOptions = {}) =>
  drawn((h) =>
    Calendar(h, {
      props: {
        value: shown.value === null ? null : at(shown.value),
        month: at("2026-11-01"),
        today,
        min: shown.min === undefined ? undefined : at(shown.min),
        max: shown.max === undefined ? undefined : at(shown.max),
        disabled: shown.disabled,
        months: shown.months,
        unavailable: shown.unavailable?.map(at),
        calendar: shown.calendar,
        locale: shown.locale ?? "en-GB",
      },
      onEmit: { Picked: done, RequestedMonth: done },
      view: (calendar) => CalendarContent(h, calendar, options),
    }),
  );

const named = (all: ReadonlyArray<Rendered>, name: string) =>
  withAttribute(all, "aria-label", name);

const days = (all: ReadonlyArray<Rendered>) =>
  all.filter((element) => element.tag === "button" && element.ancestors[0]?.tag === "td");

// What an element declares for a property while a state holds: the declarations of its rules
// whose condition names `state`, and not its absence.
const declaredWhile = (element: Rendered, state: string, property: string) =>
  rules(element)
    .filter(({ when }) => when.includes(state) && !when.includes(`:not(${state})`))
    .flatMap(({ declares }) => declares)
    .filter((declaration) => declaration.startsWith(`${property}:`));

describe("Calendar", () => {
  it.effect("draws the month between its arrows over the grid", () =>
    Effect.gen(function* () {
      const all = yield* visit({ value: "2026-11-13" });
      const grid = withAttribute(all, "role", "grid");
      const [month, root] = grid.ancestors;
      const heading = withText(all, "November 2026");
      const previous = named(all, "Previous month");
      const next = named(all, "Next month");

      if (month === undefined || root === undefined) throw new Error("The grid is in no month.");

      expect(heading.tag).toBe("h2");
      expect([heading, previous, next].map((element) => element.ancestors[0])).toEqual([
        month,
        month,
        month,
      ]);
      // The arrows hold the corners of the month's first line, and its name the middle.
      expect(valueOf(month, "display")).toBe("grid");
      expect(
        [previous, heading, next].map((element) => valueOf(element, "grid-column-start")),
      ).toEqual(["1", "2", "3"]);
      expect(valueOf(root, "display")).toBe("flex");
      expect(all.filter(({ tag }) => tag === "th").map(({ text }) => text)).toEqual([
        "Mon",
        "Tue",
        "Wed",
        "Thu",
        "Fri",
        "Sat",
        "Sun",
      ]);
      // November 2026 starts on a Sunday: six weeks from 26 October.
      expect(days(all)).toHaveLength(42);
      expect(days(all).every((day) => valueOf(day, "inline-size") === "100%")).toBe(true);

      // Each arrow holds its glyph in a box that turns it over on a right-to-left page.
      for (const arrow of [previous, next]) {
        const [box] = all.filter((element) => element.ancestors[0] === arrow);

        if (box === undefined) throw new Error("An arrow holds nothing.");

        expect(declaredWhile(box, ":dir(rtl)", "rotate")).toEqual(["rotate:180deg"]);
        expect(within(all, box).map(({ tag }) => tag)).toContain("svg");
      }
    }),
  );

  it.effect("draws every day with one look, which reads the states effect/ui/kit writes", () =>
    Effect.gen(function* () {
      const all = yield* visit({ value: "2026-11-13", unavailable: ["2026-11-08"] });
      const picked = named(all, "Friday, 13 November 2026");
      const sunday = named(all, "Sunday, 8 November 2026");
      const before = named(all, "Monday, 26 October 2026");
      const plain = named(all, "Thursday, 12 November 2026");

      expect(days(all).every((day) => day.classes.join(" ") === plain.classes.join(" "))).toBe(
        true,
      );

      // Each state is an attribute of the day the kit wrote, and a condition of the day's rules.
      expect(picked.attributes.has("data-selected")).toBe(true);
      expect(plain.attributes.has("data-selected")).toBe(false);
      // A picked day is filled, and drawn in the system's selection colors under forced colors.
      expect(declaredWhile(plain, "[data-selected]", "background-color")).toHaveLength(2);
      expect(
        declaredWhile(plain, "[data-selected]", "background-color").filter(
          (declaration) => declaration === "background-color:Highlight",
        ),
      ).toHaveLength(1);
      expect(valueOf(plain, "background-color")).toBe("transparent");

      expect(sunday.attributes.has("data-today")).toBe(true);
      expect(declaredWhile(plain, "[data-today]", "font-weight")).toEqual(["font-weight:600"]);
      // Today has a dot under its number, an element of its own in the day's color, and no day
      // an image: text over an image is a pair the build cannot read.
      expect(declaredWhile(plain, "[data-today]", "display")).toEqual(["display:block"]);
      expect(valueOf(plain, "background-image")).toBeUndefined();

      // Sundays are closed here: they keep their place, and a screen reader hears why.
      expect(sunday.attributes.has("data-unavailable")).toBe(true);
      expect(sunday.attributes.get("aria-disabled")).toBe("true");
      expect(plain.attributes.has("data-unavailable")).toBe(false);
      expect(declaredWhile(plain, "[data-unavailable]", "text-decoration-line")).toEqual([
        "text-decoration-line:line-through",
        "text-decoration-line:line-through underline",
      ]);
      // Under forced colors the day the keyboard is at has a mark of its own, with no ring shown.
      expect(declaredWhile(plain, "[data-focused]", "text-decoration-line")).toEqual([
        "text-decoration-line:underline",
        "text-decoration-line:line-through underline",
      ]);

      expect(before.attributes.has("data-outside-month")).toBe(true);
      expect(plain.attributes.has("data-outside-month")).toBe(false);
      // The quiet color, and the user's text under forced colors, which keep the day's colors.
      expect(declaredWhile(plain, "[data-outside-month]", "color")).toHaveLength(2);
    }),
  );

  it.effect("numbers the days in the calendar it shows, and labels them alike", () =>
    Effect.gen(function* () {
      const all = yield* visit({ value: null, calendar: "persian", locale: "en-GB" });
      // The month of Aban 1405, which holds 1 November 2026: its first day is 23 October.
      const [first] = days(all).filter((day) => !day.attributes.has("data-outside-month"));

      expect(first?.text).toBe("1");
      expect(first?.attributes.get("aria-label")).toContain("Aban 1405");
    }),
  );

  it.effect("disables the days past its bounds and the arrow at a bound, and dims them", () =>
    Effect.gen(function* () {
      const bounded = yield* visit({ value: null, min: "2026-11-08", max: "2026-12-18" });
      const disabled = yield* visit({ value: "2026-11-20", disabled: true });
      const previous = named(bounded, "Previous month");
      const past = named(bounded, "Saturday, 7 November 2026");

      expect(past.attributes.has("disabled")).toBe(true);
      expect(named(bounded, "Sunday, 8 November 2026").attributes.has("disabled")).toBe(false);
      expect(previous.attributes.has("disabled")).toBe(false);
      expect(previous.attributes.get("aria-disabled")).toBe("true");
      expect(named(bounded, "Next month").attributes.has("aria-disabled")).toBe(false);
      expect(days(disabled).every((day) => day.attributes.has("disabled"))).toBe(true);

      // The kit hands the view no value for either, so both dim on the attribute.
      expect(declaredWhile(past, ":disabled", "opacity")).toEqual(["opacity:.5"]);
      expect(declaredWhile(previous, ":disabled", "opacity")).toEqual(["opacity:.5"]);
      expect(declaredWhile(previous, ":disabled", "pointer-events")).toEqual([
        "pointer-events:none",
      ]);
      expect(valueOf(past, "opacity")).toBeUndefined();
    }),
  );

  it.effect("keeps an arrow at a bound out of the tab order while the calendar is disabled", () =>
    Effect.gen(function* () {
      const all = yield* visit({ value: null, min: "2026-11-08", disabled: true });
      const previous = named(all, "Previous month");

      expect(previous.attributes.has("disabled")).toBe(true);
      expect(previous.attributes.has("aria-disabled")).toBe(false);
    }),
  );

  it.effect("fills a picked day in the tone it is given, and in the accent else", () =>
    Effect.gen(function* () {
      const root = (all: ReadonlyArray<Rendered>) =>
        withAttribute(all, "role", "grid").ancestors[1]?.classes.join(" ");

      const plain = root(yield* visit({ value: "2026-11-13" }));
      const accent = root(yield* visit({ value: "2026-11-13" }, { tone: "accent" }));
      const neutral = root(yield* visit({ value: "2026-11-13" }, { tone: "neutral" }));

      expect(plain).toBe(accent);
      expect(neutral).not.toBe(accent);
    }),
  );

  it.effect("draws each month under its heading, between the arrows of the first and last", () =>
    Effect.gen(function* () {
      const all = yield* visit({ value: "2026-11-13", months: 2 });
      const grids = all.filter((element) => element.attributes.get("role") === "grid");
      const [november, december] = grids.map((grid) => grid.ancestors[0]);

      expect(grids).toHaveLength(2);
      expect(november).not.toBe(december);
      expect(november?.ancestors[0]).toBe(december?.ancestors[0]);
      expect(withText(all, "November 2026").ancestors[0]).toBe(november);
      expect(withText(all, "December 2026").ancestors[0]).toBe(december);
      expect(named(all, "Previous month").ancestors[0]).toBe(november);
      expect(named(all, "Next month").ancestors[0]).toBe(december);

      // December 1st in November's grid is a copy of the one December's grid shows: disabled.
      const firsts = all.filter(
        (element) => element.attributes.get("aria-label") === "Tuesday, 1 December 2026",
      );

      expect(firsts.map((element) => element.attributes.has("disabled"))).toEqual([true, false]);
    }),
  );
});
