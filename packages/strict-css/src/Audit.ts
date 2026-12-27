import type { ContentOptions } from "./internal/audit/content.ts";
import type { DiffPolicy } from "./internal/audit/diff.ts";
import type { Options } from "./internal/audit/options.ts";
import type { Capture } from "./internal/audit/page/pixels.ts";
import type { Box as Rect, Registry } from "./internal/audit/protocol.ts";

/**
 * The accessibility audit of a page in a browser: what needs layout, focus and animations, which
 * the build does not read yet and axe-core leaves out. Control edges, keyboard focus, pointer
 * targets, reflow, clipped text, movement under reduced motion, state under forced colors, and
 * class declarations a style attribute shadows.
 *
 * A test provides a host, `Audit.layerVitest(page)` in Vitest browser mode or
 * `Audit.layerPlaywright(page)` from Node, each with the options every run starts from, and runs
 * `Audit.run` for the findings as data or `Audit.check` to fail with them. The checks are an
 * Effect program that runs in the page and answers in JSON, which the host decodes into the
 * finding classes below. Where computed styles give no color, over an image, a gradient or a
 * translucent layer, and to see what focus changes, the program reads the page's pixels through
 * the host's screenshots.
 *
 * A run is also kept as data. `Audit.snapshot` gives what one run measured, `Audit.diff` what
 * changed between two, and `Audit.checkDiff` fails where a policy refuses the change;
 * `Audit.compare` gives the diff across an action, `Audit.checkAgainst` holds a page to the
 * snapshot a `Snapshots` layer keeps for it, and `Audit.recorded` collects the snapshots of
 * every run in an effect as one report. `Audit.formatText`, `Audit.formatMarkdown` and
 * `Audit.formatHtml` print each of them, and `Audit.diffScreenshots` says which screenshot files
 * the two sides of a diff share.
 *
 * Test code only: no view imports this module, and nothing of it reaches an app's bundle.
 *
 * @since 0.1.0
 */
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as FileSystem from "effect/FileSystem";
import * as Function from "effect/Function";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";
import * as SchemaIssue from "effect/SchemaIssue";
import * as Struct from "effect/Struct";

import { Artifacts, saveArtifacts } from "./internal/audit/artifacts.ts";
import {
  diffReports,
  diffSnapshots,
  evaluatePageDiff,
  evaluateReportDiff,
  recomputed,
  PageDiff,
  ReportDiff,
} from "./internal/audit/diff.ts";
import { AuditError, AuditErrorReason } from "./internal/audit/error.ts";
import { Finding, RuleName } from "./internal/audit/finding.ts";
import { AuditDiffFailed, emulated, snapshotLabel } from "./internal/audit/format.ts";
import {
  GroupContract,
  type GeometryOptions as MeasuredGeometry,
  type ControlGroup,
  type Measurement,
  type GeometryFinding,
  type StabilityOptions,
  Issue,
  Command,
  Reply,
  prefix as geometryPrefix,
} from "./internal/audit/geometry.ts";
import { type Layout, LayoutJson, layoutRequest } from "./internal/audit/layout.ts";
import { ManifestJson } from "./internal/audit/manifest.ts";
import { merge, OptionsSchema } from "./internal/audit/options.ts";
import {
  AuditedPage,
  keyPrefix,
  RequestJson,
  Response,
  ResponseJson,
  statementCoverageOf,
  StatementsRead,
} from "./internal/audit/protocol.ts";
import {
  boundaries,
  readScenario,
  type Scenario,
  type ScenarioFixture,
} from "./internal/audit/scenarios.ts";
import {
  AuditReportError,
  AuditReportErrorReason,
  Report,
  reportOf,
  resolveOptions,
  Snapshot,
} from "./internal/audit/snapshot.ts";
import { Snapshots } from "./internal/audit/snapshots.ts";

/**
 * The finding classes, one per rule, and their union `Finding`: a tagged union of Schema, so
 * `Finding.guards.Target` refines to one tag, `Finding.isAnyOf(["Edge", "Unmeasured"])` to
 * several, and `Finding.match` takes one case a tag.
 *
 * @since 0.1.0
 * @category findings
 */
export {
  Clipped,
  ClippedReason,
  Edge,
  EdgeReason,
  Field,
  Finding,
  Flashes,
  FlashesReason,
  Focus,
  FocusReason,
  Hex,
  Inline,
  InlineReason,
  Motion,
  MotionReason,
  Nesting,
  NestingReason,
  Reflow,
  ReflowReason,
  RuleName,
  State,
  StateReason,
  Statement,
  StatementKind,
  StatementReason,
  Target,
  TargetReason,
  Unmeasured,
  UnmeasuredReason,
} from "./internal/audit/finding.ts";

/**
 * The build's statements as the audit reads them: what each look and recipe states, by the
 * classes an element drawn with it holds. The plugin writes it as
 * `.vite/strict-css-statements.json` of the client's output, and serves it in dev.
 *
 * @since 0.1.0
 * @category statements
 */
export { Manifest } from "./internal/audit/manifest.ts";

/**
 * The statements a run has: read, or left unread for a reason.
 *
 * @since 0.1.0
 * @category statements
 */
export { StatementsRead } from "./internal/audit/protocol.ts";

/**
 * The page a run measured: its URL, and the scheme, motion, forced colors, pointer and width
 * the browser emulated. `AuditFailed` carries it.
 *
 * @since 0.1.0
 * @category findings
 */
export { AuditedPage } from "./internal/audit/protocol.ts";

/**
 * What kept the audit from measuring the page, and the schema of its reasons.
 *
 * @since 0.1.0
 * @category errors
 */
export { AuditError, AuditErrorReason } from "./internal/audit/error.ts";

/**
 * What a run checks, and how two options merge.
 *
 * @since 0.1.0
 * @category options
 */
export { merge, OptionsSchema } from "./internal/audit/options.ts";

export type { Options } from "./internal/audit/options.ts";

/**
 * The browser contexts to run the audit in, as data.
 *
 * @since 0.1.0
 * @category variations
 */
export { variation, variationOf, variations } from "./internal/audit/variation.ts";

export type {
  Context as VariationContext,
  Name as VariationName,
  Variation,
} from "./internal/audit/variation.ts";

/**
 * What one run measured, as data that is kept and compared. A `Snapshot` holds the page and what
 * was emulated, the options as the run resolved them, which rules were checked (`RuleCoverage`)
 * and whether the build's statements were (`StatementCoverage`), and each finding as a
 * `FindingObservation`: the finding with its `Subject`, the element by its id or by a selector,
 * which tells one element's findings from another's whatever their labels. `Observation` is an
 * input `auditGroup` logged.
 *
 * @since 0.3.0
 * @category snapshots
 */
export {
  Box,
  Observation as FindingObservation,
  RuleCoverage,
  StatementCoverage,
  Subject,
} from "./internal/audit/protocol.ts";

/**
 * A `Snapshot` and a `Report`, the snapshots of several pages or variations, with their schemas
 * as text (`SnapshotJson`, `ReportJson`). `snapshot.key` is the name and the variation as one
 * string, which pairs snapshots in a diff and names the files kept of one; `summary` counts
 * the findings by rule, reason, criterion and subject, and a report's also by page, with what
 * its pages share. `AuditReportError` is what a file or a kept snapshot fails with, and
 * `AuditReportErrorReason` the schema of its reasons.
 *
 * @since 0.3.0
 * @category snapshots
 */
export {
  AuditReportError,
  AuditReportErrorReason,
  Report,
  ReportJson,
  ReportSummary,
  ResolvedOptions,
  Snapshot,
  SnapshotJson,
  snapshotKey,
  SnapshotSummary,
} from "./internal/audit/snapshot.ts";

/**
 * What changed between two snapshots (`PageDiff`) or two reports (`ReportDiff`). Each finding is
 * a `FindingDiff`: added, removed, unchanged, changed with a `FieldDelta` for each field and a
 * `ChangeTrend` when measures change, or ambiguous where several findings of one kind on one
 * subject cannot be paired without a guess. Beside the findings a diff says what else differs
 * between its sides: the context, the options, the rules' coverage and the statements'.
 * `DiffFailureReason` is why a policy refuses a diff, and `AuditDiffFailed` the error that
 * carries the reasons.
 *
 * @since 0.3.0
 * @category diffs
 */
export {
  ChangeTrend,
  ContextAxis,
  ContextChange,
  CoverageChange,
  DiffFailureReason,
  FieldDelta,
  FindingDiff,
  OptionChange,
  PageDiff,
  PageDiffJson,
  ReportDiff,
  ReportDiffJson,
  StatementDiff,
} from "./internal/audit/diff.ts";

/**
 * What `checkDiff` lets through (`DiffPolicy`), and the counts of a diff's changes.
 *
 * @since 0.3.0
 * @category diffs
 */
export type { DiffPolicy, DiffSummary, ReportDiffSummary } from "./internal/audit/diff.ts";

/**
 * What changed between the screenshot files of a diff's two sides: `diffScreenshots` takes the
 * diff and each side's `ArtifactBundle`, and gives a `ScreenshotDiff` of the compared pages in
 * the diff's order, each `Identical`, `Differs` or `NotCompared`, with their counts as `summary`.
 * Each side is looked up by its own snapshot's key, so the diff of `compare`, whose two snapshots
 * one artifacts layer captured, takes that layer's bundle as both sides. The comparison is of
 * the PNG files' bytes, not of decoded pixels, and no policy reads it. `formatText` and
 * `formatMarkdown` print it.
 *
 * @since 0.4.0
 * @category diffs
 */
export { diffScreenshots, ScreenshotDiff } from "./internal/audit/screenshots.ts";

/**
 * One page of a `ScreenshotDiff` (`PageScreenshots`), how its two files stand
 * (`ScreenshotStatus`), and the counts (`ScreenshotDiffSummary`).
 *
 * @since 0.4.0
 * @category diffs
 */
export type {
  PageScreenshots,
  ScreenshotDiffSummary,
  ScreenshotStatus,
} from "./internal/audit/screenshots.ts";

/**
 * A snapshot, a report or a diff as text for a terminal (`formatText`) or as Markdown
 * (`formatMarkdown`), each an `effect/Formatter`. `Reportable` is the union of what they print,
 * and `ReportableJson` its schema as text. Both also print a `ScreenshotDiff`, as the section
 * that follows its diff: `[diff, screenshots].map(Audit.formatMarkdown).join("\n\n")`.
 *
 * @since 0.3.0
 * @category formatting
 */
export {
  AuditDiffFailed,
  formatMarkdown,
  formatText,
  Reportable,
  ReportableJson,
} from "./internal/audit/format.ts";

/**
 * A snapshot, a report or a diff as one HTML document that loads nothing: `formatHtml` gives its
 * text and `writeHtml` writes it as a file. Given what `layerArtifactsFile` or
 * `layerArtifactsMemory` captured, each finding is boxed on its page's screenshot, and a diff
 * shows its two sides beside each other or one over the other. A report's diff leaves out the two
 * page images of a page where both are one file and the page has no finding. Every string of a
 * page is written as text.
 *
 * @since 0.3.0
 * @category formatting
 */
export { formatHtml, writeHtml } from "./internal/audit/html.ts";

/**
 * What `formatHtml` and `writeHtml` take beside an artifact of type `T`. The screenshots follow
 * its kind: one bundle or directory for a snapshot or a report, `{ before, after }` with one side
 * at least for a diff, and none for an artifact typed `Reportable`, `any` or by a type parameter,
 * which takes a `title` alone.
 *
 * @since 0.3.0
 * @category formatting
 */
export type { HtmlOptions, WriteHtmlOptions } from "./internal/audit/html.ts";

/**
 * Snapshots and reports as files, and the snapshots a test holds its pages to. A file is decoded
 * strictly, a field this version does not know refused, and written whole or not at all; each
 * fails with `AuditReportError`. `Snapshots` is what `checkAgainst` reads and writes:
 * `layerSnapshotsFile(directory)` keeps a file a snapshot, `layerSnapshotsVitest(commands,
 * directory)` keeps the same files from a test in Vitest browser mode, and
 * `layerSnapshotsMemory()` holds them for a test. Each takes `{ update: true }` to record what a
 * run measures.
 *
 * @since 0.3.0
 * @category snapshots
 */
export {
  layerSnapshotsFile,
  layerSnapshotsMemory,
  layerSnapshotsVitest,
  readReport,
  readSnapshot,
  Snapshots,
  writeReport,
  writeSnapshot,
} from "./internal/audit/snapshots.ts";

/**
 * What a layer of `Snapshots` takes, and what `layerSnapshotsVitest` calls on Vitest's `commands`.
 *
 * @since 0.3.0
 * @category snapshots
 */
