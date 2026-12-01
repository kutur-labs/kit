// Runs in Chromium: the Meter as the browser computes it: what a screen reader hears, the fill's
// share of the track as the value moves, and the tone.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Usage } from "../app/usage.ts";
import { colorOf, container, eventually, fillOf, media, transitions } from "./page.ts";

const meter = (name: string) => page.getByRole("meter", { name }).element();

const read = (element: Element) =>
  `${element.getAttribute("aria-valuenow")} ${element.getAttribute("aria-valuetext")}`;

const trackOf = (element: Element) => element.querySelector<HTMLElement>("div:has(> div)");

// The fill's share of its track, to two places.
const filled = (element: Element) => {
  const track = trackOf(element)?.getBoundingClientRect();
  const fill = trackOf(element)?.firstElementChild?.getBoundingClientRect();

  return Math.round(((fill?.width ?? 0) / (track?.width ?? 1)) * 100) / 100;
};

const mounted = Effect.gen(function* () {
  const root = yield* container();

  yield* BrowserHost.mountEffect(Usage, { used: 4, uploaded: 25 }, root);

  return root;
});

it.live("reads the storage in use and fills its share, and follows it within the range", () =>
  Effect.gen(function* () {
    const { drain } = yield* transitions;

    yield* mounted;

    const storage = meter("Storage");

    expect(read(storage)).toBe("4 4 of 10 GB");
    expect(storage.textContent).toContain("4 of 10 GB");
    expect(filled(storage)).toBe(0.4);
    drain();

    yield* Effect.promise(() => page.getByRole("button", { name: "Use 2 GB" }).click());
    yield* eventually(() => read(storage), "6 6 of 10 GB");
    yield* eventually(() => filled(storage), 0.6);
    // The fill eases to its value, and snaps under reduced motion.
    expect(drain()(trackOf(storage)?.firstElementChild)).toEqual(
      media.reducedMotion ? [] : ["width 0.22s"],
    );

    for (let press = 0; press < 3; press++) {
      yield* Effect.promise(() => page.getByRole("button", { name: "Use 2 GB" }).click());
    }

    // Full after two more: the third changed nothing.
    yield* eventually(() => read(storage), "10 10 of 10 GB");
    yield* eventually(() => filled(storage), 1);
  }),
);

it.live("fills in the accent, and in the danger color for a value that warns", () =>
  Effect.gen(function* () {
    yield* mounted;

    const battery = meter("Battery");

    const fill = (element: Element) =>
      getComputedStyle(trackOf(element)?.firstElementChild ?? element).backgroundColor;

    expect(read(battery)).toBe("15 15%");

    // Forced colors keep the fill, in a system color.
    if (!media.forcedColors) {
      expect(fill(meter("Storage"))).toBe(colorOf("accent"));
      expect(fill(battery)).toBe(colorOf("danger"));
    }

    expect(getComputedStyle(trackOf(battery) ?? battery).backgroundColor).toBe(fillOf("bgHover"));
  }),
);

it.live("sets the label in the text color and the value quieter, on one line over the track", () =>
  Effect.gen(function* () {
    yield* mounted;

    const storage = meter("Storage");
    const [label, value] = [...storage.querySelectorAll("span")];
    const track = trackOf(storage)?.getBoundingClientRect();

    expect(getComputedStyle(label ?? storage).color).toBe(colorOf("fg"));
    expect(getComputedStyle(value ?? storage).color).toBe(colorOf("fgMuted"));
    expect(label?.getBoundingClientRect().top).toBe(value?.getBoundingClientRect().top);
    expect(value?.getBoundingClientRect().right).toBe(track?.right);
    expect(track?.height).toBe(6);
  }),
);
