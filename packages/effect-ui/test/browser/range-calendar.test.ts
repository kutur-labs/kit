// Runs in Chromium: the RangeCalendar as the browser computes it: a band from the range's first
// day to its last, square through it and round at its ends, picked with the pointer and the keys.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Stay } from "../app/stay.ts";
import {
  colorOf,
  container,
  eventually,
  focusByKeyboard,
  isClear,
  media,
  pairFillOf,
} from "./page.ts";

type Props = typeof Stay.props.Type;

const day = (name: string) => page.getByRole("button", { name, exact: true }).element();

const output = (root: Element) => root.querySelector("output")?.textContent;

const mounted = (props: Props) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Stay, props, root);

    return root;
  });

const range = { start: "2026-11-10", end: "2026-11-18" };

it.live("fills the ends in the tone and the band between them, square through the range", () =>
  Effect.gen(function* () {
    yield* mounted({ value: range });

    const start = getComputedStyle(day("Tuesday, 10 November 2026"));
    const middle = getComputedStyle(day("Saturday, 14 November 2026"));
    const end = getComputedStyle(day("Wednesday, 18 November 2026"));
    const outside = getComputedStyle(day("Thursday, 19 November 2026"));

    // Forced colors keep the fills, in the selection's system color.
    expect(start.backgroundColor).toBe(pairFillOf("accent"));
    expect(end.backgroundColor).toBe(pairFillOf("accent"));

    if (!media.forcedColors) expect(start.color).toBe(colorOf("onAccent"));
    expect(isClear(middle.backgroundColor)).toBe(false);

    // Under forced colors, which keep the days' own colors, the band is the selection too: a
    // faint tint of it would be drawn over the user's colors, and no other system color is a
    // fill apart from the page's in every palette (Chromium's ButtonFace is its Canvas). The
    // ends keep their round corners.
    if (media.forcedColors) {
      expect(middle.backgroundColor).toBe(start.backgroundColor);
      expect(middle.color).toBe(start.color);
    } else {
      expect(middle.backgroundColor).not.toBe(start.backgroundColor);
    }

    // Under forced colors a day out of the range is its Forced.pair("canvas"): Canvas.
    expect(isClear(outside.backgroundColor)).toBe(!media.forcedColors);
    // Round only on the side that faces out of the band.
    expect(start.borderTopRightRadius).toBe("0px");
    expect(start.borderTopLeftRadius).not.toBe("0px");
    expect(middle.borderTopLeftRadius).toBe("0px");
    expect(middle.borderBottomRightRadius).toBe("0px");
    expect(end.borderTopLeftRadius).toBe("0px");
    expect(end.borderTopRightRadius).not.toBe("0px");
    // The band is continuous along a week.
    expect(day("Tuesday, 10 November 2026").getBoundingClientRect().right).toBe(
      day("Wednesday, 11 November 2026").getBoundingClientRect().left,
    );
  }),
);

it.live("picks another range with two presses, a backwards one in order", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ value: range });

    yield* Effect.promise(() => page.elementLocator(day("Friday, 20 November 2026")).click());
    // The first press picks nothing yet, and the band of the value stays faint.
    expect(output(root)).toBe("2026-11-10 to 2026-11-18");
    yield* Effect.promise(() => page.elementLocator(day("Thursday, 12 November 2026")).click());
    yield* eventually(() => output(root), "2026-11-12 to 2026-11-20");

    // A day pressed twice is a range of one day, round all the way.
    yield* Effect.promise(() => page.elementLocator(day("Monday, 23 November 2026")).click());
    yield* Effect.promise(() => page.elementLocator(day("Monday, 23 November 2026")).click());
    yield* eventually(() => output(root), "2026-11-23 to 2026-11-23");

    const single = getComputedStyle(day("Monday, 23 November 2026"));

    expect(single.borderTopLeftRadius).not.toBe("0px");
    expect(single.borderTopRightRadius).not.toBe("0px");
  }),
);

it.live("picks from the keyboard: the arrow keys move between the days, Enter presses one", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ value: range });

    yield* focusByKeyboard(day("Tuesday, 10 November 2026"));
    yield* Effect.promise(() => userEvent.keyboard("{ArrowLeft}"));
    yield* eventually(() => document.activeElement === day("Monday, 9 November 2026"), true);
    yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
    yield* Effect.promise(() => userEvent.keyboard("{ArrowDown}"));
    yield* eventually(() => document.activeElement === day("Monday, 16 November 2026"), true);
    // The band follows the keyboard while the range is picked.
    yield* eventually(() => day("Thursday, 12 November 2026").hasAttribute("data-in-range"), true);
    yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
    yield* eventually(() => output(root), "2026-11-09 to 2026-11-16");
  }),
);

it.live("takes no press before min, and shows a read-only range without picking", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ value: null, min: "2026-11-25" });

    expect(day("Tuesday, 24 November 2026")).toBeDisabled();
    // A disabled button takes no click, so the event is sent to it as a script would.
    day("Tuesday, 24 November 2026").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    yield* Effect.promise(() => page.elementLocator(day("Friday, 27 November 2026")).click());
    yield* Effect.promise(() => page.elementLocator(day("Monday, 30 November 2026")).click());
    yield* eventually(() => output(root), "2026-11-27 to 2026-11-30");
    root.remove();

    const shown = yield* mounted({ value: range, readOnly: true });

    yield* Effect.promise(() => page.elementLocator(day("Tuesday, 3 November 2026")).click());
    yield* Effect.promise(() => page.elementLocator(day("Friday, 6 November 2026")).click());
    expect(output(shown)).toBe("2026-11-10 to 2026-11-18");
  }),
);