export type { SnapshotsOptions, VitestCommands } from "./internal/audit/snapshots.ts";

/**
 * Save screenshots beside snapshots with `layerArtifactsFile` or read them in a test through
 * `MemoryArtifacts` with `layerArtifactsMemory`. Both capture the viewport and finding crops
 * by default. Without either layer a run takes only the screenshots its rules need. A run that
 * measured the page and could not save them fails with `AuditError` of reason
 * `ArtifactsUnsaved`. `readArtifacts` reads a directory back as an `ArtifactBundle`, and
 * `attachMedia` records where a video or a trace was saved.
 *
 * @since 0.3.0
 * @category artifacts
 */
export {
  attachMedia,
  CaptureMode,
  FindingArtifact,
  layerArtifactsFile,
  layerArtifactsMemory,
  MediaAttachment,
  MemoryArtifacts,
  readArtifacts,
  SnapshotArtifacts,
  SnapshotArtifactsJson,
} from "./internal/audit/artifacts.ts";

/**
 * @since 0.3.0
 * @category artifacts
 */
export type {
  ArtifactBundle,
  ArtifactsOptions,
  LoadedSnapshotArtifacts,
} from "./internal/audit/artifacts.ts";

/**
 * The findings of a run that found any. Findings are no failure of the audit, so this is an
 * error of its own beside `AuditError`.
 *
 * @since 0.1.0
 * @category errors
 */
export class AuditFailed extends Schema.TaggedError<
  AuditFailed,
  { readonly brand: unique symbol }
>()("AuditFailed", {
  findings: Schema.Array(Finding),
  /** Why the build's statements were not checked, where they were not. */
  unchecked: Schema.NullOr(Schema.String),
  /**
   * Where the page was and what the browser emulated, to reproduce the run: under Vitest, the
   * test file and the instance; under Playwright, the page's URL.
   */
  page: AuditedPage,
}) {
  /**
   * The page and what was emulated; one line a finding, its message; and why the statements
   * were not checked.
   */
  override get message(): string {
    return [
      `${this.page.where} (${emulated(this.page)}):`,
      ...this.findings.map((finding) => finding.message),
      ...(this.unchecked === null
        ? []
        : [`The build's statements were not checked: ${this.unchecked}`]),
    ].join("\n");
  }
}

/**
 * Where a run reads the build's statements, on each run, so a style module compiled after the
 * layer was built is in them. Its constructors are `layerStatementsServer`,
 * `layerStatementsFile` and `layerStatementsNone`.
 *
 * @since 0.1.0
 * @category statements
 */
export class Statements extends Context.Service<
  Statements,
  { readonly read: Effect.Effect<StatementsRead, AuditError> }
>()("@kutur-kit/strict-css/Audit/Statements") {}

const unreadable = (from: string) => (cause: unknown) =>
  new AuditError({
    reason: AuditErrorReason.cases.StatementsUnreadable.make({
      from,
      issue:
        cause instanceof Schema.SchemaError
          ? `it is no manifest of this version of @kutur-kit/strict-css: ${cause.message}`
          : cause instanceof Error
            ? cause.message
            : String(cause),
    }),
  });

const decodeManifest = Schema.decodeUnknownEffect(ManifestJson);

const read = (from: string, text: Effect.Effect<string, AuditError>) =>
  Effect.flatMap(text, (json) =>
    decodeManifest(json).pipe(
      Effect.mapError(unreadable(from)),
      Effect.map((manifest) => StatementsRead.cases.Read.make({ manifest })),
    ),
  );

/**
 * The statements the plugin of `@kutur-kit/strict-css/vite` serves in dev: of every style module
 * the dev server compiled, with the names dev draws. In Vitest browser mode the page's own
 * origin serves them, so `origin` is left out; from Node, it is the dev server's address.
 * Fails each run with `StatementsUnreadable` where nothing serves them.
 *
 * @since 0.1.0
 * @category statements
 */
export const layerStatementsServer = (origin?: string): Layer.Layer<Statements> =>
  Layer.succeed(Statements)({
    read: Effect.suspend(() => {
      const url = `${origin ?? globalThis.location.origin}/@strict-css/statements.json`;

      return read(
        url,
        Effect.tryPromise({
          try: async (signal) => {
            // oxlint-disable-next-line effecttsgo/global-fetch-in-effect -- one request from the test's own page, to its own origin: an HTTP client would be one more layer every test provides for it
            const response = await fetch(url, { signal, cache: "no-store" });

            if (!response.ok) {
              throw new Error(`the server answered ${response.status}: no plugin serves them`);
            }

            return response.text();
          },
          catch: unreadable(url),
        }),
      );
    }),
  });

/**
 * The statements of a build, from its `.vite/strict-css-statements.json`, read on each run.
 *
 * @since 0.1.0
 * @category statements
 */
export const layerStatementsFile = (
  path: string,
): Layer.Layer<Statements, never, FileSystem.FileSystem> =>
  Layer.effect(
    Statements,
    Effect.gen(function* () {
      const fileSystem = yield* FileSystem.FileSystem;

      return Statements.of({
        read: read(path, Effect.mapError(fileSystem.readFileString(path), unreadable(path))),
      });
    }),
  );

/**
 * No statements, and why: for a page no style module of the build draws. The reason is in the
 * message of every `AuditFailed`, so a reader sees what was not checked.
 *
 * @since 0.1.0
 * @category statements
 */
export const layerStatementsNone = (options: {
  readonly because: string;
}): Layer.Layer<Statements> =>
  Layer.succeed(Statements)({
    read: Effect.succeed(StatementsRead.cases.Unread.make({ because: options.because })),
  });

/**
 * The options every run starts from, which a host layer provides from its `defaults`. Default:
 * none. `Effect.provideService(Audit.Defaults, options)` replaces them whole for one effect, a
 * preset among them; to add options to one run, pass them to the run, which merges them over.
 *
 * @since 0.1.0
 * @category options
 */
export const Defaults = Context.Reference<Options>("@kutur-kit/strict-css/Audit/Defaults", {
  defaultValue: () => ({}),
});

/**
 * What a host layer takes beside its page. `defaults` are the options every run in its scope
 * starts from, merged in order, such as a library's preset and then an app's own:
 * `{ defaults: [EffectUiAudit.preset, { exclude: "#payment-frame" }] }`. One host serves a page,
 * so its defaults are given in one place: a second host layer built while one serves the page
 * fails with `SecondHost`.
 *
 * @since 0.1.0
 * @category host
 */
export interface HostOptions {
  readonly defaults?: ReadonlyArray<Options> | undefined;
}

const withDefaults = (
  host: Layer.Layer<Host, AuditError>,
  options: HostOptions | undefined,
): Layer.Layer<Host, AuditError> =>
  Layer.merge(host, Layer.succeed(Defaults)((options?.defaults ?? []).reduce<Options>(merge, {})));

/**
 * The page as a test sees it. Public so a program's requirements can be named; its only
 * constructors are `layerVitest` and `layerPlaywright`.
 *
 * @since 0.1.0
 * @category host
 */
export class Host extends Context.Service<
  Host,
  {
    readonly name: string;
    readonly page?: PlaywrightPage;
    /** One run in the page: a JSON request in, a JSON response out. */
    readonly run: (request: string) => Effect.Effect<string, AuditError>;
    /** A PNG of the viewport, or a rectangle within it, at CSS scale. */
    readonly screenshot?: (rect?: Rect) => Effect.Effect<Uint8Array, AuditError>;
  }
>()("@kutur-kit/strict-css/Audit/Host") {}

const hostFailed = (host: string) => (cause: unknown) =>
  new AuditError({ reason: AuditErrorReason.cases.HostFailed.make({ host, cause }) });

// One host serves a page: a second would replace the first's defaults where both are merged.
const second = (host: string) =>
  new AuditError({ reason: AuditErrorReason.cases.SecondHost.make({ host }) });

const unsupported = (found: string) =>
  new AuditError({ reason: AuditErrorReason.cases.UnsupportedHost.make({ found }) });

// A browser that lays out boxes: a DOM without layout, such as happy-dom (test/audit-happy-dom.test.ts), has a document whose boxes measure 0×0.
const probe = Effect.suspend(() => {
  if (!("document" in globalThis) || !("CSS" in globalThis)) {
    return Effect.fail(unsupported("no document"));
  }

  const box = document.createElement("div");
  box.style.cssText = "position: absolute; width: 10px; height: 10px";
  document.body.append(box);
  const { width } = box.getBoundingClientRect();
  box.remove();

  return width === 10
    ? Effect.void
    : Effect.fail(unsupported(`a document that lays a 10px box out ${width}px wide`));
});

/**
 * What `layerVitest` calls on Vitest's `page`, from `vitest/browser`, with the Playwright
 * provider: a screenshot of an element, at CSS scale, not saved.
 *
 * @since 0.1.0
 * @category host
 */
export interface VitestPage {
  readonly screenshot: (options: {
    readonly element: Element;
    readonly save: false;
    readonly scale: "css";
    readonly animations: "disabled";
  }) => Promise<string>;
}

// Vitest screenshots an element of the test's page: a box laid over the rectangle, transparent
// and out of the flow, so the image is what the page shows there.
const vitestCapture =
  (page: VitestPage) =>
  async (rect: Rect): Promise<string> => {
    const overlay = document.createElement("div");
    overlay.style.cssText = `all: initial; position: fixed; left: ${rect.x}px; top: ${rect.y}px; width: ${rect.width}px; height: ${rect.height}px; pointer-events: none; z-index: 2147483647`;
    document.documentElement.append(overlay);

    try {
      return await page.screenshot({
        element: overlay,
        save: false,
        scale: "css",
        animations: "disabled",
      });
    } finally {
      overlay.remove();
    }
  };

// What Vitest's runner in the test's page knows of the run: the project's root and the
// instance's name. The page's URL is the runner's, which names the test file by its whole path
// and a session that ends with the run.
const decodeRunner = Schema.decodeUnknownOption(
  Schema.Struct({
    __vitest_browser_runner__: Schema.Struct({
      config: Schema.Struct({ root: Schema.String, name: Schema.optional(Schema.String) }),
    }),
  }),
);

// The test file, relative to the project's root, and the instance: what reruns the test. The
// runner and the URL's `iframeId` are Vitest's own, read where they are, and the page's URL is
// given where they are not.
const vitestPlace = (): string | undefined => {
  const file = new URLSearchParams(location.search).get("iframeId");

  return Option.match(decodeRunner(globalThis), {
    onNone: () => undefined,
    onSome: ({ __vitest_browser_runner__: { config } }) => {
      if (file === null) return undefined;

      const relative = file.startsWith(`${config.root}/`)
        ? file.slice(config.root.length + 1)
        : file;

      return config.name === undefined || config.name === ""
        ? relative
        : `${relative}, Vitest instance ${config.name}`;
    },
  });
};

const vitestHost = (page: VitestPage): Layer.Layer<Host, AuditError> =>
  Layer.effect(
    Host,
    Effect.gen(function* () {
      yield* probe;
      const { registry } = yield* Effect.promise(() => import("./internal/audit/page/entry.ts"));
      const installed = registry();

      const holders = yield* Effect.acquireRelease(Effect.sync(installed.acquire), () =>
        Effect.sync(installed.release),
      );

      yield* holders > 1 ? Effect.fail(second("vitest")) : Effect.void;

      const pixels = { host: "vitest", capture: vitestCapture(page) };

      return Host.of({
        name: "vitest",
        screenshot: (rect) =>
          Effect.tryPromise({
            try: async () => {
              const png = await pixels.capture(
                rect ?? { x: 0, y: 0, width: window.innerWidth, height: window.innerHeight },
              );

              return Uint8Array.from(atob(png), (character) => character.codePointAt(0) ?? 0);
            },
            catch: hostFailed("vitest"),
          }),
        run: (request) =>
          Effect.tryPromise({
            try: (signal) => installed.run(request, { ...pixels, where: vitestPlace() }, signal),
            catch: hostFailed("vitest"),
          }),
      });
    }),
  );

/**
 * Vitest browser mode: the program runs in the test's own page, imported through Vite as any
 * module, and shares the test's copy of effect. `page` is Vitest's, from `vitest/browser`,
 * whose screenshots give the program the page's pixels. The motion recorder starts when the
 * layer is built and stops when its scope closes, so build it before the test renders: with
 * `layer(Audit.layerVitest(page), { buildPerTest: true })` each test has a recorder of its own.
 * Fails with `UnsupportedHost` outside a browser.
 *
 * @since 0.1.0
 * @category host
 */
export const layerVitest = (
  page: VitestPage,
  options?: HostOptions,
): Layer.Layer<Host, AuditError> => withDefaults(vitestHost(page), options);

