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
};

// A group at rest needs no driver, nor does one whose type does not say whether it is driven.
const resting = {
  group: Audit.checkGroup({ ...controls, states: "rest" }),
  row: Audit.checkGroup(Audit.controlRow({ root: "#bar" })),
  tabs: Audit.checkGroup({ ...tabsContract, states: "rest" }),
  coverage: Audit.auditGroup(controls),
  each: Effect.forEach([controls], (group) => Audit.checkGroup(group)),
  controls: Audit.checkControls({ root: "main" }),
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

// `focusKept` and `checkFocusKept` require no driver and propagate the action's error and services.
declare const action: Effect.Effect<string, "stopped", FileSystem.FileSystem>;

export const focusOfAction: Effect.Effect<
  ReadonlyArray<Audit.GeometryFinding>,
  Audit.AuditError | "stopped",
  Audit.Host | FileSystem.FileSystem
> = Audit.focusKept(action);

export const keepsFocus: Effect.Effect<
  void,
  Audit.GeometryFailed | Audit.AuditError | "stopped",
  Audit.Host | FileSystem.FileSystem
> = Audit.checkFocusKept(action);

// @ts-expect-error -- The check takes no options after the action.
export const focusWithOptions = Audit.checkFocusKept(action, {});

// @ts-expect-error -- Nor does what gives the findings.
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

export const html: string = Audit.formatHtml(first);

export const htmlTitled: string = Audit.formatHtml(unknownKind, { title: "Release" });

// A snapshot or a report: one bundle, and one directory its images are linked under.
export const htmlOptions: Audit.HtmlOptions<Audit.Snapshot> = { artifacts: bundle, links: "shots" };

export const htmlOfReport: string = Audit.formatHtml(either, { artifacts: bundle, links: "shots" });

export const htmlOfKept: string = Audit.formatHtml(reported, { title: "Nightly", artifacts: kept });

// @ts-expect-error -- a snapshot has no sides: its screenshots are one bundle
Audit.formatHtml(first, { artifacts: { before: bundle, after: bundle } });

const bothSides = { artifacts: { before: bundle, after: bundle } };

// @ts-expect-error -- the same through a variable
Audit.formatHtml(reported, bothSides);

// A diff: a bundle for each side, and optional link directories.
export const htmlOfDiff: string = Audit.formatHtml(reportDiff, {
  title: "Release",
  artifacts: { before: bundle, after: bundle },
  links: { before: "before", after: "after" },
});

export const htmlOfSides: string = Audit.formatHtml(eitherDiff, bothSides);

export const htmlOfOneSide: Audit.HtmlOptions<Audit.PageDiff> = { artifacts: { after: bundle } };

// A caller's own function passes on the options of the artifact it is given.
export const htmlOf = <T extends Audit.Reportable>(
  value: T,
  options: Audit.HtmlOptions<T>,
): string => Audit.formatHtml(value, options);

export const htmlOfOwn: string = htmlOf(reportDiff, { artifacts: { after: bundle } });

// @ts-expect-error -- one bundle of both sides is given under each side's name
Audit.formatHtml(pageDiff, { artifacts: bundle });

// @ts-expect-error -- one directory for both sides is named for each side
Audit.formatHtml(reportDiff, { artifacts: { before: bundle, after: bundle }, links: "shots" });

// An artifact whose kind the type does not say takes a title alone.
export const htmlAnyOptions: Audit.HtmlOptions = { title: "Release" };

// @ts-expect-error -- which shape `artifacts` has depends on a kind this type does not say
Audit.formatHtml(unknownKind, { artifacts: bundle });

// @ts-expect-error -- and the same of two sides
Audit.formatHtml(unknownKind, bothSides);

// @ts-expect-error -- nor a link, which names a file of a bundle it cannot be given
Audit.formatHtml(unknownKind, { links: "shots" });

// @ts-expect-error -- a snapshot or a diff is of an unknown kind as well
Audit.formatHtml(snapshotOrDiff, { artifacts: bundle });

// @ts-expect-error -- the document is of an artifact; a finding has its own message
Audit.formatHtml(findings);

// @ts-expect-error -- screenshots are a bundle `readArtifacts` gives, not the directory's name
Audit.formatHtml(first, { artifacts: "shots" });

// Written as a file, it reads each directory itself, and so needs files and paths.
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

export const htmlFileTitled = Audit.writeHtml("report.html", unknownKind, { title: "Release" });

// @ts-expect-error -- one directory of both sides is given under each side's name
export const htmlOfSharedDirectory = Audit.writeHtml("diff.html", pageDiff, { artifacts: "shots" });

export const htmlOfReportSides = Audit.writeHtml("report.html", reported, {
  // @ts-expect-error -- a report has no sides: its screenshots are in one directory
  artifacts: { before: "shots/before", after: "shots/after" },
});

export const htmlOfUnknownDirectory = Audit.writeHtml("report.html", unknownKind, {
  // @ts-expect-error -- which shape `artifacts` has depends on a kind this type does not say
  artifacts: "shots",
});

// @ts-expect-error -- `writeHtml` reads a directory; a bundle already read goes to `formatHtml`
export const htmlOfBundle = Audit.writeHtml("report.html", first, { artifacts: bundle });

// @ts-expect-error -- a program that provides no files leaves them required
// @effect-diagnostics-next-line missingEffectContext:off -- tsgo repeats the type error this test expects
export const htmlNowhere: Effect.Effect<void, Audit.AuditReportError> = Audit.writeHtml(
  "report.html",
  first,
);

declare const snapshotOrDiff: Audit.Snapshot | Audit.PageDiff;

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
