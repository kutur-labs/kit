// Calendar on the server, with no browser: the months `CalendarContent` draws, as the HTML an
// app's first paint has. A day's state is on its attributes, which effect/ui/kit writes and its
// look reads, so every day has the same classes.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { calendar, focus, tones } from "../src/design/looks.ts";
import { Visit } from "./app/visit.ts";
import { elements, tokens, withAttribute, withText, type Rendered } from "./html.ts";

type Props = typeof Visit.props.Type;

const page = (props: Props) =>
  Effect.map(HtmlServer.renderToHtml(Visit, props), ({ html }) => elements(html));

const has = (element: Rendered | undefined, look: stylex.StyleXStyles) =>
  tokens(stylex.attrs(look)).every((token) => element?.classes.includes(token) === true);

const day = (all: ReadonlyArray<Rendered>, name: string) => withAttribute(all, "aria-label", name);

const days = (all: ReadonlyArray<Rendered>) =>
  all.filter((element) => element.tag === "button" && element.ancestors[0]?.tag === "td");

describe("Calendar", () => {
  it.effect("draws the month between its arrows over the grid, every element in a look", () =>
    Effect.gen(function* () {
      const all = yield* page({ value: "2026-11-13" });
      const grid = withAttribute(all, "role", "grid");
      const month = grid.ancestors[0];
      const root = month?.ancestors[0];
      const heading = withText(all, "November 2026");
      const previous = day(all, "Previous month");
      const next = day(all, "Next month");

      expect(heading.tag).toBe("h2");
      expect(heading.ancestors[0]).toBe(month);
      expect(previous.ancestors[0]).toBe(month);
      expect(next.ancestors[0]).toBe(month);
      expect(has(month, calendar.month)).toBe(true);
      expect(has(root, calendar.root)).toBe(true);

      const named = all.filter((element) => element.tag === "th");
      const cells = all.filter((element) => element.tag === "td");

      expect(named.map((element) => element.text)).toEqual([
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

      for (const element of [root, month, heading, previous, next, grid, ...named, ...cells]) {
        expect(element?.classes, element?.tag).not.toEqual([]);
      }

      // Each arrow holds its glyph in a box that turns it over on a right-to-left page.
      for (const arrow of [previous, next]) {
        const [box] = all.filter((element) => element.ancestors[0] === arrow);

        expect(has(box, calendar.arrow)).toBe(true);
        expect(all.some((element) => element.tag === "svg" && element.ancestors[0] === box)).toBe(
          true,
        );
      }
    }),
  );

  it.effect("draws every day in one look, which reads the state effect/ui/kit writes", () =>
    Effect.gen(function* () {
      const all = yield* page({ value: "2026-11-13", closed: true });
      const picked = day(all, "Friday, 13 November 2026");
      const today = day(all, "Sunday, 8 November 2026");
      const before = day(all, "Monday, 26 October 2026");
      const plain = day(all, "Thursday, 12 November 2026");

      for (const element of days(all)) {
        expect(has(element, focus.ring) && has(element, calendar.day), element.text).toBe(true);
        expect(element.classes).toEqual(plain.classes);
      }

      expect(picked.attributes.has("data-selected")).toBe(true);
      expect(today.attributes.has("data-today")).toBe(true);
      // Sundays are closed on this page: they keep their place, and a screen reader hears why.
      expect(today.attributes.has("data-unavailable")).toBe(true);
      expect(today.attributes.get("aria-disabled")).toBe("true");
      expect(before.attributes.has("data-outside-month")).toBe(true);
      expect(plain.attributes.has("data-selected")).toBe(false);
    }),
  );

  it.effect("disables the days past its bounds, and every day of a disabled calendar", () =>
    Effect.gen(function* () {
      const bounded = yield* page({ value: null, min: "2026-11-08", max: "2026-12-18" });
      const disabled = yield* page({ value: "2026-11-20", disabled: true });

      expect(day(bounded, "Saturday, 7 November 2026").attributes.has("disabled")).toBe(true);
      expect(day(bounded, "Sunday, 8 November 2026").attributes.has("disabled")).toBe(false);
      expect(day(bounded, "Previous month").attributes.has("disabled")).toBe(true);
      expect(days(disabled).every((element) => element.attributes.has("disabled"))).toBe(true);
    }),
  );

  it.effect("fills a picked day in the tone it is given, and the accent else", () =>
    Effect.gen(function* () {
      const root = (all: ReadonlyArray<Rendered>) =>
        withAttribute(all, "role", "grid").ancestors[1];

      const plain = root(yield* page({ value: "2026-11-13" }));
      const neutral = root(yield* page({ value: "2026-11-13", tone: "neutral" }));

      expect(has(plain, tones.accent)).toBe(true);
      expect(has(neutral, tones.neutral)).toBe(true);
      expect(has(neutral, tones.accent)).toBe(false);
    }),
  );

  it.effect(
    "draws each month it shows under its heading, between the arrows of the first and last",
    () =>
      Effect.gen(function* () {
        const all = yield* page({ value: "2026-11-13", months: 2 });
        const grids = all.filter((element) => element.attributes.get("role") === "grid");
        const months = grids.map((grid) => grid.ancestors[0]);
        const [november, december] = months;

        expect(grids).toHaveLength(2);
        expect(months[0]?.ancestors[0]).toBe(months[1]?.ancestors[0]);
        expect(has(months[0]?.ancestors[0], calendar.root)).toBe(true);
        expect(months.every((month) => has(month, calendar.month))).toBe(true);
        expect(withText(all, "November 2026").ancestors[0]).toBe(november);
        expect(withText(all, "December 2026").ancestors[0]).toBe(december);
        expect(day(all, "Previous month").ancestors[0]).toBe(november);
        expect(day(all, "Next month").ancestors[0]).toBe(december);

        // December 1st in November's grid is a copy of the one December's grid shows: disabled.
        const firsts = all.filter(
          (element) => element.attributes.get("aria-label") === "Tuesday, 1 December 2026",
        );

        expect(firsts.map((element) => element.attributes.has("disabled"))).toEqual([true, false]);
      }),
  );
});