/**
 * What `layerPlaywright` calls on a page: a page of `playwright` or `playwright-core` 1.65 or
 * later, or the one an effect-playwright `Page` holds.
 *
 * @since 0.1.0
 * @category host
 */
export interface PlaywrightPage extends Partial<InteractionPage> {
  readonly viewportSize?: () => { width: number; height: number } | null;
  readonly setViewportSize?: (size: { width: number; height: number }) => Promise<void>;
  readonly addInitScript: (script: { readonly content: string }) => Promise<Disposable>;
  readonly evaluate: {
    <R>(expression: string): Promise<R>;
    <R, Arg>(
      pageFunction: (arg: Arg) => R | Promise<R>,
      arg: Arg,
      options: { readonly exposeFunctions: true },
    ): Promise<R>;
  };
  readonly screenshot: (options: {
    readonly clip?: Rect;
    readonly scale: "css";
    readonly animations: "disabled";
  }) => Promise<Uint8Array>;
}

/**
 * What `addInitScript` returns from Playwright 1.65 on.
 *
 * @since 0.1.0
 * @category host
 */
export interface Disposable {
  readonly dispose: () => Promise<void>;
}

const PageScript = Schema.Struct({ source: Schema.String, version: Schema.String });

const PageAnswer = Schema.Union([Schema.String, Schema.Array(Schema.String)]);

const undecoded = (error: Schema.SchemaError) =>
  new AuditError({ reason: AuditErrorReason.cases.ResultUndecoded.make({ issue: error.message }) });

// Bytes as base64, in Node as in a browser.
const base64 = (bytes: Uint8Array): string => {
  let binary = "";

  for (let start = 0; start < bytes.length; start += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  }

  return btoa(binary);
};

// One run in the page: the registry's answer, or, where the document holds no program of this
// build, the versions of those it holds. Playwright sends the function as text, so it uses
// nothing from around it; `capture` calls back to Node for a screenshot. The registry is under a
// symbol of the build's version, which `bundle.ts` defines as a property of the window.
const runInPage = ({
  key,
  prefix,
  request,
  capture,
}: {
  readonly key: string;
  readonly prefix: string;
  readonly request: string;
  readonly capture: Capture;
}): Promise<string | ReadonlyArray<string>> => {
  // SAFETY: bundle.ts defines the registry of this build under its symbol, and nothing else does.
  const registry = Object.getOwnPropertyDescriptor(globalThis, Symbol.for(key))?.value as
    | Registry
    | undefined;

  return registry === undefined
    ? Promise.resolve(
        Object.getOwnPropertySymbols(globalThis).flatMap((symbol) =>
          symbol.description?.startsWith(prefix) === true
            ? [symbol.description.slice(prefix.length)]
            : [],
        ),
      )
    : registry.run(request, { host: "playwright", capture });
};

// A specifier made at run time, so Vite, which transforms this module for Vitest's page too,
// neither resolves nor bundles the script there. Node resolves it from this package.
const pageScript = "#audit-page";

const playwrightHost = (page: PlaywrightPage): Layer.Layer<Host, AuditError> =>
  Layer.effect(
    Host,
    Effect.gen(function* () {
      const failed = hostFailed("playwright");

      const { source, version } = yield* Effect.tryPromise({
        try: () => import(/* @vite-ignore */ pageScript),
        catch: failed,
      }).pipe(
        Effect.flatMap(Schema.decodeUnknownEffect(PageScript)),
        Effect.mapError((error) => (error instanceof AuditError ? error : failed(error))),
      );

      const key = JSON.stringify(`${keyPrefix}${version}`);
      const registry = `globalThis[Symbol.for(${key})]`;
      const acquire = `${source}\n;${registry}?.acquire();`;

      yield* Effect.acquireRelease(
        Effect.tryPromise({ try: () => page.addInitScript({ content: acquire }), catch: failed }),
        (disposable) => Effect.promise(() => disposable.dispose()).pipe(Effect.ignore),
      );

      // The script first, then the holder, whose count is the expression's value.
      yield* Effect.tryPromise({
        try: () => page.evaluate<undefined>(`${source}\n;undefined;`),
        catch: failed,
      });

      const holders = yield* Effect.acquireRelease(
        Effect.tryPromise({
          try: () => page.evaluate<number | undefined>(`${registry}?.acquire()`),
          catch: failed,
        }),
        () =>
          Effect.tryPromise(() => page.evaluate<undefined>(`${registry}?.release()`)).pipe(
            Effect.ignore,
          ),
      );

      yield* holders !== undefined && holders > 1 ? Effect.fail(second("playwright")) : Effect.void;

      const settings = { scale: "css", animations: "disabled" } as const;

      const screenshot = (rect?: Rect) =>
        page.screenshot(rect === undefined ? settings : { ...settings, clip: rect });

      const capture = async (rect: Rect) => base64(await screenshot(rect));

      return Host.of({
        name: "playwright",
        page,
        screenshot: (rect) => Effect.tryPromise({ try: () => screenshot(rect), catch: failed }),
        run: (request) =>
          Effect.tryPromise({
            try: () =>
              page.evaluate(
                runInPage,
                { key: `${keyPrefix}${version}`, prefix: keyPrefix, request, capture },
                { exposeFunctions: true },
              ),
            catch: failed,
          }).pipe(
            Effect.flatMap((answer) =>
              Schema.decodeEffect(PageAnswer)(answer).pipe(Effect.mapError(undecoded)),
            ),
            Effect.filterOrFail(
              Predicate.isString,
              (answer) =>
                new AuditError({
                  reason:
                    Predicate.isString(answer) || answer.length === 0
                      ? AuditErrorReason.cases.NotInstalled.make({ host: "playwright" })
                      : AuditErrorReason.cases.ScriptMismatch.make({ host: version, page: answer }),
                }),
            ),
          ),
      });
    }),
  );

/**
 * Playwright, driven from Node: the program is the package's bundled script, injected into
 * every document of the page by an init script and into the open one at once. Build the layer
 * before the first navigation, so the recorder runs before the app renders. Expressions go into
 * the page as text, which a Content-Security-Policy without 'unsafe-eval' still lets through.
 * The program reads the page's pixels through `page.screenshot`, called back from the page for
 * the run.
 *
 * @since 0.1.0
 * @category host
 */
export const layerPlaywright = (
  page: PlaywrightPage,
  options?: HostOptions,
): Layer.Layer<Host, AuditError> => withDefaults(playwrightHost(page), options);

const encodeRequest = Schema.encodeSync(RequestJson);

// What each option takes, for `InvalidOption`.
const expected = {
  root: "a selector",
  exclude: "a selector",
  level: '"strict" or "AA"',
  rules: `one or more rule names: ${RuleName.literals.join(", ")}. Unmeasured findings come of Edge, Focus, Nesting and Flashes`,
  hairline: "a selector",
  settling: "a list of attribute names, such as data-entering, with no brackets",
  states: "a list of attribute names, such as data-active, with no brackets",
  disabled: "a selector",
  inline: "{ sometimes: { [selector]: one or more property names } }",
  checkedByEye: '{ [selector]: one or more of "edge", "mark", "focus", "text" and "flashes" }',
} satisfies Record<keyof typeof OptionsSchema.fields, string>;

const isOption = (key: string): key is keyof typeof expected => Object.hasOwn(expected, key);

const issuesOf = SchemaIssue.makeFormatterStandardSchemaV1();

// The options against their schema, so a value the types let through, by a cast or from data,
// fails the run with the option's name rather than as a defect.
const validated = (options: Options): Effect.Effect<Options, AuditError> =>
  Schema.decodeEffect(OptionsSchema)(options).pipe(
    Effect.mapError((error) => {
      const [segment] = issuesOf(error.issue).issues[0]?.path ?? [];
      const key = String(Predicate.isObject(segment) ? segment.key : segment);
      const option = isOption(key) ? key : undefined;

      return new AuditError({
        reason: AuditErrorReason.cases.InvalidOption.make({
          option: option ?? key,
          value:
            (option === undefined ? undefined : JSON.stringify(options[option])) ?? "undefined",
          expected: option === undefined ? error.message : expected[option],
        }),
      });
    }),
  );

const decodeResponse = Schema.decodeUnknownEffect(ResponseJson);

// What takes each snapshot a run makes. Ambient, and nothing by default, so `recorded` collects
// the runs of an effect without the effect requiring anything more.
const Recorder = Context.Reference<(snapshot: Snapshot) => Snapshot | undefined>(
  "@kutur-kit/strict-css/Audit/Recorder",
  { defaultValue: () => Function.constUndefined },
);

/**
 * An effect with a report of every snapshot its runs made: each `snapshot`, `run`, `check`,
 * `compare` and `checkAgainst` in it records what it measured. The effect requires nothing more
 * and fails as it did. Repeated names in one variation get a suffix such as ` (#2)` in the
 * report. An effect recorded inside another is recorded by both, under one name.
 *
 * @since 0.3.0
 * @category snapshots
 */
export const recorded = <A, E, R>(
  effect: Effect.Effect<A, E, R>,
): Effect.Effect<readonly [A, Report], E, R> =>
  Effect.gen(function* () {
    const outer = yield* Recorder;
    const snapshots: Array<Snapshot> = [];
    const counts = new Map<string, number>();

    const value = yield* Effect.provideService(effect, Recorder, (measuredAs) => {
      // The outer recorder numbers first, so every report and the files name a run alike.
      const snapshot = outer(measuredAs) ?? measuredAs;
      let taken = snapshot;
      let number = counts.get(snapshot.key) ?? 1;

      while (counts.has(taken.key)) {
        number++;
        taken = new Snapshot(Struct.assign(snapshot, { name: `${snapshot.name} (#${number})` }));
      }

      counts.set(taken.key, 1);
      counts.set(snapshot.key, number);
      snapshots.push(taken);

      return taken;
    });

    return [value, reportOf(snapshots)] as const;
  });

// One run: what it measured as a snapshot, named, which the ambient recorder is given.
const measured = Effect.fn("Audit.measured")(function* (options: Options, name?: string) {
  const host = yield* Host;
  const merged = yield* validated(merge(yield* Defaults, options));
  const statements = yield* (yield* Statements).read;
  const artifacts = yield* Artifacts;

  const answer = yield* host.run(
    encodeRequest({
      captureBoxes: artifacts !== undefined,
      options: merged,
      statements,
      own: {
        exclude: options.exclude ?? null,
        checkedByEye: Object.keys(options.checkedByEye ?? {}),
      },
    }),
  );

  const response = yield* decodeResponse(answer).pipe(Effect.mapError(undecoded));

  const { observations, coverage, page, viewport, boxes } = yield* Response.match(response, {
    Measured: (measuredPage) => Effect.succeed(measuredPage),
    Refused: ({ reason }) => Effect.fail(new AuditError({ reason })),
  });

  const snapshot = new Snapshot({
    version: 1,
    name: name ?? page.where,
    host: host.name,
    page,
    options: resolveOptions(merged),
    statements: statementCoverageOf(statements),
    coverage,
    observations,
  });

  const recordedSnapshot = (yield* Recorder)(snapshot) ?? snapshot;

  yield* artifacts === undefined
    ? Effect.void
    : saveArtifacts(artifacts, snapshot, {
        snapshot: recordedSnapshot,
        viewport,
        boxes,
        screenshot: host.screenshot,
      }).pipe(
        // The page was measured: what failed is the keeping of its screenshots, not the host.
        Effect.mapError(
          (error) =>
            new AuditError({
              reason: AuditErrorReason.cases.ArtifactsUnsaved.make({ issue: error.message }),
            }),
        ),
      );

  return snapshot;
});

const failedBy = (snapshot: Snapshot): Effect.Effect<void, AuditFailed> =>
  snapshot.observations.length === 0
    ? Effect.void
    : Effect.fail(
        new AuditFailed({
          findings: snapshot.findings,
          unchecked: snapshot.unchecked,
          page: snapshot.page,
        }),
      );

/**
 * The findings of one run of the page as it is now, `[]` where there are none. The options
 * merge over `Defaults`. Fails with `AuditError` where the page cannot be measured, and where a
 * selector of the call's own `exclude` or `checkedByEye` matches nothing (`MatchesNothing`):
 * those of `Defaults` serve every page and may match nothing.
 *
 * @since 0.1.0
 * @category running
 */
export const run: (
  options?: Options,
) => Effect.Effect<ReadonlyArray<Finding>, AuditError, Host | Statements> = Effect.fn("Audit.run")(
  function* (options: Options = {}) {
    return (yield* measured(options)).findings;
  },
);

/**
 * One run, which fails with `AuditFailed` carrying the findings where there are any.
 *
 * @since 0.1.0
 * @category running
 */
