// RangeCalendar on the server, with no browser: the month `RangeCalendarContent` draws, its days
// in the band's look, as the HTML an app's first paint has.

import { describe, expect, it } from "@effect/vitest";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { calendar, focus } from "../src/design/looks.ts";
import { Stay } from "./app/stay.ts";
import { Visit } from "./app/visit.ts";
import { elements, tokens, withAttribute, type Rendered } from "./html.ts";

const has = (element: Rendered | undefined, look: stylex.StyleXStyles) =>
  tokens(stylex.attrs(look)).every((token) => element?.classes.includes(token) === true);

const days = (all: ReadonlyArray<Rendered>) =>
  all.filter((element) => element.tag === "button" && element.ancestors[0]?.tag === "td");

const range = { start: "2026-11-10", end: "2026-11-18" };

describe("RangeCalendar", () => {
  it.effect("draws a calendar's month, its days in the band's look", () =>
    Effect.gen(function* () {
      const { html } = yield* HtmlServer.renderToHtml(Stay, { value: range });
      const all = elements(html);
      const single = elements((yield* HtmlServer.renderToHtml(Visit, { value: null })).html);
      const [first] = days(all);
      const [other] = days(single);

      expect(days(all)).toHaveLength(42);
      expect(withAttribute(all, "role", "grid").attributes.get("aria-multiselectable")).toBe(
        "true",
      );

      for (const element of days(all)) {
        expect(has(element, focus.ring) && has(element, calendar.rangeDay)).toBe(true);
        expect(has(element, calendar.rangeEnds)).toBe(true);
        expect(element.classes).toEqual(first?.classes);
      }

      // The band replaces a single day's fill and color.
      expect(first?.classes).not.toEqual(other?.classes);
    }),
  );

  it.effect("marks the range's ends and the days between them", () =>
    Effect.gen(function* () {
      const all = elements((yield* HtmlServer.renderToHtml(Stay, { value: range })).html);
      const day = (name: string) => withAttribute(all, "aria-label", name);
      const start = day("Tuesday, 10 November 2026");
      const middle = day("Saturday, 14 November 2026");
      const end = day("Wednesday, 18 November 2026");
      const outside = day("Thursday, 19 November 2026");

      expect(start.attributes.has("data-range-start")).toBe(true);
      expect(start.attributes.has("data-in-range")).toBe(true);
      expect(middle.attributes.has("data-in-range")).toBe(true);
      expect(middle.attributes.has("data-range-start")).toBe(false);
      expect(end.attributes.has("data-range-end")).toBe(true);
      expect(outside.attributes.has("data-in-range")).toBe(false);
      // A screen reader hears the nine days of the value as selected.
      expect(
        all.filter((element) => element.attributes.get("aria-selected") === "true"),
      ).toHaveLength(9);
    }),
  );
});
