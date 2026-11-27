// Runs in Chromium: the themed Calendar's layout, and its days by the state @effect/ui-kit gives
// each.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Booking } from "../app/booking.ts";
import { colorOf, container, isClear, media } from "./page.ts";

const day = (name: string) => page.getByRole("button", { name }).element();

// size.control: 32px under a mouse, 44px under a finger.
const control = matchMedia("(pointer: coarse)").matches ? 44 : 32;

it.live("lays the month between the arrows, over seven columns of days", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Booking, { disabled: false }, root);

    const heading = page.getByRole("heading", { name: "November 2026" }).element();
    const previous = day("Previous month").getBoundingClientRect();
    const next = day("Next month").getBoundingClientRect();
    const title = heading.getBoundingClientRect();
    const grid = page.getByRole("grid").element().getBoundingClientRect();

    expect(Math.round(grid.width)).toBe(7 * control);
    // One row: the arrows at the grid's two edges, the month centred between them.
    expect(Math.round(previous.left)).toBe(Math.round(grid.left));
    expect(Math.round(next.right)).toBe(Math.round(grid.right));
    expect(title.left + title.width / 2).toBeCloseTo(grid.left + grid.width / 2, 0);
    expect(title.top + title.height / 2).toBeCloseTo(previous.top + previous.height / 2, 0);
    expect(grid.top).toBeGreaterThanOrEqual(previous.bottom);

    // Every day is a seventh of the grid wide and one control tall.
    const widths = new Set(
      [...root.querySelectorAll("td > button")].map((button) => {
        const box = button.getBoundingClientRect();

        return `${Math.round(box.width)} ${Math.round(box.height)}`;
      }),
    );

    expect([...widths]).toEqual([`${control} ${control}`]);
  }),
);

it.live("marks today, the days of other months, and the days that cannot be picked", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Booking, { disabled: false }, yield* container());

    const ordinary = getComputedStyle(day("Wednesday, 25 November 2026"));
    const today = getComputedStyle(day("Thursday, 26 November 2026"));
    const outside = getComputedStyle(day("Tuesday, 1 December 2026"));
    const unavailable = getComputedStyle(day("Sunday, 8 November 2026"));
    const disabled = getComputedStyle(day("Monday, 2 November 2026"));

    expect(isClear(ordinary.backgroundColor)).toBe(true);
    expect(ordinary.textDecorationLine).toBe("none");
    expect(ordinary.opacity).toBe("1");

    // Today is filled, in a heavier weight.
    expect(isClear(today.backgroundColor)).toBe(false);
    expect(Number(today.fontWeight)).toBeGreaterThan(Number(ordinary.fontWeight));

    // A day the app rules out is struck through and keeps its focus; one out of bounds is dimmed.
    expect(unavailable.textDecorationLine).toBe("line-through");
    expect(unavailable.cursor).toBe("not-allowed");
    expect(disabled.opacity).toBe("0.5");
    // Forced colors flatten the dimming, so there a disabled day is struck through too.
    expect(disabled.textDecorationLine).toBe(media.forcedColors ? "line-through" : "none");

    // Forced colors draw every day in the system's text color.
    if (!media.forcedColors) {
      expect(outside.color).not.toBe(ordinary.color);
      expect(unavailable.color).toBe(outside.color);
    }
  }),
);

it.live("fills the selected day with the accent", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Booking, { disabled: false }, yield* container());

    const picked = day("Thursday, 12 November 2026");

    expect(isClear(getComputedStyle(picked).backgroundColor)).toBe(true);

    yield* Effect.promise(() => page.elementLocator(picked).click());
    yield* Effect.promise(() =>
      expect.poll(() => getComputedStyle(picked).backgroundColor).toBe(colorOf("accent")),
    );
    expect(getComputedStyle(picked).color).not.toBe(colorOf("accent"));
  }),
);

// The element around the header and the grid.
const frame = () => page.getByRole("grid").element().parentElement ?? document.body;

it.live("dims an arrow with no month to go to", () =>
  Effect.gen(function* () {
    // No day before the 3rd can be picked, so October cannot be shown.
    yield* BrowserHost.mountEffect(Booking, { disabled: false }, yield* container());

    expect(getComputedStyle(day("Previous month")).opacity).toBe("0.5");
    expect(getComputedStyle(day("Next month")).opacity).toBe("1");
    expect(getComputedStyle(frame()).opacity).toBe("1");
  }),
);

it.live("dims a disabled calendar", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Booking, { disabled: true }, yield* container());

    expect(getComputedStyle(frame()).opacity).toBe("0.5");
  }),
);