export const check = Effect.fn("Audit.check")(function* (options: Options = {}) {
  return yield* failedBy(yield* measured(options));
});

/**
 * One run as a snapshot: what `run` measures, kept with where and how it was measured. `name`
 * is what the snapshot is known by in a report and paired by in a diff, such as a route or a
 * state of the page; without one it is where the page was. Findings do not fail it.
 *
 * @since 0.3.0
 * @category snapshots
 */
export const snapshot = Effect.fn("Audit.snapshot")(function* (
  name?: string,
  options: Options = {},
) {
  return yield* measured(options, name);
});

/**
 * Fails with `AuditFailed` where a snapshot holds findings, as `check` does of the run that
 * made it.
 *
 * @since 0.3.0
 * @category snapshots
 */
export const checkSnapshot = (taken: Snapshot): Effect.Effect<void, AuditFailed> => failedBy(taken);

/**
 * A report of some snapshots, in the order of their names and variations whatever order they
 * were taken in.
 *
 * @since 0.3.0
 * @category snapshots
 */
export const report: (snapshots: Iterable<Snapshot>) => Report = reportOf;

/**
 * What changed from one snapshot to another, or from one report to another, whose snapshots are
 * paired by name and variation. Pure, and the same for the same two.
 *
 * @since 0.3.0
 * @category diffs
 */
export const diff: {
  (after: Snapshot): (before: Snapshot) => PageDiff;
  (after: Report): (before: Report) => ReportDiff;
  (before: Snapshot, after: Snapshot): PageDiff;
  (before: Report, after: Report): ReportDiff;
} = Function.dual(
  2,
  (before: Snapshot | Report, after: Snapshot | Report): PageDiff | ReportDiff => {
    if (before instanceof Snapshot && after instanceof Snapshot)
      return diffSnapshots(before, after);

    if (before instanceof Report && after instanceof Report) return diffReports(before, after);
    throw new TypeError("Audit.diff expects two snapshots or two reports.");
  },
);

const isDiff = (value: unknown): value is PageDiff | ReportDiff =>
  value instanceof PageDiff || value instanceof ReportDiff;

const refusedBy = (
  compared: PageDiff | ReportDiff,
  policy: DiffPolicy | undefined,
  kept: boolean,
): Effect.Effect<void, AuditDiffFailed> => {
  const reasons =
    compared instanceof PageDiff
      ? evaluatePageDiff(compared, policy, kept)
      : evaluateReportDiff(compared, policy);

  return reasons.length === 0
    ? Effect.void
    : Effect.fail(new AuditDiffFailed({ diff: recomputed(compared), reasons }));
};

/**
 * Fails with `AuditDiffFailed` where a policy refuses a diff. With no policy that is every
 * finding added, worsened or changed with no proven improvement, findings that cannot be
 * paired, a finding still left to a person or to an unidentified drawing, a page added or
 * removed, and any difference in how the two sides were measured: context, host, options,
 * coverage or unread statements. `policy.allow` names the reasons to let through by their tags,
 * `allowContextChanges` the axes of the context that may differ, as `["scheme"]` to compare a
 * page's light and dark, and `allowUncheckedStatements` lets two sides stand that both left the
 * statements unread for one reason. A removed finding and a proven improvement pass.
 *
 * @since 0.3.0
 * @category diffs
 */
export const checkDiff: {
  (policy?: DiffPolicy): (compared: PageDiff | ReportDiff) => Effect.Effect<void, AuditDiffFailed>;
  (compared: PageDiff | ReportDiff, policy?: DiffPolicy): Effect.Effect<void, AuditDiffFailed>;
} = Function.dual(
  (args) => isDiff(args[0]),
  (compared: PageDiff | ReportDiff, policy?: DiffPolicy) => refusedBy(compared, policy, false),
);

/**
 * The page before and after an action, as a diff: a snapshot, the action, a second snapshot. For
 * a state a test reaches, such as a menu it opens, held to what the page owed before:
 * `open.pipe(Audit.compare("menu"), Effect.flatMap(Audit.checkDiff()))`. The snapshots are named
 * `<name> (before)` and `<name> (after)`, or as `{ before, after }` names them, and both runs
 * take `options`. The action's failure is the comparison's.
 *
 * @since 0.3.0
 * @category diffs
 */
export const compare: {
  (
    name: string | { readonly before: string; readonly after: string },
    options?: Options,
  ): <E, R>(
    action: Effect.Effect<unknown, E, R>,
  ) => Effect.Effect<PageDiff, AuditError | E, Host | Statements | R>;
  <E, R>(
    action: Effect.Effect<unknown, E, R>,
    name: string | { readonly before: string; readonly after: string },
    options?: Options,
  ): Effect.Effect<PageDiff, AuditError | E, Host | Statements | R>;
} = Function.dual(
  (args) => Effect.isEffect(args[0]),
  Effect.fn("Audit.compare")(function* <E, R>(
    action: Effect.Effect<unknown, E, R>,
    name: string | { readonly before: string; readonly after: string },
    options: Options = {},
  ) {
    const names = Predicate.isString(name)
      ? { before: `${name} (before)`, after: `${name} (after)` }
      : name;

    const before = yield* measured(options, names.before);

    yield* action;

    const after = yield* measured(options, names.after);

    return diffSnapshots(before, after);
  }),
);

const missing = (current: Snapshot, path: string | undefined) => {
  const baseline = snapshotLabel(current);

  return new AuditReportError({
    reason: AuditReportErrorReason.cases.Missing.make({ path: path ?? baseline, baseline }),
  });
};

/**
 * Holds the page to the snapshot `Snapshots` keeps under this name and the run's variation, and
 * gives the diff from the kept one to the run's. Where the layer does not update, a page with no
 * kept snapshot fails with `AuditReportError` of reason `Missing`, and a diff the policy refuses
 * with `AuditDiffFailed`. Here a removed finding is refused too, as `Removed`: a kept snapshot
 * that lists a finding the page no longer has is stale, and would let it come back unseen.
 * `policy: { allow: ["Removed"] }` lets it through. Where the layer updates, the run's snapshot
 * is written and nothing is refused: a first one compares to itself.
 *
 * @since 0.3.0
 * @category snapshots
 */
export const checkAgainst = Effect.fn("Audit.checkAgainst")(function* (
  name: string,
  options: Options & { readonly policy?: DiffPolicy | undefined } = {},
) {
  const { policy, ...own } = options;
  const snapshots = yield* Snapshots;
  const current = yield* measured(own, name);

  // An update replaces a file that no longer reads as this snapshot, such as an older version's.
  const kept = yield* snapshots.read(current.key).pipe(
    Effect.catchIf(
      ({ reason }) =>
        snapshots.update &&
        AuditReportErrorReason.isAnyOf(["Undecoded", "InvalidInvariant"])(reason),
      () => Effect.succeed(Option.none<Snapshot>()),
    ),
  );

  const compared = diffSnapshots(
    Option.getOrElse(kept, () => current),
    current,
  );

  yield* snapshots.update
    ? snapshots.write(current)
    : Option.isNone(kept)
      ? Effect.fail(missing(current, snapshots.fileOf?.(current.key)))
      : refusedBy(compared, policy, true);

  return compared;
});

/** @category layout */
export { Layout } from "./internal/audit/layout.ts";

/**
 * Measures the whole document after fonts and two animation frames. Call once the page
 * is ready, before checks that change focus or scroll. No statements are required.
 * `overflowX` is in CSS pixels. `stability` is null without the Layout Instability API.
 * Its shifts include recent input for diagnosis. Only unexpected shifts count toward CLS.
 *
 * @category layout
 */
export const layout: Effect.Effect<Layout, AuditError, Host> = Effect.gen(function* () {
  const host = yield* Host;
  const answer = yield* host.run(layoutRequest);

  return yield* Schema.decodeEffect(LayoutJson)(answer).pipe(Effect.mapError(undecoded));
});

export type {
  ControlGroup,
  GeometryFinding,
  StabilityOptions,
  Label,
  Measurement,
} from "./internal/audit/geometry.ts";

type PaintOptions = (
  | {
      readonly optical?: undefined;
      readonly clearGap?: false | undefined;
      readonly hoverContrast?: undefined;
      readonly selectionContrast?: undefined;
      readonly labelContrast?: undefined;
      readonly panelContrast?: undefined;
    }
  | { readonly paint: "pixels" }
) &
  (
    | { readonly indicator?: undefined; readonly selection?: undefined }
    | { readonly distinct: NonNullable<MeasuredGeometry["distinct"]> }
  );

export type GeometryOptions = MeasuredGeometry & PaintOptions;

type State = GeometryFinding["state"];

type Findings = ReadonlyArray<GeometryFinding>;

const invalidGeometry = (issue: string) =>
  new AuditError({
    reason: AuditErrorReason.cases.InvalidOption.make({
      option: "geometry",
      value: issue,
      expected: "valid selectors, finite distances and visible elements in one document",
    }),
  });

const popupOps: ReadonlySet<string> = new Set(["place", "attend", "settle", "refocus", "popup"]);

// What the page could not do, less the name its error gives as text.
const refusal = (op: (typeof Command.Type)["op"], error: string) => {
  const issue = error.replace(/^Error: /, "");

  if (op === "controls")
    return new AuditError({
      reason: AuditErrorReason.cases.ControlDiscoveryFailed.make({ issue }),
    });

  return popupOps.has(op) ? hostFailed("playwright")(new Error(issue)) : invalidGeometry(error);
};

const Measurements = Context.Reference<Measurement[] | undefined>(
  "@kutur-kit/strict-css/Audit/Measurements",
  {
    defaultValue: () => undefined,
  },
);

const requestGeometry = Effect.fn("Audit.geometry.request")(function* (
  command: typeof Command.Type,
) {
  const host = yield* Host;

  const input = yield* Schema.encodeEffect(Command)(command, { onExcessProperty: "error" }).pipe(
    Effect.mapError((error) => invalidGeometry(error.message)),
  );

  // Playwright cannot abort an evaluation. Wait for its finally blocks before
  // releasing the host or restoring a fixture on interruption.
  const answer = yield* Effect.uninterruptible(host.run(geometryPrefix + input));
  const reply = yield* Schema.decodeEffect(Reply)(answer).pipe(Effect.mapError(undecoded));

  const measurements = yield* Measurements;

  if (measurements && reply.measurements) measurements.push(...reply.measurements);

  yield* reply.unsupportedPalette
    ? Effect.fail(
        new AuditError({
          reason: AuditErrorReason.cases.ForcedColorsUnemulated.make({
            engine: reply.unsupportedPalette,
          }),
        }),
      )
    : Effect.void;

  return yield* reply.error === null
    ? Effect.succeed(reply)
    : Effect.fail(refusal(command.op, reply.error));
});

/** Checks visible items in one container. Distances are CSS pixels. */
export const geometry = (options: GeometryOptions): Effect.Effect<Findings, AuditError, Host> =>
  requestGeometry({ op: "measure", state: "rest", options }).pipe(
    Effect.map((reply) => reply.issues),
  );

export class GeometryFailed extends Schema.TaggedError<
  GeometryFailed,
  { readonly brand: unique symbol }
>()("GeometryFailed", {
  findings: Schema.Array(Issue),
  screenshot: Schema.optional(Schema.String),
  viewportWidth: Schema.optional(Schema.Finite),
  containerWidth: Schema.optional(Schema.Finite),
  container: Schema.optional(Schema.String),
}) {
  override get message() {
    const viewport = this.viewportWidth === undefined ? "" : `At ${this.viewportWidth}px: `;

    const prefix =
      viewport +
      (this.containerWidth === undefined
        ? ""
        : `At ${this.container} width ${this.containerWidth}px: `);

    return (
      prefix +
      this.findings
        .map((issue) => {
          if (Predicate.isTagged(issue, "InteractionOutcome")) {
            const actual = ["false", "true"][issue.actual] ?? "missing or invalid";

            return `InteractionOutcome (click) ${issue.at}: expected ${issue.property}=${Boolean(issue.expected)}, measured ${actual}`;
          }

          if (
            Predicate.isTagged(issue, "SurroundingStability") ||
            Predicate.isTagged(issue, "ScrollStability")
          )
            return `${issue._tag} (${issue.state}) ${issue.at}: ${issue.property} moved ${Math.abs(issue.actual - issue.expected)}px from ${issue.expected}px to ${issue.actual}px`;

          const unit =
            [
              "UncoveredControls",
              "ContentDensity",
              "VisualOrder",
              "StateDistinctness",
              "HitOwnership",
              "KeyboardNavigation",
              "StateContrast",
              "SelectionIntegrity",
              "IndicatorVisibility",
              "PanelRelationship",
              "PopupVisibility",
              "LabelContrast",
              "LabelVisibility",
              "PanelContrast",
              "Membership",
              "FocusObscured",
            ].includes(issue._tag) ||
            issue.property === "visible ink" ||
            issue.property === "control fully in viewport" ||
            issue.property === "item count" ||
            issue.property === "changed pixels"
              ? ""
              : "px";

          return `${issue._tag} (${issue.state}) ${issue.at}: ${issue.property} expected ${issue.expected}${unit}, measured ${issue.actual}${unit}`;
        })
        .join("\n")
    );
  }
}

