// Runs in Chromium: the themed Progress's bar, which keys on the `indeterminate` state.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Usage } from "../app/usage.ts";
import { borderFill, colorOf, container, fontOf, media } from "./page.ts";

// The indicator, its share of the track's width and the animations that run on it.
const bar = () => {
  const track = page.getByRole("progressbar").element().querySelector(":scope > div");
  const indicator = track?.firstElementChild;

  return {
    share:
      (indicator?.getBoundingClientRect().width ?? 0) / (track?.getBoundingClientRect().width ?? 1),
    animations: indicator?.getAnimations().map((animation) => animation.playState) ?? [],
  };
};

it.live("fills the track by the value's share and stays still while the value is known", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(
      Usage,
      { orientation: "horizontal", uploaded: 30 },
      yield* container(),
    );

    expect(bar().share).toBeCloseTo(0.3, 2);
    expect(bar().animations).toEqual([]);
  }),
);

it.live("draws the bar in the accent on a track, under a label and the value at its end", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(
      Usage,
      { orientation: "horizontal", uploaded: 30 },
      yield* container(),
    );

    const [label, value, track] = page.getByRole("progressbar").element().children;
    const indicator = track?.firstElementChild;

    if (label === undefined || value === undefined || track === undefined || indicator == null) {
      throw new Error("The progress bar draws a label, a value and an indicator in a track.");
    }

    const [name, amount, along, bar] = [label, value, track, indicator].map((part) =>
      part.getBoundingClientRect(),
    );

    // The label and the value share a line over the track, which the bar is as tall as.
    expect(amount?.bottom).toBe(name?.bottom);
    expect(name?.bottom).toBeLessThanOrEqual(along?.top ?? 0);
    expect([name?.left, amount?.right]).toEqual([along?.left, along?.right]);
    expect(bar?.height).toBe(along?.height);
    expect(bar?.height).toBeGreaterThan(0);
    expect(getComputedStyle(indicator).backgroundColor).toBe(colorOf("accent"));
    expect(getComputedStyle(track).backgroundColor).toBe(borderFill());

    // Both in a field label's font, and the value's digits one width each.
    expect([label, value].map(fontOf)).toEqual(["13px/18px 500", "13px/18px 500"]);
    expect(getComputedStyle(value).fontVariantNumeric).toBe("tabular-nums");

    // A new value moves the bar at one speed, since updates often stream in and each would
    // restart an ease-out, and at once under reduced motion.
    const { transitionDuration, transitionProperty, transitionTimingFunction } =
      getComputedStyle(indicator);

    expect([transitionProperty, transitionDuration, transitionTimingFunction]).toEqual([
      "width",
      media.reducedMotion ? "0s" : "0.2s",
      "linear",
    ]);
  }),
);

it.live("moves a segment across the track while the value is unknown", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(
      Usage,
      { orientation: "horizontal", uploaded: null },
      yield* container(),
    );

    // @effect/ui-kit sets no width then: the look gives the segment one, and an animation. Under
    // reduced motion the segment fills the track and fades instead of moving.
    expect(bar().share).toBeCloseTo(media.reducedMotion ? 1 : 0.4, 2);
    expect(bar().animations).toEqual(["running"]);
  }),
);
