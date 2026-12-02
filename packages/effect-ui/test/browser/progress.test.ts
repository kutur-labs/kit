// Runs in Chromium: the Progress bar as the browser computes it: what a screen reader hears as
// it advances, and the segment that sweeps while the value is unknown.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Usage } from "../app/usage.ts";
import { container, eventually, media } from "./page.ts";

const bar = (name: string) => page.getByRole("progressbar", { name }).element();

const read = (element: Element) =>
  `${element.getAttribute("aria-valuenow")} ${element.getAttribute("aria-valuetext")}`;

const indicatorOf = (element: Element) =>
  element.querySelector<HTMLElement>(":scope > div > div") ?? element;

const mounted = (uploaded: number | null) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Usage, { used: 4, uploaded }, root);

    return root;
  });

it.live("advances a quarter with each press up to done, and resets", () =>
  Effect.gen(function* () {
    yield* mounted(25);

    const upload = bar("Uploading poems.zip");
    const advance = page.getByRole("button", { name: "Advance" });

    expect(read(upload)).toBe("25 25%");

    for (let press = 0; press < 4; press++) yield* Effect.promise(() => advance.click());

    // Done after three: the fourth changed nothing.
    yield* eventually(() => read(upload), "100 100%");
    yield* Effect.promise(() => page.getByRole("button", { name: "Reset" }).click());
    yield* eventually(() => read(upload), "0 0%");
  }),
);

it.live("sweeps a segment across a bar with no value, and stands one with a value still", () =>
  Effect.gen(function* () {
    yield* mounted(25);

    const sync = bar("Syncing library");
    const sweeping = getComputedStyle(indicatorOf(sync));

    expect(read(sync)).toBe("null Checking for changes");
    expect(sweeping.animationIterationCount).toBe("infinite");
    // Under reduced motion it fills the track and breathes in place: a still segment would read
    // as a value.
    expect(
      indicatorOf(sync).getBoundingClientRect().width / sync.getBoundingClientRect().width,
    ).toBeCloseTo(media.reducedMotion ? 1 : 0.4, 1);
    expect(getComputedStyle(indicatorOf(bar("Uploading poems.zip"))).animationName).toBe("none");
  }),
);

it.live("starts sweeping where the page starts with no value, and stops once it has one", () =>
  Effect.gen(function* () {
    yield* mounted(null);

    const upload = bar("Uploading poems.zip");

    expect(getComputedStyle(indicatorOf(upload)).animationName).not.toBe("none");
    yield* Effect.promise(() => page.getByRole("button", { name: "Advance" }).click());
    yield* eventually(() => getComputedStyle(indicatorOf(upload)).animationName, "none");
    expect(read(upload)).toBe("25 25%");
  }),
);