const assertGeometry = ({
  issues: findings,
  screenshot,
}: Pick<typeof Reply.Type, "issues" | "screenshot">) =>
  findings.length === 0 ? Effect.void : Effect.fail(new GeometryFailed({ findings, screenshot }));

/** Fails with GeometryFailed on overlap or an unmet spacing, alignment or corner constraint. */
export const checkGeometry = (options: GeometryOptions) =>
  requestGeometry({ op: "measure", state: "rest", options }).pipe(Effect.flatMap(assertGeometry));

let recording = 0;

const record = <A, E, R>(
  options: StabilityOptions,
  state: State,
  during: Effect.Effect<A, E, R>,
  contrast?: { readonly target: string; readonly minimum: number },
): Effect.Effect<typeof Reply.Type, AuditError | E, Host | R> =>
  Effect.suspend(() => {
    const id = String(++recording);

    return Effect.acquireUseRelease(
      requestGeometry({ op: "start", options, state, id, contrast }),
      () => during.pipe(Effect.andThen(requestGeometry({ op: "finish", id }))),
      () => requestGeometry({ op: "cancel", id }).pipe(Effect.ignore),
    ).pipe(
      Effect.tap(() =>
        contrast
          ? Effect.map(Measurements, (log) =>
              log?.push({
                check: "hoverContrast",
                state,
                target: contrast.target,
                status: "checked",
              }),
            )
          : Effect.void,
      ),
    );
  });

/** Records the largest displacement of each original box during the supplied Effect. */
export const stability = <A, E, R>(
  options: StabilityOptions,
  during: Effect.Effect<A, E, R>,
): Effect.Effect<Findings, AuditError | E, Host | R> =>
  record(options, "rest", during).pipe(Effect.map((reply) => reply.issues));

/** Track the original boxes through the supplied action. Wait for lazy content inside the action. */
export const checkStability = <A, E, R>(
  options: StabilityOptions,
  during: Effect.Effect<A, E, R>,
) => record(options, "rest", during).pipe(Effect.flatMap(assertGeometry));

export interface InteractionPage {
  readonly keyboard?: { readonly press: (key: string) => Promise<void> } | undefined;
  readonly locator: (selector: string) => {
    readonly click?: () => Promise<void>;
    readonly tap?: () => Promise<void>;
    readonly press?: (key: string) => Promise<void>;
    readonly hover: () => Promise<void>;
    readonly focus: () => Promise<void>;
    readonly blur: () => Promise<void>;
    readonly evaluate: <A>(fn: (node: Element) => A | Promise<A>) => Promise<A>;
  };
  readonly touchscreen?: { readonly tap: (x: number, y: number) => Promise<void> } | undefined;
  readonly mouse: {
    readonly click?: (x: number, y: number) => Promise<void>;
    readonly down: () => Promise<void>;
    readonly up: () => Promise<void>;
    readonly move: (x: number, y: number) => Promise<void>;
  };
}

const focusVisible = (node: Element) => {
  if (node instanceof HTMLElement || node instanceof SVGElement) node.focus({ focusVisible: true });
};

const hasFocus = (node: Element) => node.matches(":focus-visible");

const hovered = (node: Element) => node.matches(":hover");

const pressed = (node: Element) => node.matches(":active");

const transitions = async (node: Element) => {
  // Selection can move an indicator or repaint peers after the event handler returns.
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

  const running = node
    .getAnimations({ subtree: true })
    .filter((animation) => animation instanceof CSSTransition && animation.playState === "running");

  await Promise.allSettled(running.map((animation) => animation.finished));
};

const watchOptions = ({
  scrollAxis,
  root,
  items,
  tolerance,
  exclude,
  report,
  preserve,
  scroll,
  transientOverlap,
  allowOverlap,
}: StabilityOptions): StabilityOptions => ({
  scrollAxis,
  root,
  items,
  tolerance,
  exclude,
  report,
  preserve,
  scroll,
  transientOverlap,
  allowOverlap,
});

// This function runs in the document. Ignore infinite animations such as spinners.
const motion = async (node: Element) => {
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

  const active = node
    .getAnimations({ subtree: true })
    .filter(
      (animation) =>
        animation.playState === "running" &&
        Number.isFinite(animation.effect?.getComputedTiming().endTime),
    );

  await Promise.allSettled(active.map((animation) => animation.finished));
};

const settleGroup = (page: InteractionPage, options: GeometryOptions) =>
  page.locator(options.root).evaluate(options.transientOverlap ? motion : transitions);

const leaveGroup = (page: InteractionPage) =>
  Effect.tryPromise({ try: () => page.mouse.move(-1, -1), catch: hostFailed("playwright") });

const restBeforeHover = (page: InteractionPage, options: GeometryOptions) =>
  options.hoverContrast
    ? leaveGroup(page).pipe(
        Effect.andThen(
          Effect.tryPromise({
            try: () => settleGroup(page, options),
            catch: hostFailed("playwright"),
          }),
        ),
        Effect.uninterruptible,
      )
    : Effect.void;

const drive = (action: () => Promise<void>) =>
  Effect.tryPromise({ try: action, catch: hostFailed("playwright") }).pipe(Effect.uninterruptible);

const unreachable = (issue: string) => Effect.fail(hostFailed("playwright")(new Error(issue)));

const issueOf = ({ reason, message }: AuditError) =>
  Predicate.isTagged(reason, "HostFailed") && reason.cause instanceof Error
    ? reason.cause.message
    : message;

const stuck = (issue: string) =>
  unreachable(`${issue}. A closed popup that is still drawn counts as open unless it is inert`);

/** The keys of one visit to the popup of `target`, and whether they have left it open. */
const popupKeys = (page: InteractionPage, target: string) => {
  const id = String(++recording);
  // Not known until the page is asked, such as after a visit that failed on the way to its key or
  // a key that opened nothing the trigger names.
  let open: boolean | undefined;

  const learn = (isOpen: boolean | undefined) =>
    Effect.sync(() => {
      open = isOpen;
    });

  // One step with its reading, so that an interruption finds `open` known.
  const press = (key: "Enter" | "ArrowDown" | "Escape") =>
    drive(async () => {
      if (!page.keyboard) throw new Error("Popup checks require Playwright keyboard.press");
      open = true;
      await page.keyboard.press(key);
    }).pipe(
      Effect.andThen(
        requestGeometry({ op: "popup", id, key }).pipe(
          Effect.catch((error) =>
            unreachable(`The popup of ${target} could not be read after ${key}. ${issueOf(error)}`),
          ),
        ),
      ),
      Effect.tap(({ opened }) =>
        learn(key === "Escape" || opened?.open ? opened?.open : undefined),
      ),
      Effect.uninterruptible,
    );

  const settle = requestGeometry({ op: "settle", id }).pipe(
    Effect.catch((error) =>
      unreachable(`The popup of ${target} could not be read. ${issueOf(error)}`),
    ),
    Effect.tap(({ opened }) => learn(opened?.open)),
    Effect.uninterruptible,
  );

  // The reading of a key fails where the trigger is gone, and its popup may have closed.
  const escape = press("Escape").pipe(Effect.catch(() => settle));

  // A popup may hear Escape on itself alone, or on its trigger alone once it has lost the focus.
  // Answers whether the popup has closed: some exits follow a failure that says more.
  const close = Effect.gen(function* () {
    yield* open === undefined ? Effect.ignore(settle) : Effect.void;
    yield* open === false ? Effect.void : Effect.ignore(escape);
    yield* open === false
      ? Effect.void
      : requestGeometry({ op: "refocus", id }).pipe(Effect.andThen(escape), Effect.ignore);

    return open === false;
  });

  const restore = requestGeometry({ op: "restore", id });

  // The focus may open another popup than the one the trigger names, such as a card, which most
  // hide once the focus has left. Answers whether none is open.
  const leave = restore.pipe(
    Effect.flatMap(({ opened }) =>
      opened?.open
        ? learn(undefined).pipe(
            Effect.andThen(close),
            Effect.tap(() => restore),
          )
        : Effect.succeed(true),
    ),
  );

  return {
    id,
    press,
    settle,
    close,
    learn,
    restore,
    leave,
  };
};

/**
 * Opens the popup of an item that declares one by its key and closes it with Escape, with the
 * trigger in the window or scrolled `away`. Answers nothing where no popup was read. The
 * exit closes a popup that a finding, an error or an interruption leaves open.
 */
const visitPopup = (
  page: InteractionPage,
  options: GeometryOptions,
  target: string,
  away: boolean,
  log?: Observation[],
): Effect.Effect<Findings | undefined, AuditError, Host> =>
  Effect.suspend(() => {
    const popup = popupKeys(page, target);
    let declared = true;

    const visit = Effect.gen(function* () {
      const { opening } = yield* requestGeometry({ op: "place", id: popup.id, target, away });

      if (!opening) {
        declared = false;

        return undefined;
      }

      yield* popup.learn(opening.open);
      const { key: input, skipped } = opening;

      const skip = (reason: string): undefined => {
        log?.push({ target, input, status: "skipped", reason });

        return undefined;
      };

      if (skipped) return skip(skipped);

      const { issues, opened } = yield* popup.press(input);

      if (issues.length > 0) return issues;

      // A text field may open its popup on typing alone.
      if (!opened?.open && input === "ArrowDown") return skip("The key opened no popup");

      yield* opened?.open
        ? Effect.void
        : unreachable(
            `${target} did not open its popup on ${input}. A popup does not count if it is inert, or if the trigger does not name it and the focus stays outside it`,
          );
      yield* opened?.named
        ? Effect.void
        : unreachable(
            `${target} states aria-expanded="true" after ${input} and names no popup in the page, or only an element around itself. Name the popup with aria-controls`,
          );
      const closed = yield* popup.press("Escape");

      yield* closed.opened?.open && closed.issues.length === 0
        ? stuck(`${target} did not close its popup on Escape`)
        : Effect.void;
      log?.push({ target, input, status: "checked" });

      return closed.issues;
    });

    const end = (exit: Exit.Exit<Findings | undefined, AuditError>) =>
      Effect.gen(function* () {
        const closed = yield* popup.close;
        // What `close` has failed to close keeps nothing back.
        const left = yield* closed ? popup.leave : Effect.as(popup.restore, true);

        // After a failure the group may be gone, and Playwright would wait for it.
        if (Exit.isFailure(exit)) return;
        yield* drive(() => settleGroup(page, options));
        // A finding says more than that its popup stays open.
        yield* closed || exit.value?.length
          ? Effect.void
          : stuck(`${target} did not close its popup on Escape`);
        yield* left || exit.value?.length
          ? Effect.void
          : stuck(`${target} did not close on Escape each popup that its focus or key opened`);
      });

    return visit.pipe(Effect.onExit((exit) => (declared ? end(exit) : Effect.void)));
  });

/**
 * Closes the popup that the mouse or the focus opens during a state of `target`, once the state is
 * over: the next state and the next item would be read under it. The visits by key have judged it.
 */
const closingPopup = <A>(
  page: InteractionPage,
  options: GeometryOptions,
  target: string,
  during: Effect.Effect<A, AuditError, Host>,
): Effect.Effect<A, AuditError, Host> =>
  Effect.suspend(() => {
    const popup = popupKeys(page, target);

    const end = Effect.gen(function* () {
      const closed = yield* popup.close;
      yield* popup.restore;
      yield* drive(() => settleGroup(page, options));
      yield* closed
        ? Effect.void
        : stuck(`${target} did not close on Escape the popup that the mouse or focus opened`);
    });

    return requestGeometry({ op: "attend", id: popup.id, target }).pipe(
      Effect.flatMap(({ opened }) =>
        opened
          ? during.pipe(
              Effect.tap(() => popup.settle),
              Effect.onExit((exit) =>
                // The failure of the state says more than that its popup stays open.
                Exit.isSuccess(exit)
                  ? end
                  : popup.close.pipe(Effect.andThen(popup.restore), Effect.ignore),
              ),
            )
          : during,
      ),
    );
  });

