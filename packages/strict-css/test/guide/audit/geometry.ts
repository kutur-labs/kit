import type { Page } from "playwright";

import * as Audit from "@kutur-kit/strict-css/Audit";
import { Effect } from "effect";

const toolbar = {
  root: "#bar",
  items: "button",
  axis: "row",
  gap: 2,
  inset: 4,
  corners: "concentric",
} as const satisfies Audit.GroupOptions;

export const checkToolbar = (page: Page) =>
  Effect.gen(function* () {
    yield* Audit.checkWidths([375, 767, 768, 769], Audit.checkGroup(toolbar));
    yield* Audit.checkContent({
      root: toolbar.root,
      items: toolbar.items,
      cases: [{ text: "" }, { text: "123456789" }, { text: "Speichern", textScale: 2 }],
    });
    yield* Audit.checkGroup({
      ...toolbar,
      states: "all",
      paint: "pixels",
      sequence: [{ click: "#left" }, { hover: "#right" }, { click: "#left" }],
    });
  }).pipe(Effect.provide(Audit.layerPlaywright(page)));

export const checkPreview = (page: Page, hydrate: Effect.Effect<void>) =>
  Audit.checkHydration({ root: "main", items: "iframe, h2" }, hydrate).pipe(
    Effect.provide(Audit.layerPlaywright(page)),
  );
