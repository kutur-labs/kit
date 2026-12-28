import type { Formatter, Path } from "effect";
// The audit's public types: a Playwright page and Vitest's page fit the hosts' structural pages,
// `run` requires a Host, a tag narrows a finding, and the options and variations refuse names
// they do not know. Each refused program is under a `@ts-expect-error`, beside one that compiles.
import type { Page } from "playwright";
import type { BrowserPage, commands as browserCommands } from "vitest/browser";

import { Effect, type FileSystem, type Layer, pipe } from "effect";

import * as Audit from "../../src/Audit.ts";

declare const page: Page;

declare const vitestPage: BrowserPage;

declare const commands: typeof browserCommands;

// playwright 1.65's Page is what the host calls, and so is the page an effect-playwright `Page`
// holds, which is the same class.
export const host = Audit.layerPlaywright(page);

// Each page lacks only what its comment names.
declare const uninjected: Omit<Page, "addInitScript">;

declare const unseen: Omit<Page, "screenshot">;

declare const undriven: Pick<Page, "addInitScript" | "evaluate" | "screenshot">;

// @ts-expect-error -- a page that cannot add an init script is no host
Audit.layerPlaywright(uninjected);

// @ts-expect-error -- a page that cannot take a screenshot gives the audit no pixels
Audit.layerPlaywright(unseen);