const visitPopups = (
  page: InteractionPage,
  options: GeometryOptions,
  target: string,
  log?: Observation[],
): Effect.Effect<Findings, AuditError, Host> =>
  Effect.gen(function* () {
    for (const away of [false, true]) {
      const issues = yield* visitPopup(page, options, target, away, log);

      if (!issues) break;

      if (issues.length > 0) return issues;
    }

    return [];
  });

/** Drives real pointer and focus states on an isolated Playwright test page. */
const visitStates = (
  page: InteractionPage,
  options: GeometryOptions,
  onReport: (png: string) => void,
  log?: Observation[],
): Effect.Effect<Findings, AuditError, Host> =>
  Effect.gen(function* () {
    yield* restBeforeHover(page, options);
    const first = yield* requestGeometry({ op: "measure", state: "rest", options });
    const findings = [...first.issues];

    if (first.screenshot) onReport(first.screenshot);

    // Playwright retries blocked targets until timeout, obscuring the original finding.
    if (findings.some((issue) => Predicate.isTagged(issue, "HitOwnership"))) return findings;

    yield* first.targets.length
      ? Effect.void
      : Effect.fail(invalidGeometry("No enabled interaction targets"));

    for (const target of first.targets) {
      const item = page.locator(target);

      const reset = (pressed: boolean) =>
        drive(async () => {
          if (pressed) {
            // Firefox retains :active when the button is released outside the viewport.
            // Move inside the document, off the item, to avoid activating it on release.
            try {
              const point = await item.evaluate((node) => {
                const box = node.getBoundingClientRect();

                return {
                  x: box.left > 0 ? 0 : innerWidth - 1,
                  y: box.top > 0 ? 0 : innerHeight - 1,
                };
              });

              await page.mouse.move(point.x, point.y);
            } finally {
              await page.mouse.up();
            }
          }

          await page.mouse.move(-1, -1);
          await item.blur();
          await settleGroup(page, options);
        });

      const popup = yield* visitPopups(page, options, target, log);

      // A popup that opens out of sight may not close, and covers the items that follow.
      if (popup.length > 0) return [...findings, ...popup];

      for (const state of ["hover", "focus", "press"] as const) {
        const action = drive(async () => {
          if (state === "focus") {
            await item.evaluate(focusVisible);
          } else {
            await item.hover();

            if (state === "press") await page.mouse.down();
          }

          await settleGroup(page, options);

          const reached = await item.evaluate(
            { focus: hasFocus, hover: hovered, press: pressed }[state],
          );

          if (!reached) throw new Error(`${target} did not enter the requested ${state} state`);
        });

        const measure = requestGeometry({ op: "measure", options, state }).pipe(
          Effect.tap((reply) =>
            Effect.sync(() => {
              findings.push(...reply.issues);

              if (reply.screenshot) onReport(reply.screenshot);
            }),
          ),
        );

        const cleanup = reset(state === "press");

        const changes = yield* closingPopup(
          page,
          options,
          target,
          record(
            watchOptions(options),
            state,
            action.pipe(Effect.andThen(measure)),
            state === "hover" && options.hoverContrast
              ? { target, minimum: options.hoverContrast }
              : undefined,
          ).pipe(Effect.onExit(() => cleanup)),
        );

        log?.push({ target, input: state, status: "checked" });
        findings.push(...changes.issues);

        if (changes.screenshot) onReport(changes.screenshot);
      }
    }

    return findings;
  });

export const interactions = (page: InteractionPage, options: GeometryOptions) =>
  visitStates(page, options, () => undefined);

/**
 * Check enabled items on the same Playwright page as the host. Opens the popup of each item that
 * declares one by key, with the item in the window and scrolled out of it, and closes it with
 * Escape. Fails if a state is unreachable or a popup stays open.
 */
export const checkInteractions = (page: InteractionPage, options: GeometryOptions) =>
  Effect.suspend(() => {
    let screenshot: string | undefined;

    return visitStates(page, options, (png) => {
      screenshot ??= png;
    }).pipe(Effect.flatMap((issues) => assertGeometry({ issues, screenshot })));
  });

export type { ContentOptions } from "./internal/audit/content.ts";

export class ContentFailed extends Schema.TaggedError<
  ContentFailed,
  { readonly brand: unique symbol }
>()("ContentFailed", {
  issues: Schema.Array(Schema.String),
}) {
  override get message() {
    return this.issues.join("\n");
  }
}

const browserPage = Effect.gen(function* () {
  const { page } = yield* Host;

  return yield* page
    ? Effect.succeed(page)
    : Effect.fail(invalidGeometry("Requires Audit.layerPlaywright(page)"));
});

/** Temporarily replace leaf text and check for collapsed or clipped boxes. */
export const checkContent: (
  options: ContentOptions,
) => Effect.Effect<void, AuditError | ContentFailed, Host> = Effect.fn("Audit.checkContent")(
  function* (options: ContentOptions) {
    const { content: issues = [] } = yield* requestGeometry({ op: "content", options });
    yield* issues.length ? Effect.fail(new ContentFailed({ issues })) : Effect.void;
  },
);

/** Run the same assertion at each supplied width and restore the original viewport. */
export const checkWidths = <A, E, R>(
  widths: readonly [number, ...number[]],
  check: Effect.Effect<A, E, R>,
) =>
  Effect.gen(function* () {
    const page = yield* browserPage;
    const size = page.viewportSize?.();
    const resize = page.setViewportSize?.bind(page);

    const viewport = yield* size &&
    resize &&
    widths.length &&
    widths.every((width) => Number.isSafeInteger(width) && width > 0)
      ? Effect.succeed({ size, resize })
      : Effect.fail(invalidGeometry("Expected a resizable viewport and positive integer widths"));

    const change = (width: number) =>
      Effect.tryPromise({
        try: () => viewport.resize({ ...viewport.size, width }),
        catch: hostFailed("playwright"),
      }).pipe(Effect.uninterruptible);

    yield* Effect.forEach(
      widths,
      (width) =>
        change(width).pipe(
          Effect.andThen(check),
          Effect.mapError((error) =>
            error instanceof GeometryFailed
              ? new GeometryFailed({
                  findings: error.findings,
                  screenshot: error.screenshot,
                  viewportWidth: width,
                  containerWidth: error.containerWidth,
                  container: error.container,
                })
              : error,
          ),
        ),
      { discard: true },
    ).pipe(Effect.ensuring(change(viewport.size.width).pipe(Effect.orDie)));
  });

/** Resize one HTML container in CSS pixels. Restore its styles on every exit. */
export const checkContainerWidths = <A, E, R>(
  root: string,
  widths: readonly [number, ...number[]],
  check: Effect.Effect<A, E, R>,
) =>
  Effect.suspend(() => {
    if (!widths.length || !widths.every((width) => Number.isFinite(width) && width > 0))
      return Effect.fail(invalidGeometry("Expected positive container widths"));
    const id = String(++recording);

    return Effect.forEach(
      widths,
      (width) =>
        requestGeometry({ op: "resize", root, width, id }).pipe(
          Effect.flatMap(assertGeometry),
          Effect.andThen(check),
          Effect.mapError((error) =>
            error instanceof GeometryFailed
              ? new GeometryFailed({
                  findings: error.findings,
                  screenshot: error.screenshot,
                  viewportWidth: error.viewportWidth,
                  container: root,
                  containerWidth: width,
                })
              : error,
          ),
        ),
      { discard: true },
    ).pipe(Effect.ensuring(requestGeometry({ op: "restore", id }).pipe(Effect.orDie)));
  });

/** Start on server markup before releasing scripts. Wait for the application's ready signal inside hydrate. */
export const checkHydration = <A, E, R>(
  options: StabilityOptions,
  hydrate: Effect.Effect<A, E, R>,
) => record(options, "hydrate", hydrate).pipe(Effect.flatMap(assertGeometry));

type GroupFields = Omit<typeof GroupContract.Type, "concentric">;

export type GroupOptions = GroupFields & PaintOptions;

type ComponentOptions = Omit<
  GroupFields,
  "items" | "axis" | "distinct" | "clickOutcome" | "keyboard" | "selection"
> & {
  readonly orientation?: "horizontal" | "vertical";
  readonly items?: string;
} & (
    | { readonly paint: "pixels" }
    | {
        readonly optical?: undefined;
        readonly clearGap?: false;
        readonly hoverContrast?: undefined;
        readonly selectionContrast?: undefined;
        readonly labelContrast?: undefined;
        readonly panelContrast?: undefined;
      }
  );

export type TabsOptions = ComponentOptions & {
  readonly selection?: "single";
  readonly activation: "automatic" | "manual";
};

export type ToggleGroupOptions = ComponentOptions & {
  readonly selection: "optional" | "multiple" | "single";
};

type RowOptions = Omit<GroupOptions, "axis" | "items" | "sizing"> &
  PaintOptions & {
    readonly items?: string;
  };

/** A field and its action share a height. Set count for a longer row. */
export const controlRow = (options: RowOptions): GroupOptions => ({
  items: ":scope > :is(input, select, textarea, button, [role=button], [role=combobox])",
  count: 2,
  textCollision: true,
  ...options,
  axis: "row",
  sizing: "uniform",
});

/** Single characters have square caps. Multi-character keys can grow with their labels. */
export const keycaps = (
  options: Pick<
    RowOptions,
    "root" | "items" | "count" | "gap" | "name" | "tolerance" | "report" | "labels" | "optical"
  >,
): GroupOptions => ({
  items: "kbd",
  hitOwnership: false,
  ...options,
  axis: "row",
  sizing: "uniform",
  paint: "pixels",
  keycaps: true,
  optical: options.optical ?? {},
});

/** A tab list with roving focus and one selected tab. */
export const tabs = ({
  orientation = "horizontal",
  activation,
  items = "[role=tab]",
  ...options
}: TabsOptions): GroupOptions => ({
  states: "all",
  paint: "pixels",
  scroll: true,
  textCollision: true,
  transientOverlap: true,
  ...options,
  items,
  axis: orientation === "horizontal" ? "row" : "column",
  distinct: "aria-selected",
  selection: "single",
  panels: options.panels ?? true,
  clickOutcome: "select",
  keyboard: activation,
});

/** A group of toggle buttons with roving focus. Optional selection allows zero or one. */
export const toggleGroup = ({
  orientation = "horizontal",
  items = ":scope > button",
  ...options
}: ToggleGroupOptions): GroupOptions => ({
  states: "all",
  paint: "pixels",
  scroll: true,
  textCollision: true,
  transientOverlap: true,
  ...options,
  items,
  axis: orientation === "horizontal" ? "row" : "column",
  distinct: "aria-pressed",
  clickOutcome: options.selection === "single" ? "press" : "toggle",
  keyboard: "toggle",
});

type Step = NonNullable<GroupOptions["sequence"]>[number];

const driver = Effect.gen(function* () {
  const page = yield* browserPage;

  return yield* page.locator && page.mouse
    ? Effect.succeed({
        locator: page.locator.bind(page),
        mouse: page.mouse,
        keyboard: page.keyboard,
        touchscreen: page.touchscreen,
      })
    : Effect.fail(invalidGeometry("Expected Playwright locator and mouse support"));
});

type ClickOutcome = GroupOptions["clickOutcome"];

const selectedOutcome = (attribute: GeometryOptions["distinct"]) => {
  switch (attribute) {
    case "aria-checked":
      return { "aria-checked": true };
    case "aria-expanded":
      return { "aria-expanded": true };
    case "aria-pressed":
      return { "aria-pressed": true };
    case undefined:
    case "aria-selected":
      return { "aria-selected": true };
  }
};

const expectedAfter = (
  item: ReturnType<InteractionPage["locator"]>,
  step: Step,
  mode: ClickOutcome,
  attribute: GeometryOptions["distinct"],
) => {
  if (step.click === undefined || step.expect || !mode) return Effect.succeed(step.expect);

  if (mode === "press") return Effect.succeed({ "aria-pressed": true });

  if (mode === "select") return Effect.succeed(selectedOutcome(attribute));

  return Effect.tryPromise({
    try: async () => {
      const before = await item.evaluate((node) => node.getAttribute("aria-pressed"));

      if (before !== "true" && before !== "false")
        throw new Error("Expected a boolean aria-pressed before the click");

      return { "aria-pressed": before === "false" };
    },
    catch: hostFailed("playwright"),
  });
};

const readMembers = (
  options: StabilityOptions,
  attribute: NonNullable<GeometryOptions["distinct"]>,
) =>
  requestGeometry({ op: "keys", options, attribute }).pipe(
    Effect.flatMap(({ keys }) =>
      keys ? Effect.succeed(keys) : Effect.fail(invalidGeometry("Missing group state")),
    ),
  );

