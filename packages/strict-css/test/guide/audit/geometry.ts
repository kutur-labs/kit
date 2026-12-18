import type { Page } from "playwright";

import * as Audit from "@kutur-kit/strict-css/Audit";
import * as Geometry from "@kutur-kit/strict-css/Geometry";
import { Effect, Match, type Scope } from "effect";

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
  items: ":scope > button",
  count: 2,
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
      paint: "pixels",
      labels: [
        { kind: "text", text: "Profile" },
        { kind: "text", text: "Security" },
      ],
      labelContrast: 4.5,
      panelText: ["Profile settings", "Security settings"],
      panelContrast: 4.5,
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
        const text = scenario.content;

        const labels = Match.value(text).pipe(
          Match.when("default", () => ["Left", "Right"] as const),
          Match.when("long", () => ["Align left", "Align right"] as const),
          Match.orElse(() => ["", ""] as const),
        );

        yield* Audit.verifyScenario(scenario, {
          root: toolbar.root,
          items: toolbar.items,
          baseFontSize: 16,
          labels,
        }).pipe(
          Effect.andThen(Audit.checkGroup(toolbar)),
          Effect.provide(Audit.layerPlaywright(page)),
        );
      }),
  });

export const checkControls = (page: Page) =>
  Audit.checkControls({
    root: "main",
    groups: [
      Audit.keycaps({ root: "#shortcut", count: 2, gap: 3 }),
      Audit.controlRow({
        root: "#search",
        gap: 8,
        paint: "pixels",
        optical: { items: "button", tolerance: 2, minWidthRatio: 0.25 },
      }),
    ],
  }).pipe(Effect.provide(Audit.layerPlaywright(page)));
