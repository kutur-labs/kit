// Runs in Chromium: the themed RangeCalendar's band, which keys on the range @effect/ui-kit
// marks on each day. The parts around the days are the Calendar's, which
// test/browser/calendar.test.ts holds.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Stay } from "../app/stay.ts";
import { colorOf, container, isClear } from "./page.ts";

const day = (name: string) => page.getByRole("button", { name }).element();

// The radius of a day's four corners, as `start start`, `start end`, `end start`, `end end`
// relative to the reading direction, and whether each is round.
const corners = (element: Element, dir: "ltr" | "rtl") => {
  const style = getComputedStyle(element);
  const left = [style.borderTopLeftRadius, style.borderBottomLeftRadius];
  const right = [style.borderTopRightRadius, style.borderBottomRightRadius];
  const [start, end] = dir === "ltr" ? [left, right] : [right, left];

  return {
    start: start.every((radius) => radius !== "0px"),
    end: end.every((radius) => radius !== "0px"),
  };
};

for (const dir of ["ltr", "rtl"] as const) {
  it.live(`joins the days of the range in a band with the accent at its two ends, ${dir}`, () =>
    Effect.gen(function* () {
      const root = yield* container(dir);

      // The stay is the 10th to the 18th.
      yield* BrowserHost.mountEffect(Stay, {}, root);

      const first = day("Tuesday, 10 November 2026");
      const inside = day("Thursday, 12 November 2026");
      const last = day("Wednesday, 18 November 2026");
      const outside = day("Friday, 20 November 2026");

      expect(getComputedStyle(first).backgroundColor).toBe(colorOf("accent"));
      expect(getComputedStyle(last).backgroundColor).toBe(colorOf("accent"));
      expect(isClear(getComputedStyle(outside).backgroundColor)).toBe(true);
      // The band is filled, and under forced colors in the accent's system color as its ends are.
      expect(isClear(getComputedStyle(inside).backgroundColor)).toBe(false);

      // Square where a day meets the next one of the band, round where the band ends.
      expect(corners(first, dir)).toEqual({ start: true, end: false });
      expect(corners(inside, dir)).toEqual({ start: false, end: false });
      expect(corners(last, dir)).toEqual({ start: false, end: true });
      expect(corners(outside, dir)).toEqual({ start: true, end: true });
    }),
  );
}

it.live(
  "draws the range being picked beside the value, which keeps its band without the ends",
  () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Stay, {}, yield* container());

      const committed = day("Tuesday, 10 November 2026");
      const anchor = day("Tuesday, 24 November 2026");
      const between = day("Wednesday, 25 November 2026");
      const target = day("Friday, 27 November 2026");

      yield* Effect.promise(() => page.elementLocator(anchor).click());
      // Under the pointer still, the day pressed is a range of one day: both of its ends.
      yield* Effect.promise(() =>
        expect.poll(() => corners(anchor, "ltr")).toEqual({ start: true, end: true }),
      );
      expect(anchor.hasAttribute("data-range-end")).toBe(true);
      yield* Effect.promise(() => page.elementLocator(target).hover());

      yield* Effect.promise(() =>
        expect
          .poll(() => [anchor, target].map((element) => getComputedStyle(element).backgroundColor))
          .toEqual([colorOf("accent"), colorOf("accent")]),
      );
      expect(isClear(getComputedStyle(between).backgroundColor)).toBe(false);

      // The 10th is still the first day of the value, which @effect/ui-kit announces as selected:
      // it keeps a fill, and is no longer an end of the range that shows.
      expect(committed.hasAttribute("data-selected")).toBe(true);
      expect(isClear(getComputedStyle(committed).backgroundColor)).toBe(false);
      expect(corners(committed, "ltr")).toEqual({ start: false, end: false });
    }),
);
