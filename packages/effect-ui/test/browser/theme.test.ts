// Runs in Chromium: what a `stylex.createTheme` on an element reaches. The formulas are inlined
// where a style uses them, so they resolve with the knobs that element inherits, in the top layer
// too.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Settings } from "../app/settings.ts";
import { colorOf, container, eventually, media } from "./page.ts";

it.live(
  "a theme on a region reaches its controls and the dialog drawn inside, and no further",
  () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Settings, {}, root);

      // Found before the dialog opens, which hides the page behind it from role queries.
      const inside = page.getByRole("button", { name: "Delete project…" }).element();
      const outside = page.getByRole("button", { name: "Save changes" }).element();

      // The region's radius is 1rem and its density 0.875: a control takes 3/4 of the one, and its
      // 2rem height times the other. A finger gets 44px whatever the density.
      expect(getComputedStyle(inside).borderRadius).toBe("12px");
      expect(getComputedStyle(outside).borderRadius).toBe("6px");
      expect(inside.getBoundingClientRect().height).toBe(media.coarse ? 44 : 28);
      expect(outside.getBoundingClientRect().height).toBe(media.coarse ? 44 : 40);

      yield* Effect.promise(() => page.elementLocator(inside).click());
      yield* eventually(() => root.querySelector("dialog [id$=-popup]") !== null, true);

      // The popup is in the top layer and still inherits from where the view wrote it: a modal
      // surface takes 3/2 of the region's radius, and its fill is the brand's page color.
      const popup = root.querySelector("dialog [id$=-popup]") ?? root;

      // The page squares the popup's end corners on a narrow screen, where it sits at the edge.
      expect(getComputedStyle(popup).borderStartStartRadius).toBe("24px");
      expect(getComputedStyle(popup).backgroundColor).toBe(colorOf("bg", document.documentElement));
    }),
);

it.live("the brand on <html> tints the accent of every control, and the focus ring", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Settings, {}, root);

    const save = page.getByRole("button", { name: "Save changes" }).element();
    const accent = colorOf("accent", root);

    expect(getComputedStyle(save).backgroundColor).toBe(accent);
    expect(getComputedStyle(save).outlineColor).toBe(accent);
    // Forced colors take the system's Highlight over the brand's green.
    expect(accent === "rgb(11, 107, 58)" || accent === "rgb(61, 220, 132)").toBe(
      !media.forcedColors,
    );
  }),
);
