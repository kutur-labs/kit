// Runs in Chromium: the Calendar as the browser computes it: a day's look by the state
// effect/ui/kit writes on it, the keyboard, the bounds and the geometry it shares with every
// control: a day and an arrow are as tall as a control of the size around them.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Visit } from "../app/visit.ts";
import {
  colorOf,
  container,
  eventually,
  focusByKeyboard,
  heightOf,
  htmlElement,
  isClear,
  media,
  pairFillOf,
  pairTextOf,
  ringOf,
} from "./page.ts";

type Props = typeof Visit.props.Type;

const day = (name: string) => page.getByRole("button", { name, exact: true }).element();

const output = (root: Element) => root.querySelector("output")?.textContent;

const mounted = (props: Props) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Visit, props, root);

    return root;
  });

it.live("picks the day that is pressed, and fills it in the tone with its label on it", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ value: "2026-11-13" });
    const picked = day("Friday, 13 November 2026");
    const other = day("Friday, 20 November 2026");

    // Under forced colors a picked day is its Forced.pair: Highlight, with HighlightText on it.
    expect(getComputedStyle(picked).backgroundColor).toBe(pairFillOf("accent"));
    expect(getComputedStyle(picked).color).toBe(pairTextOf("onAccent"));
    // Under forced colors a day at rest is its Forced.pair("canvas"): Canvas.
    expect(isClear(getComputedStyle(other).backgroundColor)).toBe(!media.forcedColors);

    yield* Effect.promise(() => page.elementLocator(other).click());
    yield* eventually(() => output(root), "2026-11-20");
    yield* eventually(() => day("Friday, 20 November 2026").hasAttribute("data-selected"), true);
    expect(getComputedStyle(day("Friday, 20 November 2026")).color).toBe(pairTextOf("onAccent"));
    expect(isClear(getComputedStyle(day("Friday, 13 November 2026")).backgroundColor)).toBe(
      !media.forcedColors,
    );
  }),
);

it.live("sets today by its weight and a dot, and mutes the days of other months", () =>
  Effect.gen(function* () {
    yield* mounted({ value: null });

    const today = getComputedStyle(day("Sunday, 8 November 2026"));
    const plain = getComputedStyle(day("Monday, 9 November 2026"));

    expect(Number(today.fontWeight)).toBeGreaterThan(Number(plain.fontWeight));
    // The dot is an element of its own under the number, in the day's color.
    expect(getComputedStyle(day("Sunday, 8 November 2026"), "::after").display).toBe("block");
    expect(getComputedStyle(day("Monday, 9 November 2026"), "::after").display).toBe("none");
    expect(today.backgroundImage).toBe("none");
    // Under forced colors a day at rest is its Forced.pair("canvas"): Canvas.
    expect(isClear(today.backgroundColor)).toBe(!media.forcedColors);
    expect(plain.color).toBe(colorOf("fg"));

    if (!media.forcedColors) {
      expect(getComputedStyle(day("Monday, 26 October 2026")).color).toBe(colorOf("fgMuted"));
    }
  }),
);

it.live("moves between the days with the arrow keys, ringed, and picks with Enter", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ value: "2026-11-13" });

    yield* focusByKeyboard(day("Friday, 13 November 2026"));
    yield* Effect.promise(() => userEvent.keyboard("{ArrowRight}"));
    yield* eventually(() => document.activeElement === day("Saturday, 14 November 2026"), true);
    yield* Effect.promise(() => userEvent.keyboard("{ArrowDown}"));
    yield* eventually(() => document.activeElement === day("Saturday, 21 November 2026"), true);
    expect(ringOf(day("Saturday, 21 November 2026"))).toBe("outside");
    // The ring stands over the days beside it.
    expect(getComputedStyle(day("Saturday, 21 November 2026")).zIndex).toBe("1");
    // Focus alone picks nothing.
    expect(output(root)).toBe("2026-11-13");

    yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
    yield* eventually(() => output(root), "2026-11-21");
  }),
);

