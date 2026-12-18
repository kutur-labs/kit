import type { Effect, FileSystem, Layer } from "effect";
// The audit's public types: a Playwright page and Vitest's page fit the hosts' structural pages,
// `run` requires a Host, a tag narrows a finding, and the options and variations refuse names
// they do not know. Each refused program is under a `@ts-expect-error`, beside one that compiles.
import type { Page } from "playwright";
import type { BrowserPage } from "vitest/browser";

import * as Audit from "../../src/Audit.ts";

declare const page: Page;

declare const vitestPage: BrowserPage;

// playwright 1.65's Page is what the host calls, and so is the page an effect-playwright `Page`
// holds, which is the same class.
export const host = Audit.layerPlaywright(page);

// @ts-expect-error -- a page that cannot add an init script is no host
Audit.layerPlaywright({
  evaluate: page.evaluate.bind(page),
  screenshot: page.screenshot.bind(page),
});

// @ts-expect-error -- a page that cannot take a screenshot gives the audit no pixels
Audit.layerPlaywright({
  evaluate: page.evaluate.bind(page),
  addInitScript: page.addInitScript.bind(page),
});

// Vitest's page, from `vitest/browser`, is what its host calls.
export const vitestHost = Audit.layerVitest(vitestPage);

// @ts-expect-error -- the Vitest host takes the page that takes its screenshots
Audit.layerVitest({ defaults: [] });

// A run needs a host and the build's statements, and the program names both.
export const program: Effect.Effect<
  ReadonlyArray<Audit.Finding>,
  Audit.AuditError,
  Audit.Host | Audit.Statements
> = Audit.run();

export const checked: Effect.Effect<
  void,
  Audit.AuditFailed | Audit.AuditError,
  Audit.Host | Audit.Statements
> = Audit.check({ level: "AA" });

// @ts-expect-error -- a program that provides no statements leaves them required
// @effect-diagnostics-next-line missingEffectContext:off -- tsgo repeats the type error this test expects
export const unstated: Effect.Effect<void, Audit.AuditFailed | Audit.AuditError, Audit.Host> =
  Audit.check();

// The statements read from a build's file need a file system, which a Node program provides.
export const fromFile: Layer.Layer<Audit.Statements, never, FileSystem.FileSystem> =
  Audit.layerStatementsFile("dist/.vite/strict-css-statements.json");

// @ts-expect-error -- `kit` is no level
export const kit = Audit.run({ level: "kit" });

// @ts-expect-error -- `Unknown` is no rule
export const unknown = Audit.run({ rules: ["Unknown"] });

// A tag narrows a finding to its class, and its reason to the reasons of that rule.
declare const findings: ReadonlyArray<Audit.Finding>;

export const targets: ReadonlyArray<Audit.Target> = findings.filter(Audit.Finding.guards.Target);

export const reached: ReadonlyArray<number> = findings.flatMap((found) =>
  Audit.Finding.guards.Target(found) ? [found.reached] : [],
);

export const crowders: ReadonlyArray<string> = targets.flatMap(({ reason }) =>
  Audit.TargetReason.guards.Crowded(reason) ? [reason.crowder] : [],
);

export const edges: ReadonlyArray<Audit.Edge> = findings.filter(Audit.Finding.isAnyOf(["Edge"]));

// @ts-expect-error -- an edge has no `reached`
export type Unreached = Audit.Edge["reached"];

// The error's reason narrows by its tag.
declare const error: Audit.AuditError;

export const root: string | undefined = Audit.AuditErrorReason.guards.RootNotFound(error.reason)
  ? error.reason.root
  : undefined;

// Variations: a name of the seven, and a list a config may extend with its own.
export const dark: Audit.Variation<"dark"> = Audit.variation("dark");

// @ts-expect-error -- `sepia` is no variation
Audit.variation("sepia");

export const extended: ReadonlyArray<Audit.Variation> = [
  ...Audit.variations,
  {
    name: "wide",
    context: { ...Audit.variation("light").context, viewport: { width: 1920, height: 1080 } },
  },
];

// Defaults: a preset and an app's own, in order, given to the one host of a scope.
export const defaults: Layer.Layer<Audit.Host, Audit.AuditError> = Audit.layerPlaywright(page, {
  defaults: [{ hairline: "input" }, { exclude: "#payment-frame" }],
});

