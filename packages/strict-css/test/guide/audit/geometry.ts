import type { Page } from "playwright";

import * as Audit from "@kutur-kit/strict-css/Audit";
import * as Geometry from "@kutur-kit/strict-css/Geometry";
import { Effect, type Scope } from "effect";

const alignment = Geometry.group({
  name: "Alignment",
  axis: "row",
  gap: "2px",
  inset: "4px",
  radius: "9px",
  corners: "concentric",
  sizing: "uniform",
});

const toolbar = {
  ...alignment.audit,
  root: "#bar",
  items: "button",
  distinct: "aria-pressed",
} as const satisfies Audit.GroupOptions;

export const checkToolbar = (page: Page) =>
  Effect.gen(function* () {
    const widths = yield* Audit.breakpoints();
    yield* Audit.checkWidths([320, 375, ...widths], Audit.checkGroup(toolbar));
    yield* Audit.checkContent({
      root: toolbar.root,
      items: toolbar.items,
      cases: [{ text: "" }, { text: "123456789" }, { text: "Speichern", textScale: 2 }],
    });
    yield* Audit.checkGroup({
      ...toolbar,
      states: "all",
      paint: "pixels",
      clearGap: true,
      sequence: [
        { click: "#left", expect: { "aria-pressed": true } },
        { hover: "#right" },
        { click: "#left", expect: { "aria-pressed": false } },
      ],
    });
  }).pipe(Effect.provide(Audit.layerPlaywright(page)));

export const checkTabs = (page: Page) =>
  Effect.gen(function* () {
    const tabs = Audit.tabs({
      root: "#settings-tabs",
      activation: "manual",
      preserve: ["#page-title"],
      baseline: true,
    });

    yield* Audit.checkContainerWidths(
      "#settings-panel",
      [280, 320, 480],
      Audit.checkGroup({ ...tabs, states: "rest" }),
    );
    yield* Audit.checkGroup(tabs);
  }).pipe(Effect.provide(Audit.layerPlaywright(page)));

export const checkPreview = (page: Page, hydrate: Effect.Effect<void>) =>
  Audit.checkHydration({ root: "main", items: "iframe, h2" }, hydrate).pipe(
    Effect.provide(Audit.layerPlaywright(page)),
  );

export const checkVariations = (
  open: (scenario: Audit.Scenario) => Effect.Effect<Page, Error, Scope.Scope>,
) =>
  Audit.checkScenarios({
    widths: [320, 375, 768, 1280],
    schemes: ["light", "dark"],
    directions: ["ltr", "rtl"],
    textScales: [1, 2],
    content: ["default", "long", "empty"],
    pointer: ["fine", "coarse"],
    check: (scenario) =>
      Effect.gen(function* () {
        const page = yield* open(scenario);
        yield* Audit.checkGroup(toolbar).pipe(Effect.provide(Audit.layerPlaywright(page)));
      }),
  });
