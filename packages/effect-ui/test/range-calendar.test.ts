// RangeCalendar on the server, with no browser: the month `RangeCalendarContent` draws, its days
// in the band's look, as the HTML an app's first paint has.
import { describe, expect, it } from "@effect/vitest";
import { DateTime, Effect } from "effect";

import { Calendar, CalendarContent } from "../src/components/calendar.ts";
import { RangeCalendar, RangeCalendarContent } from "../src/components/range-calendar.ts";
import { done, drawn } from "./draw.ts";
import { rules, valueOf, withAttribute, type Rendered } from "./html.ts";

const at = (iso: string) => DateTime.makeUnsafe(`${iso}T00:00:00Z`);

const shown = { month: at("2026-11-01"), today: at("2026-11-08"), locale: "en-GB" };

const stay = drawn((h) =>
  RangeCalendar(h, {
    props: { ...shown, value: { start: at("2026-11-10"), end: at("2026-11-18") } },
    onEmit: { Picked: done, RequestedMonth: done },
    view: (range) => RangeCalendarContent(h, range),
  }),
);

const visit = drawn((h) =>
  Calendar(h, {
    props: { ...shown, value: null },
    onEmit: { Picked: done, RequestedMonth: done },
    view: (calendar) => CalendarContent(h, calendar),
  }),
);

// A calendar whose previous arrow is at the month of `min`.
const bounded = (disabled: boolean) =>
  drawn((h) =>
    RangeCalendar(h, {
      props: { ...shown, value: null, min: at("2026-11-08"), disabled },
      onEmit: { Picked: done, RequestedMonth: done },
      view: (range) => RangeCalendarContent(h, range),
    }),
  );

const days = (all: ReadonlyArray<Rendered>) =>
  all.filter((element) => element.tag === "button" && element.ancestors[0]?.tag === "td");

// The declarations of an element's rules whose condition is exactly these states, in any order.
const declaredWhile = (element: Rendered, states: ReadonlyArray<string>) =>
  rules(element)
    .filter(
      ({ when }) =>
        when.startsWith(":where(") &&
        states.every((state) => when.includes(state)) &&
        when.length === ":where()".length + states.join("").length,
    )
    .flatMap(({ declares }) => declares);

describe("RangeCalendar", () => {
  it.effect("draws a calendar's month, its days with the band's look in place of a day's", () =>
    Effect.gen(function* () {
      const all = yield* stay;
      const [first] = days(all);
      const [single] = days(yield* visit);

      if (first === undefined || single === undefined) throw new Error("A month has no day.");

      expect(days(all)).toHaveLength(42);
      expect(withAttribute(all, "role", "grid").attributes.get("aria-multiselectable")).toBe(
        "true",
      );
      expect(days(all).every((day) => day.classes.join(" ") === first.classes.join(" "))).toBe(
        true,
      );
      // The band replaces a single day's fill, color and corners, and nothing else of it.
      expect(first.classes).not.toEqual(single.classes);
      expect(valueOf(first, "block-size")).toBe(valueOf(single, "block-size"));
      expect(valueOf(first, "block-size")).toBeDefined();
      expect(valueOf(single, "border-radius")).toBeDefined();
      expect(valueOf(first, "border-radius")).toBeUndefined();
      expect(valueOf(first, "border-start-start-radius")).toBe(valueOf(single, "border-radius"));
    }),
  );

  it.effect("marks the range's ends and the days between them, where the band reads them", () =>
    Effect.gen(function* () {
      const all = yield* stay;
      const day = (name: string) => withAttribute(all, "aria-label", name);
      const start = day("Tuesday, 10 November 2026");
      const middle = day("Saturday, 14 November 2026");
      const end = day("Wednesday, 18 November 2026");
      const outside = day("Thursday, 19 November 2026");

      const marks = (element: Rendered) =>
        ["data-in-range", "data-range-start", "data-range-end"].filter((name) =>
          element.attributes.has(name),
        );

      expect(marks(start)).toEqual(["data-in-range", "data-range-start"]);
      expect(marks(middle)).toEqual(["data-in-range"]);
      expect(marks(end)).toEqual(["data-in-range", "data-range-end"]);
      expect(marks(outside)).toEqual([]);
      // A screen reader hears the nine days of the value as selected.
      expect(
        all.filter((element) => element.attributes.get("aria-selected") === "true"),
      ).toHaveLength(9);

      // The band runs square through the range, and round only at its two ends: a day's start
      // corners are square unless it starts the range, and its end corners unless it ends it.
      expect(declaredWhile(middle, [":not([data-range-start])", "[data-in-range]"])).toEqual(
        expect.arrayContaining(["border-start-start-radius:0", "border-end-start-radius:0"]),
      );
      expect(declaredWhile(middle, [":not([data-range-end])", "[data-in-range]"])).toEqual(
        expect.arrayContaining(["border-start-end-radius:0", "border-end-end-radius:0"]),
      );

      // The ends are filled as a picked day is, and the days between them more faintly.
      const filled = declaredWhile(middle, ["[data-in-range]", "[data-range-start]"]).filter(
        (declaration) => declaration.startsWith("background-color:"),
      );

      const faint = declaredWhile(middle, ["[data-in-range]"]).filter((declaration) =>
        declaration.startsWith("background-color:"),
      );

      expect(filled).toHaveLength(1);
      expect(faint).toHaveLength(1);
      expect(filled).not.toEqual(faint);
    }),
  );

  it.effect("keeps an arrow at a bound out of the tab order while the calendar is disabled", () =>
    Effect.gen(function* () {
      const previous = (all: ReadonlyArray<Rendered>) =>
        withAttribute(all, "aria-label", "Previous month").attributes;

      const enabled = previous(yield* bounded(false));
      const disabled = previous(yield* bounded(true));

      expect([enabled.has("disabled"), enabled.get("aria-disabled")]).toEqual([false, "true"]);
      expect([disabled.has("disabled"), disabled.has("aria-disabled")]).toEqual([true, false]);
    }),
  );
});
