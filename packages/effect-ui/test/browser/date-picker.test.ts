// Runs in Chromium: the DatePicker as the browser computes it: the trigger in the input's end
// cap, the calendar it opens and the popup's way in and out.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Trip } from "../app/trip.ts";
import { container, eventually, media, ringOf, focusByKeyboard, heightOf } from "./page.ts";

type Props = typeof Trip.props.Type;

const due = page.getByRole("textbox", { name: "Due date" });

const trigger = page.getByRole("button", { name: "Choose the due date" });

const output = (root: Element) => root.querySelector("output")?.textContent;

const mounted = (props: Partial<Props> = {}) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Trip, { back: null, due: null, open: false, ...props }, root);

    return root;
  });

const popup = (root: Element) => root.querySelector<HTMLElement>("[role=dialog]") ?? root;

const shows = (root: Element) =>
  eventually(() => root.querySelector("[popover]")?.matches(":popover-open"), true);

const hidden = (root: Element) =>
  eventually(() => root.querySelector("[popover]")?.matches(":popover-open"), false);

it.live("lies in a field's box as tall as an input, its trigger filling the end cap", () =>
  Effect.gen(function* () {
    yield* mounted();

    const input = due.element().getBoundingClientRect();
    const button = trigger.element().getBoundingClientRect();
    const height = heightOf("md");

    expect(input.height).toBe(height);
    expect(
      page.getByRole("textbox", { name: "Return" }).element().getBoundingClientRect().height,
    ).toBe(height);
    // Square, as tall as the field, flush with its end: the glyph is concentric with the corner.
    expect([button.width, button.height]).toEqual([height, height]);
    expect(button.right).toBe(input.right);
    expect(button.top).toBe(input.top);
    // The text ends a gap before it.
    expect(Number.parseFloat(getComputedStyle(due.element()).paddingRight)).toBeGreaterThan(
      height / 2,
    );
  }),
);

it.live("opens the calendar from the trigger, and a picked day closes it and fills the input", () =>
  Effect.gen(function* () {
    const root = yield* mounted();
    const before = JSON.stringify(due.element().getBoundingClientRect());

    yield* Effect.promise(() => trigger.click());
    yield* shows(root);
    expect(trigger.element().getAttribute("aria-expanded")).toBe("true");
    // The popup hangs under the input, a raised surface, and the input did not move.
    expect(popup(root).getBoundingClientRect().top).toBeGreaterThan(
      due.element().getBoundingClientRect().bottom,
    );
    expect(JSON.stringify(due.element().getBoundingClientRect())).toBe(before);

    if (!media.forcedColors) expect(getComputedStyle(popup(root)).boxShadow).not.toBe("none");

    yield* Effect.promise(() =>
      page.getByRole("button", { name: "Friday, 20 November 2026", exact: true }).click(),
    );
    yield* eventually(() => output(root), "2026-11-20");
    yield* hidden(root);
    expect(due.element()).toHaveValue("20/11/2026");
  }),
);

it.live("plays its entry, and fades out while its popover stays shown", () =>
  Effect.gen(function* () {
    const root = yield* mounted();

    yield* Effect.promise(() => trigger.click());
    yield* shows(root);
    expect(getComputedStyle(popup(root)).animationName).not.toBe("none");
    yield* eventually(() => getComputedStyle(popup(root)).opacity, "1");

    yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
    // The exit is the popup's: it fades, and scales too unless motion is reduced.
    yield* eventually(() => getComputedStyle(popup(root)).opacity, "0");
    expect(getComputedStyle(popup(root)).transitionProperty).toContain("opacity");
    yield* hidden(root);
    expect(document.activeElement).toBe(trigger.element());
  }),
);

it.live("offers no day before today, and closes with a press outside, picking nothing", () =>
  Effect.gen(function* () {
    const root = yield* mounted();

    yield* Effect.promise(() => trigger.click());
    yield* shows(root);
    expect(
      page.getByRole("button", { name: "Saturday, 7 November 2026", exact: true }).element(),
    ).toBeDisabled();
    expect(
      page.getByRole("button", { name: "Previous month" }).element().getAttribute("aria-disabled"),
    ).toBe("true");

    yield* Effect.promise(() => page.getByRole("textbox", { name: "Return" }).click());
    yield* hidden(root);
    expect(output(root)).toBe("No due date");
  }),
);

it.live("rings the trigger inside the cap under the keyboard", () =>
  Effect.gen(function* () {
    yield* mounted();
    yield* focusByKeyboard(trigger.element());
    expect(ringOf(trigger.element())).toBe("inside");
  }),
);

it.live("disables and dims the input and the trigger of a disabled picker", () =>
  Effect.gen(function* () {
    yield* mounted({ disabled: true, due: "2026-11-02" });

    expect(due.element()).toBeDisabled();
    expect(due.element()).toHaveValue("02/11/2026");
    expect(trigger.element()).toBeDisabled();
    expect(getComputedStyle(due.element()).opacity).toBe("0.5");
    expect(getComputedStyle(trigger.element()).opacity).toBe("0.5");
  }),
);
