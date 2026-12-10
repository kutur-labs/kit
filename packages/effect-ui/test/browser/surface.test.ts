// Runs in Chromium, once per variation: a focus ring stands 2px clear of its control, and the
// gap between them is the surface the control lies on, drawn by nothing of the ring's, on the
// page, a card, a popup and a band of the app's own, in both schemes.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Surfaces } from "../app/surfaces.ts";
import { container, focusByKeyboard, htmlElement, ringOf } from "./page.ts";

const cases = ["On the page", "On a card", "On a band", "On a raised panel"] as const;

it.live("a focus ring's gap is the surface its control lies on", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Surfaces, {}, root);

    for (const name of cases) {
      const button = htmlElement(page.getByRole("button", { name }));

      yield* focusByKeyboard(button);

      // An outline 2px outside the box, over what the control lies on: the ring paints no band of
      // its own there, so the gap is the surface's fill in each scheme.
      const { boxShadow, outlineOffset } = getComputedStyle(button);

      expect(ringOf(button), name).toBe("outside");
      expect(outlineOffset, name).toBe("2px");
      expect(boxShadow.includes(" 0px 0px 0px 2px"), name).toBe(false);
    }
  }),
);
