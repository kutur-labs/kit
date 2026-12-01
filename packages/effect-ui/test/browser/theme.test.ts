// Runs in Chromium: what a `stylex.createTheme` on an element reaches. The formulas are inlined
// where a style uses them, so they resolve with the knobs that element inherits, in the top layer
// too.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Settings } from "../app/settings.ts";
import {
  colorOf,
  container,
  cornerOf,
  eventually,
  fillOf,
  focusByKeyboard,
  media,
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

      // The region's radius is 1rem and its density 0.875: a control takes the one, and its
      // 2.25rem height times the other, on a whole pair of pixels. The large button outside takes
      // 5/4 of the page's 0.75rem. A finger gets 44px whatever the density.
      expect(getComputedStyle(inside).borderRadius).toBe(cornerOf(16));
      expect(getComputedStyle(outside).borderRadius).toBe(cornerOf(15));
      expect(inside.getBoundingClientRect().height).toBe(media.coarse ? 44 : 32);
      expect(outside.getBoundingClientRect().height).toBe(44);

      yield* Effect.promise(() => page.elementLocator(inside).click());
      yield* eventually(() => root.querySelector("dialog [id$=-popup]") !== null, true);

      // The popup is in the top layer and still inherits from where the view wrote it: a modal
      // surface takes 5/3 of the region's radius, and its fill is the brand's raised color.
      const popup = root.querySelector("dialog [id$=-popup]") ?? root;

      // The page squares the popup's end corners on a narrow screen, where it sits at the edge.
      expect(Number.parseFloat(getComputedStyle(popup).borderStartStartRadius)).toBeCloseTo(
        Number.parseFloat(cornerOf(80 / 3)),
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

    expect(getComputedStyle(save).backgroundColor).toBe(accent);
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