// @ts-expect-error -- a page with no window size, keyboard or mouse cannot be driven
Audit.layerPlaywright(undriven);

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
export const defaults: Layer.Layer<Audit.Host | Audit.Driver, Audit.AuditError> =
  Audit.layerPlaywright(page, {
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

export const namedFill = Audit.checkGroup({
  ...controls,
  paint: "pixels",
  distinct: "aria-pressed",
  selectionContrast: 1.5,
});

// @ts-expect-error -- A fill ratio between states needs the attribute that tells them apart.
export const unnamedFill = Audit.checkGroup({
  ...controls,
  paint: "pixels",
  selectionContrast: 1.5,
});

export const centered = Audit.checkGeometry({
  ...controls,
  paint: "pixels",
  optical: { tolerance: 1 },
});

// @ts-expect-error -- A label's position in a screenshot requires pixel capture.
export const missingPixels = Audit.checkGroup({ ...controls, optical: {} });

// @ts-expect-error -- A row always checks uniform height.
export const wrongAxis = Audit.controlRow({ root: "#bar", axis: "column" });

// The page is the host's, and the key is Enter where none is named.
export const opensPopup: Effect.Effect<
  void,
  Audit.GeometryFailed | Audit.AuditError,
  Audit.Host | Audit.Driver
> = Audit.checkPopup({ trigger: "#actions", popup: "#menu" });

// @ts-expect-error -- The audit guesses no popup from the trigger.
export const unnamedPopup = Audit.checkPopup({ trigger: "#actions" });

export const popupOfHeader = Audit.checkPopup({
  trigger: "#actions",
  popup: "#menu",
  canScrollOut: false,
});

export const popupOfWord = Audit.checkPopup({
  trigger: "#actions",
  popup: "#menu",
  // @ts-expect-error -- Whether the trigger can be scrolled out is a yes or a no.
  canScrollOut: "yes",
});

// The window's size, the keys and the mouse are Playwright's, so its layer alone gives the driver.
declare const scenario: Audit.Scenario;

declare const fixture: Audit.ScenarioFixture;

// `ReturnType` reads the last signature, so an annotation by it asks for the driver at rest too.
const annotatedCheck: ReturnType<typeof Audit.checkGroup> = Audit.checkGroup(controls);

const annotatedAudit: ReturnType<typeof Audit.auditGroup> = Audit.auditGroup(controls);

const driving = {
  widths: Audit.checkWidths([320], Audit.checkGeometry(controls)),
  breakpoints: Audit.breakpoints(),
  scenario: Audit.verifyScenario(scenario, fixture),
  popup: Audit.popup({ trigger: "#actions", popup: "#menu" }),
  checkPopup: Audit.checkPopup({ trigger: "#actions", popup: "#menu" }),
  interactions: Audit.interactions(controls),
  checkInteractions: Audit.checkInteractions(controls),
  states: Audit.checkGroup({ ...controls, states: "all" }),
  sequence: Audit.checkGroup({ ...controls, sequence: [{ click: "#save" }] }),
  auditedStates: Audit.auditGroup({ ...controls, states: "all" }),
  auditedSequence: Audit.auditGroup({ ...controls, sequence: [{ hover: "#save" }] }),
  eachChecked: Effect.forEach([{ ...controls, states: "all" as const }], (group) =>
    Audit.checkGroup(group),
  ),
  eachAudited: Effect.forEach([{ ...controls, states: "all" as const }], (group) =>
    Audit.auditGroup(group),
  ),
  // Passed as they are where the callback's requirements are inferred, the two ask for the driver of
  // any group, so a driven one cannot slip through.
  passedChecked: Effect.forEach([{ ...controls, states: "all" as const }], Audit.checkGroup),
  passedAudited: Effect.forEach([{ ...controls, states: "all" as const }], Audit.auditGroup),
  passedAtRest: Effect.forEach([controls], Audit.checkGroup),
  annotatedCheck,
  annotatedAudit,
  // A check of the focus asks for the driver where its action does.
  keptByDriven: Audit.focusKept(Audit.breakpoints()),
  checkKeptByDriven: Audit.checkFocusKept(Audit.breakpoints()),
};

// A group at rest needs no driver, nor does one whose type does not say whether it is driven. A check
// of the focus needs none of its own: its action presses the keys.
const resting = {
  group: Audit.checkGroup({ ...controls, states: "rest" }),
  row: Audit.checkGroup(Audit.controlRow({ root: "#bar" })),
  tabs: Audit.checkGroup({ ...tabsContract, states: "rest" }),
  coverage: Audit.auditGroup(controls),
  each: Effect.forEach([controls], (group) => Audit.checkGroup(group)),
  controls: Audit.checkControls({ root: "main" }),
  kept: Audit.focusKept(Effect.void),
  checkKept: Audit.checkFocusKept(Effect.void),
};

// A limit: a callback parameter that names the host alone takes the signature of a group at rest. The
// driven group it is called with compiles under Vitest and fails at run with `InvalidOption`.
const callWithDriven = <A>(
  check: (
    group: typeof controls & { readonly states: "all" },
  ) => Effect.Effect<A, Audit.AuditError | Audit.GeometryFailed, Audit.Host>,
) => check({ ...controls, states: "all" });

export const hiding = {
  checked: callWithDriven(Audit.checkGroup),
  audited: callWithDriven(Audit.auditGroup),
};

// Whether each check runs with nothing but the host, or lacks a service that the host does not give.
type Under<L extends Layer.Layer<never, unknown>, Checks> = {
  readonly [K in keyof Checks]: [Exclude<Effect.Services<Checks[K]>, Layer.Success<L>>] extends [
    never,
  ]
    ? "runs"
    : "lacks";
};

declare const drivenInPlaywright: Under<typeof host, typeof driving>;

declare const drivenInVitest: Under<typeof vitestHost, typeof driving>;

declare const restingInVitest: Under<typeof vitestHost, typeof resting>;

export const drivenRun: Record<keyof typeof driving, "runs"> = drivenInPlaywright;

export const drivenLack: Record<keyof typeof driving, "lacks"> = drivenInVitest;

export const restingRun: Record<keyof typeof resting, "runs"> = restingInVitest;

// @ts-expect-error -- The page is the host's, so a check takes none.
export const pageGiven = Audit.checkInteractions(page, controls);

// The check fails as its action does, and needs what that needs.
declare const action: Effect.Effect<string, "stopped", FileSystem.FileSystem>;

export const focusOfAction = Audit.focusKept(action);

export const keepsFocus = Audit.checkFocusKept(action);

type Needed = Audit.Host | FileSystem.FileSystem;

export const failsAsAction: [
  Audit.AuditError | "stopped",
  Audit.GeometryFailed | Audit.AuditError | "stopped",
] extends [Effect.Error<typeof focusOfAction>, Effect.Error<typeof keepsFocus>]
  ? true
  : never = true;

export const needsAsAction: [Needed, Needed] extends [
  Effect.Services<typeof focusOfAction>,
  Effect.Services<typeof keepsFocus>,
]
  ? true
  : never = true;

export const givesAll: [ReadonlyArray<Audit.GeometryFinding>, void] extends [
  Effect.Success<typeof focusOfAction>,
  Effect.Success<typeof keepsFocus>,
]
  ? true
  : never = true;

// They give, fail with and need no more than that.
export const focusFindings: Effect.Effect<
  ReadonlyArray<Audit.GeometryFinding>,
  Audit.AuditError | "stopped",
  Needed
> = focusOfAction;

export const focusVerdict: Effect.Effect<
  void,
  Audit.GeometryFailed | Audit.AuditError | "stopped",
  Needed
> = keepsFocus;

// An effect of any value fits one of `void`, so the type above does not hold what the check gives.
export const givesNothing: Effect.Success<typeof keepsFocus> extends void ? true : never = true;

// A call would infer an effect of unknown types, and one that names its types would not try an
// overload without type parameters. As a function of options it fits if any of its signatures does.
type TakesOptions = (options: Record<string, never>) => void;

// @ts-expect-error -- The check takes an action, and an object of options is none.
export const checkOfOptions: TakesOptions = Audit.checkFocusKept;

// @ts-expect-error -- So does what gives the findings.
export const findingsOfOptions: TakesOptions = Audit.focusKept;

// @ts-expect-error -- The check has no options after the action.
export const focusWithOptions = Audit.checkFocusKept(action, {});

// @ts-expect-error -- Nor has what gives the findings.
export const findingsWithOptions = Audit.focusKept(action, {});

// A snapshot is a run kept as data: it needs what a run needs, and findings do not fail it.
export const taken: Effect.Effect<Audit.Snapshot, Audit.AuditError, Audit.Host | Audit.Statements> =
  Audit.snapshot("account", { level: "AA" });

export const unnamed = Audit.snapshot();

// @ts-expect-error -- a snapshot's name comes first, and the options after it
export const optionsFirst = Audit.snapshot({ level: "AA" });

// @ts-expect-error -- a snapshot's options are a run's: `kit` is no level
export const kitSnapshot = Audit.snapshot("account", { level: "kit" });

// A comparison fails as its action does and requires what the action requires.
declare const open: Effect.Effect<void, "stuck", FileSystem.FileSystem>;

export const compared: Effect.Effect<
  Audit.PageDiff,
  Audit.AuditError | "stuck",
  Audit.Host | Audit.Statements | FileSystem.FileSystem
> = Audit.compare(open, { before: "menu closed", after: "menu open" }, { rules: ["Edge"] });

// Piped, the action comes first: the comparison takes its name and the runs' options.
export const comparedPiped: Effect.Effect<
  Audit.PageDiff,
  Audit.AuditError | "stuck",
  Audit.Host | Audit.Statements | FileSystem.FileSystem
> = open.pipe(Audit.compare("menu", { level: "AA" }));

// @ts-expect-error -- the sides are named with text
export const numbered = Audit.compare(open, { before: 1, after: 2 });

// @ts-expect-error -- both sides are named, or the comparison is
export const oneSide = Audit.compare(open, { before: "menu closed" });

// @ts-expect-error -- the runs' options are given flat, not under `options`
export const nested = Audit.compare(open, "menu", { options: { rules: ["Edge"] } });

// @ts-expect-error -- the action comes first, and the name after it
export const nameFirst = Audit.compare("menu", open);

// Recording adds a report and requires nothing more.
export const recordedRun: Effect.Effect<
  readonly [ReadonlyArray<Audit.Finding>, Audit.Report],
  Audit.AuditError,
  Audit.Host | Audit.Statements
> = Audit.recorded(Audit.run());

// @ts-expect-error -- a recorded effect gives its value beside the report, not alone
export const alone: Effect.Effect<
  ReadonlyArray<Audit.Finding>,
  Audit.AuditError,
  Audit.Host | Audit.Statements
> = Audit.recorded(Audit.run());

declare const first: Audit.Snapshot;

declare const second: Audit.Snapshot;

export const reported: Audit.Report = Audit.report([first, second]);

// @ts-expect-error -- a report is of snapshots, not of findings
Audit.report(findings);

// A diff of two snapshots is of one page, and a diff of two reports of their pages.
export const pageDiff: Audit.PageDiff = Audit.diff(first, second);

export const reportDiff: Audit.ReportDiff = Audit.diff(reported, reported);

export const pipedDiff: Audit.PageDiff = pipe(first, Audit.diff(second));

export const pipedReports: Audit.ReportDiff = pipe(reported, Audit.diff(reported));

// @ts-expect-error -- a snapshot is compared with a snapshot, and a report with a report
Audit.diff(first, reported);

// @ts-expect-error -- two snapshots give one page's diff, not a report's
export const notOfReports: Audit.ReportDiff = Audit.diff(first, second);

// A change narrows by its tag, and a refusal's reason by its own.
export const trends: ReadonlyArray<Audit.ChangeTrend> = pageDiff.findings.flatMap((change) =>
  Audit.FindingDiff.guards.Changed(change) ? [change.trend] : [],
);

// @ts-expect-error -- a finding that was added has no before
export type AddedBefore = Extract<Audit.FindingDiff, { readonly _tag: "Added" }>["before"];

export const held: Effect.Effect<void, Audit.AuditFailed> = Audit.checkSnapshot(first);

// @ts-expect-error -- a report is held a snapshot at a time
export const heldReport = Audit.checkSnapshot(reported);

// A policy allows a reason by its tag, an axis of the context by its name.
export const checkedPage: Effect.Effect<void, Audit.AuditDiffFailed> = Audit.checkDiff(pageDiff);

export const checkedReport: Effect.Effect<void, Audit.AuditDiffFailed> = Audit.checkDiff(
  reportDiff,
  {
    allow: ["PageAdded", "Added"],
    allowContextChanges: ["scheme"],
    allowUncheckedStatements: true,
  },
);

export const checkedAfter: Effect.Effect<
  void,
  Audit.AuditError | Audit.AuditDiffFailed | "stuck",
  Audit.Host | Audit.Statements | FileSystem.FileSystem
> = open.pipe(Audit.compare("menu"), Effect.flatMap(Audit.checkDiff({ allow: ["Removed"] })));

export const checkedDirectly = open.pipe(Audit.compare("menu"), Effect.flatMap(Audit.checkDiff));

// @ts-expect-error -- `Regressed` is no reason a diff is refused for
export const regressed = Audit.checkDiff(pageDiff, { allow: ["Regressed"] });

// @ts-expect-error -- a context is allowed to change by its axes, in `allowContextChanges`
export const contextAllowed = Audit.checkDiff(pageDiff, { allow: ["ContextChanged"] });

// @ts-expect-error -- `zoom` is no axis of the context
export const zoomed = Audit.checkDiff(pageDiff, { allowContextChanges: ["zoom"] });

// @ts-expect-error -- a snapshot is no diff
export const checkedSnapshot = Audit.checkDiff(first);

// A page held to its kept snapshot requires the snapshots, and names every way it fails.
export const against: Effect.Effect<
  Audit.PageDiff,
  Audit.AuditError | Audit.AuditReportError | Audit.AuditDiffFailed,
  Audit.Host | Audit.Statements | Audit.Snapshots
> = Audit.checkAgainst("account", { level: "AA", policy: { allow: ["Removed"] } });

// @ts-expect-error -- a program that provides no snapshots leaves them required
// @effect-diagnostics-next-line missingEffectContext:off -- tsgo repeats the type error this test expects
export const unkept: Effect.Effect<Audit.PageDiff, unknown, Audit.Host | Audit.Statements> =
  Audit.checkAgainst("account");

// @ts-expect-error -- the policy is under `policy`, beside the run's options
export const policyBeside = Audit.checkAgainst("account", { allow: ["Removed"] });

// @ts-expect-error -- the policy is named `policy` here as in `checkDiff`, not `diff`
export const policyAsDiff = Audit.checkAgainst("account", { diff: { allow: ["Removed"] } });

export const keptInFiles: Layer.Layer<Audit.Snapshots, never, FileSystem.FileSystem | Path.Path> =
  Audit.layerSnapshotsFile("test/snapshots", { update: true });

// The memory layer fails to build where two of its snapshots have one key.
export const keptInMemory: Layer.Layer<Audit.Snapshots, Audit.AuditReportError> =
  Audit.layerSnapshotsMemory([first]);

// @ts-expect-error -- so a program that provides it may fail with `AuditReportError`
export const keptForSure: Layer.Layer<Audit.Snapshots> = Audit.layerSnapshotsMemory([first]);

// Vitest's own `commands` are what the Vitest layer calls, and it needs no files of its own.
export const keptThroughVitest: Layer.Layer<Audit.Snapshots> = Audit.layerSnapshotsVitest(
  commands,
  "test/snapshots",
  { update: true },
);

// @ts-expect-error -- the Vitest layer takes `commands`, not the `page` a host takes
Audit.layerSnapshotsVitest(page, "test/snapshots");

// @ts-expect-error -- the file layer keeps its snapshots in a directory it is given
Audit.layerSnapshotsFile({ update: true });

// A file is read as what it keeps and written from the same.
export const readBack: Effect.Effect<
  Audit.Snapshot,
  Audit.AuditReportError,
  FileSystem.FileSystem
> = Audit.readSnapshot("account.json");

export const written: Effect.Effect<
  void,
  Audit.AuditReportError,
  FileSystem.FileSystem | Path.Path
> = Audit.writeSnapshot("account.json", first);

export const reportBack: Effect.Effect<
  Audit.Report,
  Audit.AuditReportError,
  FileSystem.FileSystem
> = Audit.readReport("report.json");

// @ts-expect-error -- a report is written with writeReport
export const reportAsSnapshot = Audit.writeSnapshot("account.json", reported);

// @ts-expect-error -- a snapshot is written with writeSnapshot
export const snapshotAsReport = Audit.writeReport("report.json", first);

// @ts-expect-error -- a snapshot read from a file is no report
export const notReport: Effect.Effect<Audit.Report, Audit.AuditReportError, FileSystem.FileSystem> =
  Audit.readSnapshot("account.json");

// The formatters print each artifact, and are formatters of effect.
export const text: string = Audit.formatText(pageDiff);

export const markdown: string = Audit.formatMarkdown(reported);

export const formatters: ReadonlyArray<Formatter.Formatter<Audit.Reportable>> = [
  Audit.formatText,
  Audit.formatMarkdown,
];

export const printed: ReadonlyArray<string> = [first, reported, pageDiff, reportDiff].map(
  Audit.formatText,
);

// @ts-expect-error -- a formatter prints an artifact; a finding has its own message
Audit.formatText(findings);

// @ts-expect-error -- an error is printed by its message
Audit.formatMarkdown(failed);

// The HTML document is text, of the artifacts the other formatters print. What it takes of a
// run's screenshots follows the artifact: one bundle for a snapshot or a report, a bundle for
// each side of a diff. Each refused shape is refused as written in the call and as carried in a
// variable, which no excess property check reads.
declare const bundle: Audit.ArtifactBundle;

declare const kept: Audit.ArtifactBundle | undefined;

declare const either: Audit.Snapshot | Audit.Report;

declare const eitherDiff: Audit.PageDiff | Audit.ReportDiff;

declare const unknownKind: Audit.Reportable;

declare const linked: boolean;

export const html: string = Audit.formatHtml(first);

export const htmlTitled: string = Audit.formatHtml(unknownKind, { title: "Release" });

// A snapshot or a report: one bundle, and one directory its images are linked under.
export const htmlOptions: Audit.HtmlOptions<Audit.Snapshot> = { artifacts: bundle, links: "shots" };

export const htmlOfReport: string = Audit.formatHtml(either, { artifacts: bundle, links: "shots" });

// A bundle that may be absent is given as it is where nothing is linked.
export const htmlOfKept: string = Audit.formatHtml(reported, { title: "Nightly", artifacts: kept });

// @ts-expect-error -- a link names a file of the bundle, and this bundle may be absent
Audit.formatHtml(reported, { artifacts: kept, links: "shots" });

// @ts-expect-error -- a link names a file of a bundle, and none is given
Audit.formatHtml(first, { links: "shots" });

const linksAlone = { links: "shots" };

// @ts-expect-error -- the same through a variable
Audit.formatHtml(first, linksAlone);

// @ts-expect-error -- a snapshot has no sides: its screenshots are one bundle
Audit.formatHtml(first, { artifacts: { before: bundle, after: bundle } });

const bothSides = { artifacts: { before: bundle, after: bundle } };

// @ts-expect-error -- the same through a variable
Audit.formatHtml(reported, bothSides);

// A diff: a bundle for each side, one of them at least, and a link for a side that has one.
export const htmlOfDiff: string = Audit.formatHtml(reportDiff, {
  title: "Release",
  artifacts: { before: bundle, after: bundle },
  links: { before: "before", after: "after" },
});

export const htmlOfSides: string = Audit.formatHtml(eitherDiff, bothSides);

export const htmlOfOneSide: Audit.HtmlOptions<Audit.PageDiff> = { artifacts: { after: bundle } };

export const htmlOfBefore: string = Audit.formatHtml(pageDiff, {
  artifacts: { before: bundle },
  links: { before: "old" },
});

// The other side may be absent, and is given as it is.
export const htmlOfAfter: string = Audit.formatHtml(reportDiff, {
  artifacts: { before: kept, after: bundle },
  links: { after: "new" },
});

// Where nothing is linked, `links` may be given empty or with each side absent, whichever side
// holds the bundle: a caller that builds its options in one place gives no link by leaving the
// sides out.
export const htmlOfEitherSide: string = Audit.formatHtml(pageDiff, {
  artifacts: linked ? { before: bundle } : { after: bundle },
  links: {},
});

export const htmlOfNoLink: string = Audit.formatHtml(reportDiff, {
  artifacts: linked ? { before: bundle, after: kept } : { before: kept, after: bundle },
  links: { before: undefined, after: undefined },
});

const unlinked = { artifacts: linked ? { before: bundle } : { after: bundle }, links: {} };

export const htmlOfUnlinked: string = Audit.formatHtml(eitherDiff, unlinked);

// @ts-expect-error -- which side has the bundle is not known, so neither is linked
Audit.formatHtml(pageDiff, {
  artifacts: linked ? { before: bundle } : { after: bundle },
  links: { before: "old" },
});

// @ts-expect-error -- an empty `links` gives no side: one is still needed
Audit.formatHtml(reportDiff, { artifacts: { before: kept, after: kept }, links: {} });

// @ts-expect-error -- and links nothing where no screenshots are given
Audit.formatHtml(reportDiff, { links: { before: "old" } });

// What `artifacts` and `links` take, read from the type, is what a call takes.
export const htmlOfGiven = (
  artifacts: Audit.HtmlOptions<Audit.ReportDiff>["artifacts"],
  links: Audit.HtmlOptions<Audit.ReportDiff>["links"],
): ReadonlyArray<string> => [
  Audit.formatHtml(reportDiff, { artifacts }),
  Audit.formatHtml(reportDiff, { artifacts: { before: bundle, after: bundle }, links }),
];

// A caller's own function passes on the options of the artifact it is given.
export const htmlOf = <T extends Audit.Reportable>(
  value: T,
  options: Audit.HtmlOptions<T>,
): string => Audit.formatHtml(value, options);

export const htmlOfOwn: string = htmlOf(reportDiff, { artifacts: { after: bundle } });

// @ts-expect-error -- one bundle of both sides is given under each side's name
Audit.formatHtml(pageDiff, { artifacts: bundle });

const oneBundle = { artifacts: bundle };

// @ts-expect-error -- the same through a variable
Audit.formatHtml(reportDiff, oneBundle);

// @ts-expect-error -- a diff given screenshots is given one side's at least
Audit.formatHtml(reportDiff, { artifacts: {} });

// @ts-expect-error -- both sides may be absent here, and one is needed
Audit.formatHtml(reportDiff, { artifacts: { before: kept, after: kept } });

// @ts-expect-error -- one directory for both sides is named for each side
Audit.formatHtml(reportDiff, { artifacts: { before: bundle, after: bundle }, links: "shots" });

// @ts-expect-error -- a side is linked where it has a bundle, and the side after has none
Audit.formatHtml(pageDiff, { artifacts: { before: bundle }, links: { after: "new" } });

const linkedWithoutBundle = { artifacts: { before: bundle }, links: { after: "new" } };

// @ts-expect-error -- the same through a variable
Audit.formatHtml(pageDiff, linkedWithoutBundle);

// @ts-expect-error -- a side is linked where it has a bundle, and the side before may have none
Audit.formatHtml(reportDiff, {
  artifacts: { before: kept, after: bundle },
  links: { before: "old" },
});

// An artifact whose kind the type does not say takes a title alone: its screenshots would be a
// bundle or two sides.
export const htmlAnyOptions: Audit.HtmlOptions = { title: "Release" };

// @ts-expect-error -- which shape `artifacts` has depends on a kind this type does not say
Audit.formatHtml(unknownKind, { artifacts: bundle });

// @ts-expect-error -- the same through a variable
Audit.formatHtml(unknownKind, oneBundle);

// @ts-expect-error -- and the same of two sides
Audit.formatHtml(unknownKind, bothSides);

// @ts-expect-error -- nor a link, which names a file of a bundle it cannot be given
Audit.formatHtml(unknownKind, { links: "shots" });

// @ts-expect-error -- the same through a variable
Audit.formatHtml(unknownKind, linksAlone);

// A value typed `any`, as `JSON.parse` gives one, is of an unknown kind too. `any` passes for a
// snapshot, so it would take one bundle, and a diff given one bundle shows no screenshot.
// @ts-expect-error -- a value typed any is not known to be a snapshot or a report
Audit.formatHtml(JSON.parse("{}"), oneBundle);

// @ts-expect-error -- nor to be a diff
Audit.formatHtml(JSON.parse("{}"), bothSides);

declare const snapshotOrDiff: Audit.Snapshot | Audit.PageDiff;

// @ts-expect-error -- a snapshot or a diff is of an unknown kind as well
Audit.formatHtml(snapshotOrDiff, oneBundle);

// Inside a function whose value is typed by a type parameter, the parameter is not yet a kind,
// whatever it extends: the value takes a title alone, and its screenshots are given once it is
// typed as a snapshot or as a diff.
export const htmlOfBounded = <T extends Audit.Snapshot>(value: T): string =>
  Audit.formatHtml(value, { title: "Release" });

export const htmlOfBoundedDiff = <T extends Audit.PageDiff | Audit.ReportDiff>(value: T): string =>
  Audit.formatHtml(value, { title: "Release" });

export const htmlOfBoundedBundle = <T extends Audit.Snapshot>(value: T): string =>
  // @ts-expect-error -- a parameter that extends a snapshot is not known to take one bundle
  Audit.formatHtml(value, { artifacts: bundle });

export const htmlOfBoundedSides = <T extends Audit.PageDiff | Audit.ReportDiff>(value: T): string =>
  // @ts-expect-error -- nor one that extends a diff to take two sides
  Audit.formatHtml(value, { artifacts: { before: bundle, after: bundle } });

export const htmlOfBoundedVariable = <T extends Audit.Snapshot>(value: T): string =>
  // @ts-expect-error -- the same through a variable
  Audit.formatHtml(value, oneBundle);

// @ts-expect-error -- an image is linked where `links` names its directory; `embed` is `writeHtml`'s
Audit.formatHtml(first, { artifacts: bundle, embed: false });

const embedded = { artifacts: bundle, embed: false };

// @ts-expect-error -- the same through a variable
Audit.formatHtml(first, embedded);

// @ts-expect-error -- a side's bundle is under `artifacts`, as `{ before, after }`
Audit.formatHtml(reportDiff, { beforeArtifacts: bundle });

// @ts-expect-error -- the document is of an artifact; a finding has its own message
Audit.formatHtml(findings);

// @ts-expect-error -- screenshots are a bundle `readArtifacts` gives, not the directory's name
Audit.formatHtml(first, { artifacts: "shots" });

// @ts-expect-error -- `inline` is no option: an image is embedded or not
Audit.formatHtml(first, { inline: true });

// Written as a file, it reads each directory itself, and so needs files and paths. Its
// directories follow the artifact as the bundles do.
export const htmlFile: Effect.Effect<
  void,
  Audit.AuditReportError,
  FileSystem.FileSystem | Path.Path
> = Audit.writeHtml("report.html", pageDiff, {
  artifacts: { before: "shots/before", after: "shots/after" },
  embed: false,
});

export const writeOptions: Audit.WriteHtmlOptions<Audit.Report> = {
  title: "Nightly",
  artifacts: "shots",
  embed: false,
};

declare const directory: string | undefined;

// A directory that may be absent is given as it is where the images are held.
export const htmlOfDirectory = Audit.writeHtml("report.html", either, {
  artifacts: directory,
  embed: true,
});

export const htmlOfOneDirectory = Audit.writeHtml("diff.html", eitherDiff, {
  artifacts: { before: directory, after: "shots/after" },
  embed: linked,
});

export const htmlFileTitled = Audit.writeHtml("report.html", unknownKind, { title: "Release" });

// @ts-expect-error -- `embed: false` links the images of a directory, and none is given
export const htmlLinkedNowhere = Audit.writeHtml("report.html", first, { embed: false });

const linkedAlone = { embed: false };

// @ts-expect-error -- the same through a variable
export const htmlLinkedNowhereCarried = Audit.writeHtml("report.html", first, linkedAlone);

// @ts-expect-error -- `embed: false` links the images of a directory, and this one may be absent
export const htmlLinkedMaybe = Audit.writeHtml("report.html", reported, {
  artifacts: directory,
  embed: false,
});

// @ts-expect-error -- one directory of both sides is given under each side's name
export const htmlOfSharedDirectory = Audit.writeHtml("diff.html", pageDiff, { artifacts: "shots" });

const oneDirectory = { artifacts: "shots" };

// @ts-expect-error -- the same through a variable
export const htmlOfSharedDirectoryCarried = Audit.writeHtml("diff.html", reportDiff, oneDirectory);

const twoDirectories = { artifacts: { before: "shots/before", after: "shots/after" } };

// @ts-expect-error -- a report has no sides: its screenshots are in one directory
export const htmlOfReportSides = Audit.writeHtml("report.html", reported, twoDirectories);

// @ts-expect-error -- a diff given screenshots is given one side's at least
export const htmlOfNoSide = Audit.writeHtml("diff.html", reportDiff, { artifacts: {} });

const maybeNoSide = { artifacts: { before: directory, after: directory } };

// @ts-expect-error -- both sides may be absent here, and one is needed
export const htmlOfMaybeNoSide = Audit.writeHtml("diff.html", reportDiff, maybeNoSide);

// @ts-expect-error -- which shape `artifacts` has depends on a kind this type does not say
export const htmlOfUnknownDirectory = Audit.writeHtml("report.html", unknownKind, oneDirectory);

// @ts-expect-error -- and so does whether there is a directory to link
export const htmlOfUnknownEmbedded = Audit.writeHtml("report.html", unknownKind, { embed: true });

// @ts-expect-error -- a value typed any is of an unknown kind too
export const htmlOfAnyDirectory = Audit.writeHtml("report.html", JSON.parse("{}"), oneDirectory);

export const htmlLinked = Audit.writeHtml("report.html", first, {
  artifacts: "shots",
  // @ts-expect-error -- `writeHtml` works out the links from the directories it reads
  links: "shots",
});

const linkedByHand = { artifacts: "shots", links: "shots" };

// @ts-expect-error -- the same through a variable
export const htmlLinkedCarried = Audit.writeHtml("report.html", first, linkedByHand);

// @ts-expect-error -- the file's path comes first, and the artifact after it
export const htmlBackwards = Audit.writeHtml(first, "report.html");

// @ts-expect-error -- `writeHtml` reads a directory; a bundle already read goes to `formatHtml`
export const htmlOfBundle = Audit.writeHtml("report.html", first, { artifacts: bundle });

// @ts-expect-error -- a program that provides no files leaves them required
// @effect-diagnostics-next-line missingEffectContext:off -- tsgo repeats the type error this test expects
export const htmlNowhere: Effect.Effect<void, Audit.AuditReportError> = Audit.writeHtml(
  "report.html",
  first,
);

// Screenshots are kept by a layer beside the host: in files, which needs them, or in memory,
// which gives the bundle to the test.
export const shotsInFiles: Layer.Layer<never, never, FileSystem.FileSystem | Path.Path> =
  Audit.layerArtifactsFile("test/shots", { capture: "findings" });

export const shotsInMemory: Layer.Layer<Audit.MemoryArtifacts> = Audit.layerArtifactsMemory({
  capture: "page",
});

export const heldShots: Effect.Effect<
  readonly [Audit.Snapshot, Audit.ArtifactBundle],
  Audit.AuditError,
  Audit.Host | Audit.Statements | Audit.MemoryArtifacts
> = Effect.all([Audit.snapshot("account"), Audit.MemoryArtifacts]);

// @ts-expect-error -- the file layer keeps its screenshots in a directory it is given
Audit.layerArtifactsFile({ capture: "both" });

// @ts-expect-error -- `all` is no capture: the page, the findings or both
Audit.layerArtifactsMemory({ capture: "all" });

// @ts-expect-error -- the memory layer keeps no directory
Audit.layerArtifactsMemory("test/shots");

export const shotsBack: Effect.Effect<
  Audit.ArtifactBundle,
  Audit.AuditReportError,
  FileSystem.FileSystem | Path.Path
> = Audit.readArtifacts("test/shots");

export const pageShot: Uint8Array | null | undefined = bundle.get(first.key)?.pagePng;

// The sink a layer provides is the package's own.
// @ts-expect-error -- `Artifacts` is not exported: the layers are its constructors
export type Sink = typeof Audit.Artifacts;

// @ts-expect-error -- a bundle is read from one directory
export const shotsOfTwo = Audit.readArtifacts(["before", "after"]);

// @ts-expect-error -- what was read is a bundle of screenshots, not a report
export const shotsAsReport: Effect.Effect<
  Audit.Report,
  Audit.AuditReportError,
  FileSystem.FileSystem | Path.Path
> = Audit.readArtifacts("test/shots");

// A recording is attached to the snapshot it is of, by where it was saved.
export const attached: Effect.Effect<void, Audit.AuditReportError> = Audit.attachMedia(first, {
  video: "videos/account.webm",
  trace: "traces/account.zip",
});

// @ts-expect-error -- a recording is named by its path
export const numberedVideo = Audit.attachMedia(first, { video: 1 });

// @ts-expect-error -- a recording is of a snapshot, not of a report
export const reportTrace = Audit.attachMedia(reported, { trace: "trace.zip" });

// The screenshot files of a diff's two sides are compared from a bundle for each, whichever
// argument comes first.
export const screenshots: Audit.ScreenshotDiff = Audit.diffScreenshots(reportDiff, {
  before: bundle,
  after: bundle,
});

export const pipedScreenshots: Audit.ScreenshotDiff = pipe(
  pageDiff,
  Audit.diffScreenshots({ before: bundle, after: bundle }),
);

// The diff of `compare` maps to its screenshots with the one bundle its layer holds.
export const comparedScreenshots: Effect.Effect<
  Audit.ScreenshotDiff,
  Audit.AuditError | "stuck",
  Audit.Host | Audit.Statements | FileSystem.FileSystem
> = open.pipe(
  Audit.compare("menu"),
  Effect.map(Audit.diffScreenshots({ before: bundle, after: bundle })),
);

export const screenshotCounts: Audit.ScreenshotDiffSummary = screenshots.summary;

export const screenshotPages: ReadonlyArray<Audit.PageScreenshots> = screenshots.pages;

// Every status is named, and no other is one.
export const byStatus = {
  Identical: 0,
  Differs: 0,
  NotCompared: 0,
} satisfies Record<Audit.ScreenshotStatus, number>;

// @ts-expect-error -- a page's files are identical, differ or were not compared
export const redrawn: Audit.ScreenshotStatus = "Redrawn";

// @ts-expect-error -- the comparison takes a bundle for each side
Audit.diffScreenshots(reportDiff, { before: bundle });

// @ts-expect-error -- one bundle of both sides is given under each side's name
Audit.diffScreenshots(pageDiff, bundle);

// @ts-expect-error -- the files compared are a diff's two sides; a report has one
Audit.diffScreenshots(reported, { before: bundle, after: bundle });

// @ts-expect-error -- a side is a bundle `readArtifacts` gives, not the directory's name
Audit.diffScreenshots(reportDiff, { before: "shots/before", after: "shots/after" });

// The text and Markdown formatters print the comparison, and a diff with it through one call
// each, while they stay formatters of the artifacts alone.
export const screenshotsText: string = Audit.formatText(screenshots);

export const diffWithScreenshots: string = [reportDiff, screenshots]
  .map(Audit.formatMarkdown)
  .join("\n\n");

export const widened: Formatter.Formatter<Audit.Reportable | Audit.ScreenshotDiff> =
  Audit.formatText;

// @ts-expect-error -- the HTML document compares the files of the bundles it is given
Audit.formatHtml(screenshots);

// @ts-expect-error -- the comparison is no artifact: `ReportableJson` keeps none as a file
export const screenshotsKept: Audit.Reportable = screenshots;
