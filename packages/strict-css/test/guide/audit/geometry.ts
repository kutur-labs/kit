import type { Page } from "playwright";

import * as Audit from "@kutur-kit/strict-css/Audit";
import { Effect } from "effect";

export const checkToolbar = (page: Page) =>
  Audit.checkInteractions(page, {
    root: "#bar",
    items: "button",
    axis: "row",
    gap: 2,
    inset: 4,
    concentric: true,
  }).pipe(Effect.provide(Audit.layerPlaywright(page)));

export const checkPreview = (page: Page, load: Effect.Effect<void>) =>
  Audit.checkStability({ root: "main", items: "iframe, h2" }, load).pipe(
    Effect.provide(Audit.layerPlaywright(page)),
  );