export const vitestDefaults: Layer.Layer<Audit.Host, Audit.AuditError> = Audit.layerVitest(
  vitestPage,
  { defaults: [{ hairline: "input" }] },
);

// No layer of Defaults stands beside a host, where a second would drop the first; and a filter by
// tag has the union's own spellings, `isAnyOf` and `guards`, and no other.
export const noLayerDefaults: "layerDefaults" extends keyof typeof Audit ? never : true = true;

export const noIs: "is" extends keyof typeof Audit ? never : true = true;

// What a person checked by eye is one of what Unmeasured names.
export const byEye = Audit.run({
  checkedByEye: { "#hero": ["edge", "mark", "focus", "text", "flashes"] },
});

// @ts-expect-error -- `fill` is nothing Unmeasured leaves to a person
export const notUnmeasured = Audit.run({ checkedByEye: { "#hero": ["fill"] } });

// @ts-expect-error -- `Unmeasured` is a tag of findings, and no rule a run is limited to
export const unmeasuredRule = Audit.run({ rules: ["Unmeasured"] });

// A list that names nothing would check nothing: one rule, one thing checked by eye, one property.
export const oneRule = Audit.run({ rules: ["Edge"] });

// @ts-expect-error -- no rule runs, and every page would pass
export const noRules = Audit.run({ rules: [] });

// @ts-expect-error -- nothing is recorded as checked by eye
export const nothingByEye = Audit.run({ checkedByEye: { "#hero": [] } });

// @ts-expect-error -- no property is let through
export const noProperties = Audit.run({ inline: { sometimes: { "[role=listbox]": [] } } });

// One host serves a page: a second is refused with this reason.
export const secondHost: Audit.AuditErrorReason = Audit.AuditErrorReason.cases.SecondHost.make({
  host: "vitest",
});

// AuditFailed carries the page it was measured on.
declare const failed: Audit.AuditFailed;

export const where: string = failed.page.where;

// A Statement names one of the statements the audit holds a page to, or none where no drawing
// is known: a consumer matches its kinds by their names.
declare const stated: Audit.Statement;

export const statement: typeof Audit.StatementKind.Type | null = stated.statement;

export const isDecor: boolean = stated.statement === "Surface.decor";

// @ts-expect-error -- "none" is no statement; an unidentified drawing states nothing, null
export const none: Audit.Statement["statement"] = "none";

export const unmeasuredToo: ReadonlyArray<Audit.Edge | Audit.Unmeasured> = findings.filter(
  Audit.Finding.isAnyOf(["Edge", "Unmeasured"]),
);

const controls = { root: "#group", items: "button", axis: "row" } as const;

export const pixelGap = Audit.checkGroup({ ...controls, clearGap: true, paint: "pixels" });

// @ts-expect-error -- A clear gap needs actual paint samples.
export const boundsGap = Audit.checkGroup({ ...controls, clearGap: true, paint: "bounds" });

// @ts-expect-error -- Bounds are the default.
export const implicitGap = Audit.checkGeometry({ ...controls, clearGap: true });

// @ts-expect-error -- The selected state must be named to check its indicator.
export const unpairedIndicator = Audit.checkGroup({ ...controls, indicator: ".selection" });

export const tabsContract = Audit.tabs({
  root: "#tabs",
  selection: "single",
  activation: "manual",
  preserve: ["header"],
});

export const toggleContract = Audit.toggleGroup({
  root: "#tools",
  selection: "multiple",
  orientation: "vertical",
});

// @ts-expect-error -- A tab list has one selected tab.
Audit.tabs({ root: "#tabs", activation: "manual", selection: "multiple" });

// @ts-expect-error -- A measured fill ratio requires pixels.
export const contrastWithoutPixels = Audit.checkGroup({
  ...controls,
  hoverContrast: 1.5,
  paint: "bounds",
});

// @ts-expect-error -- A selection count needs a state attribute.
export const unnamedSelection = Audit.checkGroup({ ...controls, selection: "single" });

export const centered = Audit.checkGeometry({
  ...controls,
  paint: "pixels",
  optical: { tolerance: 1 },
});

// @ts-expect-error -- A label's position in a screenshot requires pixel capture.
export const missingPixels = Audit.checkGroup({ ...controls, optical: {} });

// @ts-expect-error -- A row always checks uniform height.
export const wrongAxis = Audit.controlRow({ root: "#bar", axis: "column" });