const stableMembers = (before: Keys, after: Keys) => {
  const changed = before.members.find((member, index) => {
    const current = after.members[index];

    return member.selector !== current?.selector || member.disabled !== current.disabled;
  });

  return changed || before.members.length !== after.members.length
    ? Effect.fail(
        invalidGeometry(
          "Group membership, order or disabled state changed during the audit at " +
            (changed?.selector ?? "a new member"),
        ),
      )
    : Effect.void;
};

const changedPeers = (before: Keys, after: Keys, target: string | undefined) => {
  const _tag = "SelectionIntegrity";

  return before.members.flatMap((member) => {
    if (member.selector === target) return [];
    const current = after.members.find((peer) => peer.selector === member.selector);

    if (current?.selected === member.selected) return [];

    return [
      Issue.make({
        _tag,
        at: member.selector,
        property: "peer selection",
        state: "click",
        expected: Number(member.selected),
        actual: current ? Number(current.selected) : -1,
      }),
    ];
  });
};

const sequenceStep = (
  page: InteractionPage,
  step: Step,
  options: GeometryOptions,
  mode: ClickOutcome,
  touch: boolean,
) =>
  Effect.gen(function* () {
    const selector = step.click ?? step.hover;
    const state = step.click === undefined ? "hover" : "click";
    const scope = { root: options.root, items: options.items, exclude: options.exclude };
    const { targets } = yield* requestGeometry({ op: "target", options: scope, selector });
    const item = page.locator("css=" + targets[0]);
    const expected = yield* expectedAfter(item, step, mode, options.distinct);
    yield* state === "hover" ? restBeforeHover(page, options) : Effect.void;

    const peers =
      state === "click" && options.selection === "multiple" && options.distinct
        ? readMembers(scope, options.distinct)
        : Effect.void;

    const before = yield* peers;

    const action = Effect.tryPromise({
      try: async () => {
        if (touch) {
          if (!item.tap) throw new Error("The locator cannot tap " + selector);
          await item.tap();
        } else if (state === "click") {
          if (!item.click) throw new Error("The locator cannot click " + selector);
          await item.click();
        } else await item.hover();

        await settleGroup(page, options);

        if (touch && options.paint === "pixels") await item.evaluate(settleTap);
      },
      catch: hostFailed("playwright"),
    }).pipe(Effect.uninterruptible);

    const changes = yield* record(
      watchOptions(options),
      state,
      action,
      state === "hover" && options.hoverContrast
        ? { target: targets[0] ?? selector, minimum: options.hoverContrast }
        : undefined,
    );

    const reply = yield* requestGeometry({
      op: "measure",
      options,
      state,
      outcome: expected ? { selector, expect: expected } : undefined,
    });

    const after = yield* peers;

    const findings = [
      ...changes.issues,
      ...reply.issues,
      ...(before && after ? changedPeers(before, after, targets[0]) : []),
    ];

    yield* findings.length
      ? Effect.fail(
          new GeometryFailed({ findings, screenshot: reply.screenshot ?? changes.screenshot }),
        )
      : Effect.void;

    return targets[0] ?? selector;
  });

const runSequence = (
  steps: readonly Step[],
  options: GeometryOptions,
  mode: ClickOutcome,
  log: Observation[],
  touch: boolean,
) =>
  Effect.gen(function* () {
    const page = yield* driver;

    yield* Effect.forEach(
      steps,
      (step) =>
        sequenceStep(page, step, options, mode, touch).pipe(
          Effect.tap((target) =>
            Effect.sync(() => {
              log.push({
                target,
                input: touch ? "tap" : step.click ? "click" : "hover",
                status: "checked",
              });
            }),
          ),
        ),
      {
        discard: true,
      },
    ).pipe(Effect.onExit(() => leaveGroup(page)));
  });

type Keys = NonNullable<(typeof Reply.Type)["keys"]>;

type Member = Keys["members"][number];

const keyboardFailure = (at: string, property: string, expected: number, actual: number) => {
  const _tag = "KeyboardNavigation";

  return Effect.fail(
    new GeometryFailed({
      findings: [
        Issue.make({
          _tag,
          state: "keyboard",
          at,
          property,
          expected,
          actual,
        }),
      ],
    }),
  );
};

const keyFocus = (before: Keys, after: Keys, target: Member, key: string) => {
  const expected = before.members.findIndex((member) => member.selector === target.selector);
  const actual = after.members.findIndex((member) => member.focused);

  if (actual !== expected || actual === -1)
    return keyboardFailure(target.selector, key + " focus index", expected, actual);
  const stops = after.members.filter((member) => member.tabIndex >= 0);

  if (stops.length !== 1)
    return keyboardFailure(target.selector, key + " tab stops", 1, stops.length);

  if (stops[0] && stops[0].tabIndex !== 0)
    return keyboardFailure(stops[0].selector, key + " tabindex", 0, stops[0].tabIndex);

  return stops[0]?.focused
    ? Effect.void
    : keyboardFailure(target.selector, key + " focused tab stop", 1, 0);
};

const keySelection = (
  before: Keys,
  after: Keys,
  target: Member,
  activate: boolean,
  multiple: boolean,
  optional: boolean,
  key: string,
) => {
  for (const [index, member] of before.members.entries()) {
    const current = after.members[index];

    const expected =
      activate && !target.disabled
        ? member.selector === target.selector
          ? !optional || !member.selected
          : multiple && member.selected
        : member.selected;

    if (!current || current.selected !== expected)
      return keyboardFailure(
        member.selector,
        key + " selection",
        Number(expected),
        current ? Number(current.selected) : -1,
      );
  }

  return Effect.void;
};

const keyRoute = (
  first: Keys,
  options: GeometryOptions,
  disabledFocus: GroupOptions["disabledFocus"],
) => {
  const stops = first.members.filter((item) => item.tabIndex >= 0);
  const entry = stops[0];

  if (!entry || stops.length !== 1)
    return keyboardFailure(options.root, "tab stops", 1, stops.length);

  if (entry.tabIndex !== 0) return keyboardFailure(entry.selector, "tabindex", 0, entry.tabIndex);

  const members = first.members.filter(
    (item) => !item.disabled || (disabledFocus === "include" && !item.unavailable),
  );

  const start = members.indexOf(entry);

  if (start < 0) return keyboardFailure(entry.selector, "enabled entry", 1, 0);
  const forward = options.axis === "column" ? "ArrowDown" : first.rtl ? "ArrowLeft" : "ArrowRight";
  const backward = options.axis === "column" ? "ArrowUp" : first.rtl ? "ArrowRight" : "ArrowLeft";

  return Effect.succeed({
    entry,
    forward,
    backward,
    route: [...members.slice(start + 1), ...members.slice(0, start + 1)],
  } as const);
};

const checkKeyboard = (
  options: GeometryOptions,
  mode: NonNullable<GroupOptions["keyboard"]>,
  disabledFocus: GroupOptions["disabledFocus"],
  log: Observation[],
) =>
  Effect.gen(function* () {
    const page = yield* driver;

    const attribute = yield* options.distinct
      ? Effect.succeed(options.distinct)
      : Effect.fail(invalidGeometry("Keyboard navigation requires a selection attribute"));

    const scope = watchOptions(options);

    const read = readMembers(scope, attribute);
    const first = yield* read;
    const { entry } = yield* keyRoute(first, options, disabledFocus);

    const step = (target: Member, key: GroupKey, activate: boolean) =>
      Effect.gen(function* () {
        const before = yield* read;

        const action = drive(async () => {
          if (!page.keyboard) throw new Error("Keyboard checks require Playwright keyboard.press");
          await page.keyboard.press(key);
          await settleGroup(page, options);
        });

        const changes = yield* record(scope, "keyboard", action);
        yield* assertGeometry(changes);
        const after = yield* read;
        yield* stableMembers(first, after);
        yield* keyFocus(before, after, target, key);

        if (!log.some((event) => event.input === "focus" && event.target === target.selector))
          log.push({ target: target.selector, input: "focus", status: "checked" });

        const redundant =
          activate &&
          !target.disabled &&
          (mode !== "toggle" || options.selection === "single") &&
          before.members.some((item) => item.selector === target.selector && item.selected);

        observeActivation(log, target.selector, key, redundant);
        yield* keySelection(
          before,
          after,
          target,
          activate,
          options.selection === "multiple",
          mode === "toggle" && options.selection !== "single",
          key,
        );
        yield* requestGeometry({ op: "measure", state: "keyboard", options }).pipe(
          Effect.flatMap(assertGeometry),
        );
      });

    yield* drive(async () => {
      await page.locator("css=" + entry.selector).evaluate(focusVisible);
    });
    const entered = yield* crossBoundary(page, options, read, "Shift+Tab", log);

    const {
      route,
      forward,
      backward,
      entry: returned,
    } = yield* keyRoute(entered, options, disabledFocus);

    // A second lap starts each manual activation from a different selected tab.
    const keys = ({ manual: ["Enter", "Space"], toggle: ["Space"], automatic: [""] } as const)[
      mode
    ];

    const activations = (target: Member, key: "Enter" | "Space" | ""): readonly GroupKey[] => {
      if (!key) return [];

      return mode === "toggle" && options.selection !== "single" && !target.disabled
        ? [key, key]
        : [key];
    };

    for (const key of keys) {
      for (const target of route) {
        yield* route.length > 1 ? step(target, forward, mode === "automatic") : Effect.void;

        yield* Effect.forEach(activations(target, key), (input) => step(target, input, true), {
          discard: true,
        });
      }
    }

    // Each direction must wrap and reach every stop, even when an intermediate
    // item has its own key handler. The last member of route is the entry.
    const reverse = route.length > 1 ? [...route.slice(0, -1).reverse(), returned] : [];

    for (const target of reverse) yield* step(target, backward, mode === "automatic");

    if (route.length === 2)
      log.push({
        target: options.root,
        input: "direction",
        status: "skipped",
        reason: "With two stops both arrows reach the same neighbour",
      });

    if (!reverse.length)
      for (const input of [forward, backward])
        log.push({
          target: entry.selector,
          input,
          status: "skipped",
          reason: "Only one keyboard stop",
        });

    yield* crossBoundary(page, options, read, "Tab", log);
  });

type TabKey = "Tab" | "Shift+Tab";

// Keep Tab in the document even when the group is its only stop. Siblings of
// body leave the application's child indices and the audit selectors intact.
const addStops = () => {
  const stop = () => {
    const node = document.createElement("span");
    node.tabIndex = 0;
    node.dataset["kuturAuditStop"] = "";
    node.style.cssText = "position:fixed;inset:0 auto auto 0;opacity:0;pointer-events:none";

    return node;
  };

  if (document.querySelector("html > [data-kutur-audit-stop]"))
    throw new Error("Keyboard audit already active");
  document.body.before(stop());
  document.body.after(stop());

  // Option+Tab includes native controls on WebKit with partial keyboard access.
  return /AppleWebKit/.test(navigator.userAgent) && !/Chrom(e|ium)/.test(navigator.userAgent);
};

const removeStops = () => {
  for (const stop of document.querySelectorAll("html > [data-kutur-audit-stop]")) stop.remove();
};

const crossBoundary = (
  page: InteractionPage,
  options: GeometryOptions,
  read: ReturnType<typeof readMembers>,
  exit: TabKey,
  log: Observation[],
) =>
  Effect.gen(function* () {
    const before = yield* read;
    const enter = exit === "Tab" ? "Shift+Tab" : "Tab";
    const root = options.root;

    const trapped = yield* Effect.tryPromise({
      try: async () => {
        if (!page.keyboard) throw new Error("Keyboard checks require Playwright keyboard.press");
        const documentRoot = page.locator("html");
        const prefix = (await documentRoot.evaluate(addStops)) ? "Alt+" : "";

        try {
          await page.keyboard.press(prefix + exit);
          await settleGroup(page, options);

          if (await page.locator(root).evaluate((node) => node.contains(document.activeElement)))
            return true;
          await page.keyboard.press(prefix + enter);
          await settleGroup(page, options);

          return false;
        } finally {
          await documentRoot.evaluate(removeStops);
        }
      },
      catch: hostFailed("playwright"),
    }).pipe(Effect.uninterruptible);

    yield* trapped ? keyboardFailure(root, exit + " leaves the group", 1, 0) : Effect.void;
    const after = yield* read;
    const entry = after.members.find((member) => member.tabIndex === 0);

    const stop = yield* entry?.focused &&
    after.members.filter((member) => member.tabIndex >= 0).length === 1
      ? Effect.succeed(entry)
      : keyboardFailure(root, enter + " enters the group at its tab stop", 1, 0);

    yield* stableMembers(before, after);
    yield* keySelection(before, after, stop, false, false, false, enter);
    log.push({ target: root, input: exit, status: "checked" });
    log.push({ target: stop.selector, input: enter, status: "checked" });

    return after;
  });

