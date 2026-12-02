// Runs in Chromium, once per variation: the gap a focus ring leaves around a control is the fill
// of the surface the control lies on, so the ring stands clear of the control on a card, on a
// popup and on a band of the app's own, in both schemes.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Surfaces } from "../app/surfaces.ts";
import { container, focusByKeyboard, htmlElement, media, rgba, ringOf } from "./page.ts";

// The first layer of a focused control's shadow: 2px, in the color of the gap.
const gapOf = (element: Element) => {
  const [, drawn] = /^(.+?) 0px 0px 0px 2px, /.exec(getComputedStyle(element).boxShadow) ?? [];

  if (drawn === undefined) throw new Error("The element's shadow starts with no 2px layer.");

  return rgba(drawn);
};

const cases = [
  { name: "On the page", surface: null },
  { name: "On a card", surface: "card" },
  { name: "On a band", surface: "band" },
  { name: "On a raised panel", surface: "raised" },
] as const;

it.live("a focus ring's gap is the fill of the surface its control lies on", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Surfaces, {}, root);

    const gaps = new Map<string, ReturnType<typeof rgba>>();

    for (const { name, surface } of cases) {
      const button = htmlElement(page.getByRole("button", { name }));

      const behind =
        surface === null
          ? document.documentElement
          : (root.querySelector(`[data-surface="${surface}"]`) ?? root);

      yield* focusByKeyboard(button);
      expect(ringOf(button), name).toBe("outside");

      // Forced colors drop the shadow: the outline is the ring there, and it has no gap to fill.
      if (!media.forcedColors) {
        gaps.set(name, gapOf(button));
        expect(gaps.get(name), name).toEqual(rgba(getComputedStyle(behind).backgroundColor));
      }
    }

    // A band's fill is no other surface's in either scheme, so the gap follows the surface and
    // is not one color everywhere.
    if (!media.forcedColors) expect(gaps.get("On a band")).not.toEqual(gaps.get("On the page"));
  }),
);
