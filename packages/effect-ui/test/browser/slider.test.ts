// Runs in Chromium: Slider as the browser computes it: a control's height, the track from cap to
// cap under a label that starts where it does, a thumb the line square, its keys and its ring.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Preferences } from "../app/preferences.ts";
import { container, eventually, focusByKeyboard, ringOf, heightOf, media } from "./page.ts";

const mounted = Effect.gen(function* () {
  const root = yield* container();

  yield* BrowserHost.mountEffect(Preferences, {}, root);

  return root;
});

const volume = () => page.getByRole("slider", { name: "Volume" }).element();

// The thumb is the box the input is clipped over; the control and the track hold it.
const thumb = () => {
  const found = volume().parentElement;

  if (found === null) throw new Error("The input has no thumb.");

  return found;
};

const track = () => {
  const found = thumb().parentElement?.firstElementChild;

  if (found === null || found === undefined) throw new Error("The control holds no track.");

  return found;
};

const height = heightOf("md");

const cap = (height - 18) / 2;

it.live("lays the track from cap to cap under the label, in a control's height", () =>
  Effect.gen(function* () {
    yield* mounted;

    const control = thumb().parentElement?.getBoundingClientRect();
    const root = page.getByRole("group", { name: "Volume" }).element().getBoundingClientRect();
    const label = page.getByText("Volume", { exact: true }).element();
    const range = document.createRange();

    range.selectNodeContents(label);

    expect(control?.height).toBe(height);
    expect(track().getBoundingClientRect().left - root.left).toBe(cap);
    expect(root.right - track().getBoundingClientRect().right).toBe(cap);
    expect(range.getBoundingClientRect().left).toBe(track().getBoundingClientRect().left);
  }),
);

it.live("draws the thumb as the line square, centred on its value", () =>
  Effect.gen(function* () {
    yield* mounted;

    const box = thumb().getBoundingClientRect();
    const span = track().getBoundingClientRect();
    // The thumb's centre runs from half a thumb in from the track's start to as far from its end.
    const at = span.left + 9 + (span.width - 18) * 0.4;

    expect([box.width, box.height]).toEqual([18, 18]);
    expect(box.left + box.width / 2).toBeCloseTo(at, 1);
    // The indicator fills the track up to the thumb from the track's start.
    const fill = track().firstElementChild?.getBoundingClientRect();

    expect(fill?.left).toBeCloseTo(span.left, 1);
    expect(fill?.right).toBeCloseTo(at, 1);
  }),
);

it.live("moves with the keys, and shows the ring on the thumb while its input has focus", () =>
  Effect.gen(function* () {
    yield* mounted;

    expect(ringOf(thumb(), "thumb")).toBeUndefined();
    yield* focusByKeyboard(volume());
    expect(ringOf(thumb(), "thumb")).toBe("outside");

    if (!media.forcedColors) {
      expect(getComputedStyle(thumb()).boxShadow).toContain("rgb(255, 255, 255)");
    }

    yield* Effect.promise(() => userEvent.keyboard("{ArrowRight}"));
    yield* eventually(() => volume().getAttribute("aria-valuenow"), "41");
    yield* Effect.promise(() => userEvent.keyboard("{End}"));
    yield* eventually(() => page.getByText("100%").elements().length, 1);
  }),
);

it.live("moves each thumb of a range on its own, and no further than the other", () =>
  Effect.gen(function* () {
    yield* mounted;

    const lowest = page.getByRole("slider", { name: "Lowest price" }).element();

    yield* focusByKeyboard(lowest);
    yield* Effect.promise(() => userEvent.keyboard("{End}"));
    yield* eventually(() => page.getByText("€60 to €60").elements().length, 1);
  }),
);
