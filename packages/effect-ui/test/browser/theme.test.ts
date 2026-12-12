// Runs in a browser: what a `Token.theme` on an element reaches. A formula is a value, so it
// resolves on the element whose look reads it, with the knobs that element inherits, in the top
// layer too.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Settings } from "../app/settings.ts";
import {
  container,
  colorOf,
  cornerOf,
  eventually,
  fillOf,
  focusByKeyboard,
  heightOf,
  knobsOf,
  media,
  pairFillOf,
  radiusOf,
  ringOf,
} from "./page.ts";

it.live(
  "a theme on a region reaches its controls and the dialog drawn inside, and no further",
  () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Settings, {}, root);

      // Found before the dialog opens, which hides the page behind it from role queries.
      const inside = page.getByRole("button", { name: "Delete project…" }).element();
      const outside = page.getByRole("button", { name: "Save changes" }).element();

      const region = inside.closest("section") ?? root;

      // The region's themes set a radius of 1rem and a density of 1.125, and the page around it
      // keeps the package's.
      expect(knobsOf(region)).toEqual({ radius: 16, density: 1.125 });
      expect(knobsOf(root)).not.toEqual(knobsOf(region));
      // A control takes its size's share of the radius around it and its height times the density
      // around it: the medium button inside the region's, the large one outside the page's.
      expect(getComputedStyle(inside).borderRadius).toBe(cornerOf(radiusOf("md", region)));
      expect(getComputedStyle(outside).borderRadius).toBe(cornerOf(radiusOf("lg", root)));
      expect(inside.getBoundingClientRect().height).toBe(heightOf("md", region));
      expect(outside.getBoundingClientRect().height).toBe(heightOf("lg", root));

      yield* Effect.promise(() => page.elementLocator(inside).click());
      yield* eventually(
        () => root.querySelector("[data-dialog-portal] [id$=-popup]") !== null,
        true,
      );

      // The popup is in the top layer and still inherits from where the view wrote it: a modal
      // surface takes 5/3 of the region's radius, and its fill is the brand's raised color.
      const popup = root.querySelector("[data-dialog-portal] [id$=-popup]") ?? root;

      // The page squares the popup's end corners on a narrow screen, where it sits at the edge.
      expect(Number.parseFloat(getComputedStyle(popup).borderStartStartRadius)).toBeCloseTo(
        Number.parseFloat(cornerOf((knobsOf(region).radius * 5) / 3)),
        1,
      );
      expect(getComputedStyle(popup).backgroundColor).toBe(
        fillOf("raised", document.documentElement),
      );
    }),
);

it.live("the brand on <html> tints the accent of every control, and the focus ring", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Settings, {}, root);

    const save = page.getByRole("button", { name: "Save changes" }).element();
    const accent = colorOf("accent", root);

    expect(getComputedStyle(save).backgroundColor).toBe(pairFillOf("accent", root));
    // `ringOf` reads the ring's color under the element, so it is the brand's.
    expect(ringOf(save)).toBeUndefined();
    yield* focusByKeyboard(save);
    expect(ringOf(save)).toBe("outside");
    // Forced colors take the system's Highlight over the brand's green.
    expect(accent === "rgb(11, 107, 58)" || accent === "rgb(61, 220, 132)").toBe(
      !media.forcedColors,
    );
  }),
);
