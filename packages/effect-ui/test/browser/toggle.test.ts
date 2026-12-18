// Runs in Chromium: Toggle and ToggleGroup as the browser computes them: a toggle as tall as a
// button, its pressed look, and a well of segments concentric with it, its keys and its ring.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Preferences } from "../app/preferences.ts";
import {
  container,
  cornerOf,
  eventually,
  focusByKeyboard,
  media,
  ringOf,
  settle,
  systemColor,
  heightOf,
  radiusOf,
} from "./page.ts";

type Props = typeof Preferences.props.Type;

const mounted = (props: Props = {}) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Preferences, props, root);

    return root;
  });

const bold = () => page.getByRole("button", { name: "Bold" }).element();

const well = () => page.getByRole("group", { name: "Alignment" }).element();

const segment = (name: string) =>
  page.getByRole("group", { name: "Alignment" }).getByRole("button", { name }).element();

const height = heightOf("md");

// Under a finger the segments fill the well, each a 44px target.
const inset = media.coarse ? 0 : 4;

it.live("draws a toggle as tall as a control, with a fill of its own while pressed", () =>
  Effect.gen(function* () {
    yield* mounted();

    expect(bold().getBoundingClientRect().height).toBe(height);
    expect(bold().getAttribute("aria-pressed")).toBe("true");

    const pressedFill = getComputedStyle(bold()).backgroundColor;

    yield* Effect.promise(() => page.elementLocator(bold()).click());
    yield* eventually(() => bold().getAttribute("aria-pressed"), "false");
    yield* Effect.promise(() => userEvent.unhover(bold()));
    yield* settle;
    expect(getComputedStyle(bold()).backgroundColor).not.toBe(pressedFill);

    // Forced colors drop tints: the pressed look is the system's selection there.
    if (media.forcedColors) expect(pressedFill).toBe(systemColor("Highlight"));
  }),
);

it.live("draws the group as a well a control tall, its segments inside it and concentric", () =>
  Effect.gen(function* () {
    yield* mounted();

    const box = well().getBoundingClientRect();
    const left = segment("Left").getBoundingClientRect();

    expect(box.height).toBe(height);
    expect([left.left - box.left, left.top - box.top, left.height]).toEqual([
      inset,
      inset,
      height - 2 * inset,
    ]);
    // The control's corner less the inset.
    expect(getComputedStyle(segment("Left")).borderTopLeftRadius).toBe(
      Math.max(0, Number.parseFloat(getComputedStyle(well()).borderTopLeftRadius) - inset) + "px",
    );
    expect(getComputedStyle(well()).borderTopLeftRadius).toBe(cornerOf(radiusOf("md")));
    expect(getComputedStyle(well()).borderTopWidth).toBe("0px");
  }),
);

it.live("raises the pressed segment, and moves with the arrow keys without pressing", () =>
  Effect.gen(function* () {
    yield* mounted();

    const raised = getComputedStyle(segment("Left")).backgroundColor;

    expect(raised).not.toBe(getComputedStyle(segment("Centre")).backgroundColor);
    yield* focusByKeyboard(segment("Left"));

    // Inside the segment, where the next one would cover a ring outside it. Under forced colors
    // it lies on Highlight, so it is HighlightText.
    if (media.forcedColors) {
      const { outlineColor, outlineOffset, outlineStyle } = getComputedStyle(segment("Left"));

      expect([outlineStyle, outlineColor, outlineOffset]).toEqual([
        "solid",
        systemColor("HighlightText"),
        "-2px",
      ]);
    } else {
      expect(ringOf(segment("Left"))).toBe("inside");
    }

    yield* Effect.promise(() => userEvent.keyboard("{ArrowRight}"));
    yield* eventually(() => document.activeElement === segment("Centre"), true);
    expect(segment("Left").getAttribute("aria-pressed")).toBe("true");
    yield* Effect.promise(() => userEvent.keyboard(" "));
    yield* eventually(() => segment("Centre").getAttribute("aria-pressed"), "true");
    expect(segment("Left").getAttribute("aria-pressed")).toBe("false");
  }),
);

it.live("dims every segment of a disabled group and takes them out of the tab order", () =>
  Effect.gen(function* () {
    yield* mounted({ disabled: true });

    for (const name of ["Left", "Centre", "Right"]) {
      expect(segment(name), name).toBeDisabled();
      expect(getComputedStyle(segment(name)).opacity, name).toBe("0.5");
    }
  }),
);