type GroupKey = "ArrowLeft" | "ArrowRight" | "ArrowUp" | "ArrowDown" | "Enter" | "Space" | TabKey;

export type Observation = {
  readonly target: string;
  readonly input:
    | "direction"
    | GroupKey
    | "keyboard"
    | "rest"
    | "focus"
    | "hover"
    | "press"
    | "click"
    | "tap";
} & (
  | { readonly status: "checked"; readonly reason?: never }
  | { readonly status: "skipped"; readonly reason: string }
);

export interface GroupCoverage {
  readonly root: string;
  readonly members: readonly string[];
  readonly observations: readonly Observation[];
  readonly measurements: readonly Measurement[];
}

// Chromium's native tap highlight lasts about 200ms and isn't in getAnimations().
// Let it fade before isolating neighbouring paint.
const settleTap = () =>
  new Promise<void>((resolve) => {
    const end = performance.now() + 250;

    const frame = () => {
      if (performance.now() >= end) resolve();
      else requestAnimationFrame(frame);
    };

    requestAnimationFrame(frame);
  });

const observeActivation = (
  log: Observation[],
  target: string,
  input: Observation["input"],
  redundant: boolean,
) => {
  log.push(
    redundant
      ? {
          target,
          input,
          status: "skipped",
          reason: "Already selected. Activation cannot be distinguished from a no-op.",
        }
      : { target, input, status: "checked" },
  );
};

const pressDisabled = async (page: InteractionPage, target: string, touch: boolean) => {
  const point = await page.locator("css=" + target).evaluate((node) => {
    node.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
    const box = node.getBoundingClientRect();
    const x = box.left + box.width / 2;
    const y = box.top + box.height / 2;

    return node.contains(document.elementFromPoint(x, y)) ? { x, y } : undefined;
  });

  if (!point) return false;

  if (touch && page.touchscreen) await page.touchscreen.tap(point.x, point.y);
  else if (!touch && page.mouse.click) await page.mouse.click(point.x, point.y);
  else throw new Error("Missing Playwright input for disabled item");

  return true;
};

const checkPointer = (
  page: InteractionPage,
  options: GeometryOptions,
  mode: NonNullable<ClickOutcome>,
  touch: boolean,
  log: Observation[],
) =>
  Effect.gen(function* () {
    const read = readMembers(
      watchOptions(options),
      options.distinct ?? (mode === "select" ? "aria-selected" : "aria-pressed"),
    );

    const first = yield* read;
    const input = touch ? "tap" : "click";
    const members = [...first.members].sort((a, b) => Number(a.selected) - Number(b.selected));

    const steps = members.flatMap((member) =>
      mode === "toggle" && !member.disabled ? [member, member] : [member],
    );

    for (const member of steps) {
      const target = member.selector;
      const item = page.locator("css=" + target);
      const before = yield* read;
      const selected = before.members.find((peer) => peer.selector === target)?.selected;

      const expect =
        mode === "select"
          ? selectedOutcome(options.distinct)
          : { "aria-pressed": mode === "press" || !selected };

      const action = Effect.tryPromise({
        try: async () => {
          if (member.disabled) {
            const sent = await pressDisabled(page, target, touch);

            if (!sent) {
              log.push({
                target,
                input,
                status: "skipped",
                reason: "disabled item receives no pointer events",
              });

              return;
            }
          } else if (touch && item.tap) await item.tap();
          else if (!touch && item.click) await item.click();
          else throw new Error("Missing Playwright locator." + input);
          await settleGroup(page, options);

          if (touch && options.paint === "pixels") await item.evaluate(settleTap);
          observeActivation(
            log,
            target,
            input,
            !member.disabled && mode !== "toggle" && selected === true,
          );
        },
        catch: hostFailed("playwright"),
      }).pipe(Effect.uninterruptible);

      const change = yield* record(watchOptions(options), "click", action);
      yield* assertGeometry(change);
      const after = yield* read;
      yield* stableMembers(first, after);

      const reply = yield* requestGeometry({
        op: "measure",
        state: "click",
        options,
        outcome: member.disabled ? undefined : { selector: target, expect },
      });

      const peers =
        member.disabled || options.selection === "multiple"
          ? changedPeers(before, after, member.disabled ? undefined : target)
          : [];

      yield* assertGeometry({ ...reply, issues: [...peers, ...reply.issues] });
    }
  }).pipe(Effect.onExit(() => leaveGroup(page)));

const validateInputs = (group: GroupOptions) => {
  const full = group.states === "all";
  const hover = group.sequence?.some((step) => step.hover !== undefined);

  if (group.pointer === "touch") {
    if (hover || group.hoverContrast)
      return Effect.fail(invalidGeometry("A touch run cannot measure hover"));

    if (!(full && group.clickOutcome) && !group.sequence?.length)
      return Effect.fail(
        invalidGeometry("A touch run requires a click sequence or states: all with clickOutcome"),
      );
  }

  if (group.hoverContrast && !full && !hover)
    return Effect.fail(invalidGeometry("hoverContrast requires a hover sequence or states: all"));

  return Effect.void;
};

const skippedStates = (observations: Observation[], target: string, reason: string) => {
  for (const input of ["hover", "press", "focus"] as const) {
    if (!observations.some((event) => event.target === target && event.input === input))
      observations.push({ target, input, status: "skipped", reason });
  }
};

const excluded = (member: Member, group: GroupOptions) =>
  group.states === "all" &&
  group.keyboard &&
  member.disabled &&
  (member.unavailable || group.disabledFocus !== "include");

const noteSkipped = (
  group: GroupOptions,
  members: Keys["members"],
  observations: Observation[],
) => {
  const { keyboard, clickOutcome, pointer } = group;
  const all = group.states === "all";

  if (!all) {
    const reason = 'states: "rest" only runs explicit sequences';

    if (keyboard)
      observations.push({ target: group.root, input: "keyboard", status: "skipped", reason });

    if (clickOutcome)
      observations.push({
        target: group.root,
        input: pointer === "touch" ? "tap" : "click",
        status: "skipped",
        reason,
      });
  }

  for (const member of members) {
    if (!all) skippedStates(observations, member.selector, "Only explicit sequences run at rest");
    else if (member.disabled) skippedStates(observations, member.selector, "Disabled member");
    else if (pointer === "touch") skippedStates(observations, member.selector, "Touch input");

    if (excluded(member, group))
      observations.push({
        target: member.selector,
        input: "keyboard",
        status: "skipped",
        reason: "Excluded from the keyboard route",
      });
  }
};

const runGroup = Effect.fn("Audit.auditGroup")(function* (
  group: GroupOptions,
  measurements: Measurement[],
) {
  yield* Schema.decodeEffect(GroupContract)(group, { onExcessProperty: "error" }).pipe(
    Effect.mapError((error) => invalidGeometry(error.message)),
  );

  yield* validateInputs(group);

  const {
    corners,
    states = "rest",
    sequence,
    clickOutcome,
    keyboard,
    disabledFocus,
    pointer = "mouse",
    report = true,
    ...rest
  } = group;

  const options = {
    focusObscured: true,
    containment: true,
    visualOrder: true,
    hitOwnership: true,
    ...rest,
    report,
    concentric: corners === "concentric",
  };

  const observations: Observation[] = [];
  const initial = yield* readMembers(watchOptions(options), options.distinct ?? "aria-pressed");
  const members = initial.members.map((member) => member.selector);

  const all = states === "all";

  const mouse = Effect.gen(function* () {
    const page = yield* driver;
    let screenshot: string | undefined;

    const findings = yield* visitStates(
      page,
      options,
      (png) => {
        screenshot ??= png;
      },
      observations,
    );

    yield* assertGeometry({ issues: findings, screenshot });
  });

  yield* all && pointer === "mouse" ? mouse : checkGeometry(options);
  observations.push({ target: options.root, input: "rest", status: "checked" });
  yield* sequence
    ? runSequence(sequence, options, clickOutcome, observations, pointer === "touch")
    : Effect.void;
  yield* all && keyboard
    ? checkKeyboard(options, keyboard, disabledFocus, observations)
    : Effect.void;
  yield* all && clickOutcome
    ? Effect.flatMap(driver, (page) =>
        checkPointer(page, options, clickOutcome, pointer === "touch", observations),
      )
    : Effect.void;

  const final = yield* readMembers(watchOptions(options), options.distinct ?? "aria-pressed");
  yield* stableMembers(initial, final);

  noteSkipped(group, initial.members, observations);
  const coverage: GroupCoverage = { root: options.root, members, observations, measurements };

  return coverage;
});

/** Report the inputs and measurements observed during this run, including missing samples. */
export const auditGroup = (group: GroupOptions) =>
  Effect.suspend(() => {
    const measurements: Measurement[] = [];

    return runGroup(group, measurements).pipe(Effect.provideService(Measurements, measurements));
  });

export interface ControlsOptions {
  readonly root: string;
  readonly groups?: readonly GroupOptions[];
}

export interface ControlsCoverage {
  readonly automatic: readonly GroupCoverage[];
  readonly declared: readonly GroupCoverage[];
  readonly uncovered: readonly ControlGroup[];
}

const controlsContract = Schema.Struct({
  root: Schema.NonEmptyString,
  groups: Schema.optional(Schema.Array(GroupContract)),
});

/** Run declared contracts and recognize shortcut keys and field rows in the current document. */
export const auditControls = Effect.fn("Audit.auditControls")(function* (options: ControlsOptions) {
  yield* Schema.decodeEffect(controlsContract)(options, { onExcessProperty: "error" }).pipe(
    Effect.mapError((error) => invalidGeometry(error.message)),
  );
  const { root, groups = [] } = options;

  const { controls } = yield* requestGeometry({
    op: "controls",
    root,
    declared: groups.map(({ root, items, exclude }) => ({ root, items, exclude })),
  });

  const inventory = yield* controls
    ? Effect.succeed(controls)
    : Effect.fail(invalidGeometry("Missing control inventory"));

  const automatic: GroupCoverage[] = [];
  const uncovered: ControlGroup[] = [];

  for (const entry of inventory) {
    if (entry.kind === "group") {
      uncovered.push(entry);
      continue;
    }

    const options = {
      root: entry.root,
      items: entry.members.join(", "),
      count: entry.members.length,
    };

    const coverage = yield* auditGroup(
      entry.kind === "keycaps" ? keycaps(options) : controlRow(options),
    );

    automatic.push(coverage);
  }

  const declared = yield* Effect.forEach(groups, (group) => auditGroup(group));
  const report: ControlsCoverage = { automatic, declared, uncovered };

  return report;
});

const uncoveredGroup = (at: string, property: string) => {
  const _tag = "UncoveredControls";

  return Issue.make({ _tag, at, state: "rest", property, expected: 1, actual: 0 });
};

/** Require at least one group and one contract covering all visible members of each group. */
export const checkControls = (options: ControlsOptions) =>
  auditControls(options).pipe(
    Effect.flatMap(({ automatic, declared, uncovered }) =>
      assertGeometry({
        issues:
          automatic.length + declared.length + uncovered.length === 0
            ? [uncoveredGroup(options.root, "minimum group count")]
            : uncovered.map(({ root, members }) =>
                uncoveredGroup(root, "contract covering " + members.join(", ") + " together"),
              ),
      }),
    ),
  );

/** Check a row or column. Explicit sequences run before the automatic keyboard and pointer checks. */
export const checkGroup = (group: GroupOptions) => auditGroup(group).pipe(Effect.asVoid);

export {
  checkScenarios,
  exploreScenarios,
  replayScenario,
  type Exploration,
  type ScenarioFixture,
  scenarios,
  ScenarioFailed,
  type Scenario,
  type Scenarios,
} from "./internal/audit/scenarios.ts";

/** Check the rendered fixture before crediting a scenario as covered. */
export const verifyScenario = (scenario: Scenario, fixture: ScenarioFixture) =>
  Effect.gen(function* () {
    const page = yield* browserPage;

    const issues = yield* Effect.tryPromise({
      try: () => page.evaluate(readScenario, { scenario, fixture }, { exposeFunctions: true }),
      catch: hostFailed("playwright"),
    });

    yield* issues.length ? Effect.fail(invalidGeometry(issues.join("\n"))) : Effect.void;
  });

/** Integer viewport widths on either side of readable CSS media queries. */
export const breakpoints = (initialFontSize = 16) =>
  Effect.flatMap(browserPage, (page) =>
    Effect.tryPromise({
      try: () => page.evaluate(boundaries, initialFontSize, { exposeFunctions: true }),
      catch: hostFailed("playwright"),
    }),
  );