it.live("turns the month with the arrows, which are quiet square buttons", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ value: "2026-11-13" });
    const next = page.getByRole("button", { name: "Next month" });
    const heading = () => root.querySelector("h2")?.textContent;

    expect(heading()).toBe("November 2026");

    const box = next.element().getBoundingClientRect();

    expect(box.width).toBe(box.height);
    expect(isClear(getComputedStyle(next.element()).backgroundColor)).toBe(true);

    yield* Effect.promise(() => next.click());
    yield* eventually(heading, "December 2026");
    yield* Effect.promise(() => page.getByRole("button", { name: "Previous month" }).click());
    yield* eventually(heading, "November 2026");
  }),
);

it.live("dims and disables the days past its bounds and the arrow at a bound's month", () =>
  Effect.gen(function* () {
    const root = yield* mounted({
      value: null,
      min: "2026-11-08",
      max: "2026-12-18",
      closed: true,
    });

    const before = day("Saturday, 7 November 2026");
    const previous = page.getByRole("button", { name: "Previous month" }).element();

    expect(before).toBeDisabled();
    expect(getComputedStyle(before).opacity).toBe("0.5");
    // The arrow stays focusable: test/browser/keep-focus.test.ts holds why.
    expect(previous.getAttribute("aria-disabled")).toBe("true");
    expect(getComputedStyle(previous).opacity).toBe("0.5");
    expect(getComputedStyle(previous).pointerEvents).toBe("none");
    expect(
      getComputedStyle(page.getByRole("button", { name: "Next month" }).element()).opacity,
    ).toBe("1");

    // A closed Sunday keeps its place for the arrow keys, struck through, and picks nothing.
    const sunday = day("Sunday, 15 November 2026");

    expect(sunday.getAttribute("aria-disabled")).toBe("true");
    expect(getComputedStyle(sunday).textDecorationLine).toBe("line-through");
    // A press on it, sent as a script would.
    sunday.dispatchEvent(new MouseEvent("click", { bubbles: true }));
    yield* Effect.promise(() => page.elementLocator(day("Monday, 16 November 2026")).click());
    yield* eventually(() => output(root), "2026-11-16");
  }),
);

it.live("rings a bound's arrow under the keyboard, and does not dim the ring", () =>
  Effect.gen(function* () {
    yield* mounted({ value: null, min: "2026-11-08" });

    const previous = htmlElement(page.getByRole("button", { name: "Previous month" }));

    yield* focusByKeyboard(previous);
    expect(ringOf(previous)).toBe("outside");
    expect(getComputedStyle(previous).opacity).toBe("1");
  }),
);

it.live("disables every day and both arrows of a disabled calendar, and keeps its date", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ value: "2026-11-20", disabled: true });
    const buttons = [...root.querySelectorAll("button")];

    expect(buttons).toHaveLength(44);
    expect(buttons.every((button) => button.disabled)).toBe(true);
    expect(day("Friday, 20 November 2026").hasAttribute("data-selected")).toBe(true);
  }),
);

it.live("draws days and arrows as tall as a control of the size around them", () =>
  Effect.gen(function* () {
    for (const size of ["sm", "md", "lg"] as const) {
      const root = yield* mounted({ value: null, size });
      const expected = heightOf(size);
      const grid = root.querySelector("table")?.getBoundingClientRect();

      expect(day("Monday, 9 November 2026").getBoundingClientRect().height).toBe(expected);
      expect(root.querySelector('[aria-label="Next month"]')?.getBoundingClientRect().height).toBe(
        expected,
      );
      // Seven days wide.
      expect(grid?.width).toBe(7 * expected);
      root.remove();
    }
  }),
);

it.live("fills a picked day in the text color with the neutral tone", () =>
  Effect.gen(function* () {
    yield* mounted({ value: "2026-11-13", tone: "neutral" });

    expect(getComputedStyle(day("Friday, 13 November 2026")).backgroundColor).toBe(
      pairFillOf("fg"),
    );
  }),
);
