// Runs in Chromium: the themed Switch's thumb and fill, which key on the `checked` state.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Settings } from "../app/settings.ts";
import { colorOf, container } from "./page.ts";

// From the track's start edge to the thumb's, on the side the direction puts the start.
const fromStart = (track: Element, dir: "ltr" | "rtl") => {
  const thumb = track.querySelector("span")?.getBoundingClientRect();
  const box = track.getBoundingClientRect();

  if (thumb === undefined) return Number.NaN;

  return dir === "ltr" ? thumb.left - box.left : box.right - thumb.right;
};

for (const dir of ["ltr", "rtl"] as const) {
  it.live(`moves the thumb from the track's start to its end once on, in ${dir}`, () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(
        Settings,
        { orientation: "horizontal", indicator: false },
        yield* container(dir),
      );

      const track = page.getByRole("switch").first();
      const element = track.element();
      const thumb = element.querySelector("span")?.getBoundingClientRect().width ?? 0;

      // A 1px edge and 1px of padding lie between the track's edge and the thumb.
      expect(fromStart(element, dir)).toBe(2);
      expect(getComputedStyle(element).backgroundColor).toBe(colorOf("control"));

      yield* Effect.promise(() => track.click());
      yield* Effect.promise(() => expect.element(track).toHaveAttribute("data-checked"));

      // The track is two thumbs wide inside, so the thumb moves by its own width.
      yield* Effect.promise(() => expect.poll(() => fromStart(element, dir)).toBe(2 + thumb));
      expect(thumb).toBeGreaterThan(0);
      expect(getComputedStyle(element).backgroundColor).toBe(colorOf("accent"));
    }),
  );
}

it.live("dims a disabled switch", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(
      Settings,
      { orientation: "horizontal", indicator: false },
      yield* container(),
    );

    const [enabled, disabled] = page.getByRole("switch").elements();

    expect(getComputedStyle(enabled ?? document.body).opacity).toBe("1");
    expect(getComputedStyle(disabled ?? document.body).opacity).toBe("0.5");
  }),
);
