// Runs in Chromium: the themed DateField's input, a text field whose look keys on the state
// @effect/ui-kit gives it.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Trip } from "../app/trip.ts";
import { container, isClear, media } from "./page.ts";

const input = page.getByRole("textbox", { name: "Return" });

// size.control: 32px under a mouse, 44px under a finger.
const control = matchMedia("(pointer: coarse)").matches ? 44 : 32;

it.live("draws the input as a field that fills what holds it, on a hairline", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Trip, { locked: false, disabled: false }, yield* container());

    const element = input.element();
    const style = getComputedStyle(element);
    const box = element.getBoundingClientRect();

    // The label that holds it is 14rem wide at most.
    expect(Math.round(box.width)).toBe(
      Math.round(element.closest("label")?.getBoundingClientRect().width ?? 0),
    );
    expect(Math.round(box.height)).toBe(control);
    expect(style.borderTopWidth).toBe("1px");
    expect(isClear(style.borderTopColor)).toBe(false);
    expect(isClear(style.backgroundColor)).toBe(false);
    expect(style.opacity).toBe("1");
    expect(style.cursor).toBe("text");
  }),
);

it.live("draws a read-only input as a well, with no edge and no text cursor", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Trip, { locked: true, disabled: false }, yield* container());

    const style = getComputedStyle(input.element());

    // Forced colors draw a transparent border in the system's color, so the well keeps an edge.
    expect(isClear(style.borderTopColor)).toBe(!media.forcedColors);
    expect(style.cursor).toBe("default");
  }),
);

it.live("dims a disabled input", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Trip, { locked: false, disabled: true }, yield* container());

    const style = getComputedStyle(input.element());

    expect(style.opacity).toBe("0.5");
    expect(style.cursor).toBe("not-allowed");
  }),
);
