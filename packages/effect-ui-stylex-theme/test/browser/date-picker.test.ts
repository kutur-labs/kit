// Runs in Chromium: the themed DatePicker's input and trigger by their state, its popup's fade,
// which has no transition status to key on, and the Calendar look inside it.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Trip } from "../app/trip.ts";
import { colorOf, container, media, raised, surfaceOf, transitions } from "./page.ts";
import { animations } from "./popup.ts";

const input = page.getByRole("textbox", { name: "Departure" });

const trigger = page.getByRole("button", { name: "Choose the departure date" });

// size.control: 32px under a mouse, 44px under a finger.
const coarse = matchMedia("(pointer: coarse)").matches;

const control = coarse ? 44 : 32;

// The positioner is the popover, and the popup the one element in it.
const positionerOf = (root: Element) => root.querySelector("[popover]");

const popupOf = (root: Element) => positionerOf(root)?.firstElementChild;

const shows = (root: Element) => positionerOf(root)?.matches(":popover-open") ?? false;

const open = (root: Element) =>
  Effect.gen(function* () {
    yield* Effect.promise(() => trigger.click());
    // At rest: the popover shows and the popup's entry has played.
    yield* Effect.promise(() =>
      expect
        .poll(() => {
          const { opacity, scale } = getComputedStyle(popupOf(root) ?? root);

          return `${shows(root)} ${opacity} ${scale}`;
        })
        .toBe("true 1 none"),
    );
  });

it.live("draws a field with a square button beside it", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Trip, { locked: false, disabled: false }, yield* container());

    const field = getComputedStyle(input.element());
    const button = trigger.element().getBoundingClientRect();

    expect(Math.round(input.element().getBoundingClientRect().height)).toBe(control);
    expect(field.borderTopWidth).toBe("1px");
    expect(field.opacity).toBe("1");
    expect([Math.round(button.width), Math.round(button.height)]).toEqual([control, control]);
    expect(getComputedStyle(trigger.element()).opacity).toBe("1");
  }),
);

it.live("dims the field and the button of a disabled picker", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Trip, { locked: false, disabled: true }, yield* container());

    expect(getComputedStyle(input.element()).opacity).toBe("0.5");
    expect(getComputedStyle(trigger.element()).opacity).toBe("0.5");
    expect(getComputedStyle(trigger.element()).pointerEvents).toBe("none");
  }),
);

it.live("fades the popup in, and out while the positioner stays shown", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const entered = yield* animations;
    const { drain } = yield* transitions;

    yield* BrowserHost.mountEffect(Trip, { locked: false, disabled: false }, root);
    yield* open(root);

    const popup = popupOf(root);
    const positioner = positionerOf(root);

    // The entry is an animation over motion.fast, in milliseconds as the browser reports it, and
    // the exit a transition over motion.instant. Under reduced motion the popup still fades and
    // no longer scales.
    expect(entered.drain()(popup)).toEqual(
      media.reducedMotion ? ["opacity 150"] : ["opacity 150", "scale 150"],
    );
    expect(surfaceOf(popup ?? root)).toEqual(raised());
    drain();

    yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
    yield* Effect.promise(() => expect.poll(() => shows(root)).toBe(false));
    // The exit has ended: the positioner, which stayed for it, is gone.
    yield* Effect.promise(() =>
      expect.poll(() => getComputedStyle(positioner ?? root).display).toBe("none"),
    );

    const left = drain();

    expect(left(popup)).toEqual(
      media.reducedMotion ? ["opacity 0.1s"] : ["opacity 0.1s", "scale 0.1s"],
    );
    // The browser hides a closed popover at once. The positioner outlasts that by the popup's
    // exit, or the popup would be gone before it could fade.
    expect(left(positioner)).toEqual(["display 0.1s", "overlay 0.1s"]);
  }),
);

it.live("holds the Calendar look in a popup that fits a 320px screen", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Trip, { locked: false, disabled: false }, root);
    yield* open(root);

    const popup = popupOf(root) ?? root;
    const grid = page.getByRole("grid").element();

    expect(Math.round(grid.getBoundingClientRect().width)).toBe(7 * control);
    // space.xs around seven days under a mouse. Under a finger, 1px beside seven 44px days.
    expect(popup.clientWidth).toBe(7 * control + (coarse ? 2 : 8));
    expect(popup.getBoundingClientRect().right).toBeLessThanOrEqual(innerWidth);

    const picked = page.getByRole("button", { name: "Thursday, 12 November 2026" }).element();

    yield* Effect.promise(() => page.elementLocator(picked).click());
    yield* Effect.promise(() =>
      expect.poll(() => getComputedStyle(picked).backgroundColor).toBe(colorOf("accent")),
    );
  }),
);
