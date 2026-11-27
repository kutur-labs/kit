// Runs in Chromium: the themed Progress's bar, which keys on the `indeterminate` state.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Usage } from "../app/usage.ts";
import { container, media } from "./page.ts";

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
