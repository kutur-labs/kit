// The one error of the audit, and what was wrong as its `reason`, as `StyleError` and
// `effect/PlatformError` have it. The page fails with it as the host does: a reason crosses the
// page's boundary in a response and is decoded with these schemas.
import * as Schema from "effect/Schema";

/** The host's driver threw: the page closed, navigated during a run, or lost its context. */
export const HostFailed = Schema.TaggedStruct("HostFailed", {
  host: Schema.String,
  cause: Schema.Defect(),
});

/**
 * A second host layer was built for a page another one already serves: one host serves a page,
 * and its `defaults` are the options of every run there. Two merged would keep one's defaults.
 */
export const SecondHost = Schema.TaggedStruct("SecondHost", { host: Schema.String });

/**
 * A check that drives the page was given a host and a driver that are not of one page: the host
 * measures another page than the driver drives (`otherPage`), or it names none (`unnamedPage`), as
 * one built by hand does.
 */
export const DriverMismatch = Schema.TaggedStruct("DriverMismatch", {
  by: Schema.Literals(["otherPage", "unnamedPage"]),
});

/** The page holds no audit program: the layer was not built for this page or document. */
export const NotInstalled = Schema.TaggedStruct("NotInstalled", { host: Schema.String });

/** The page holds the program of another build of the package than the host's. */
export const ScriptMismatch = Schema.TaggedStruct("ScriptMismatch", {
  host: Schema.String,
  page: Schema.Array(Schema.String),
});

/** The page's answer did not decode. */
export const ResultUndecoded = Schema.TaggedStruct("ResultUndecoded", { issue: Schema.String });

/**
 * An option the audit cannot use: a selector that does not parse, an attribute name that is a
 * selector, or a value its schema refuses. `option` is its path, such as `settling` or
 * `inline.sometimes`.
 */
export const InvalidOption = Schema.TaggedStruct("InvalidOption", {
  option: Schema.String,
  value: Schema.String,
  expected: Schema.String,
});

export const ControlDiscoveryFailed = Schema.TaggedStruct("ControlDiscoveryFailed", {
  issue: Schema.String,
});

/**
 * A popup could not be checked: its trigger is not one element, took no focus, shows nothing or can
 * be scrolled out of the window where `canScrollOut` denies it or the reverse, the page did not come to
 * rest or could not be put back, or the document has no scrolling element.
 */
export const PopupCheckFailed = Schema.TaggedStruct("PopupCheckFailed", { issue: Schema.String });

/** The `root` option matches no element. */
export const RootNotFound = Schema.TaggedStruct("RootNotFound", { root: Schema.String });

/**
 * A selector the call gave in its own options matches no element in scope or around it: one of
 * `exclude`, or a key of `checkedByEye`, which would leave an element unchecked or a finding
 * raised.
 */
export const MatchesNothing = Schema.TaggedStruct("MatchesNothing", {
  option: Schema.Literals(["exclude", "checkedByEye"]),
  selector: Schema.String,
});

/**
 * No element in scope that a run checks has a box with an area, and no text shows: an app that
 * failed to mount, a route that answered nothing, a test that drew nothing, or an `exclude` that
 * leaves out all there is.
 */
export const NothingRendered = Schema.TaggedStruct("NothingRendered", { root: Schema.String });

/**
 * The page matches `(forced-colors: active)`, but the engine does not replace its colors, as
 * WebKit's emulation does not: the rules that read forced colors would read the author's.
 */
export const ForcedColorsUnemulated = Schema.TaggedStruct("ForcedColorsUnemulated", {
  engine: Schema.String,
});

/** Something still animated, or carried a `settling` attribute, after 5 seconds. */
export const NotSettled = Schema.TaggedStruct("NotSettled", {
  at: Schema.String,
  by: Schema.Literals(["animating", "marked"]),
  attribute: Schema.NullOr(Schema.String),
});

/**
 * Under reduced motion at the strict level, what moved cannot be known: no recorder runs
 * (`notRunning`), the recorder started after an element in scope was drawn (`startedLate`), or
 * the document was replaced under it (`documentReplaced`).
 */
export const MotionUnrecorded = Schema.TaggedStruct("MotionUnrecorded", {
  by: Schema.Literals(["notRunning", "startedLate", "documentReplaced"]),
  at: Schema.NullOr(Schema.String),
});

/** The engine focused an element without matching `:focus-visible`. */
export const FocusVisibleUnsupported = Schema.TaggedStruct("FocusVisibleUnsupported", {
  at: Schema.String,
});

/** The page cannot make the 2D canvas colors are read through. */
export const NoCanvas = Schema.TaggedStruct("NoCanvas", {});

/**
 * The page could not read its own pixels: the host's screenshot failed, or its image did not
 * decode. The rules read pixels where computed styles cannot give a color, as over an image.
 */
export const PixelsFailed = Schema.TaggedStruct("PixelsFailed", {
  host: Schema.String,
  issue: Schema.String,
});

/** The Vitest layer runs where no browser lays out boxes, such as happy-dom, jsdom or Node. */
export const UnsupportedHost = Schema.TaggedStruct("UnsupportedHost", { found: Schema.String });

/**
 * The build's statements could not be read: no file at the path, no plugin serving them in dev,
 * or a manifest that did not decode.
 */
export const StatementsUnreadable = Schema.TaggedStruct("StatementsUnreadable", {
  from: Schema.String,
  issue: Schema.String,
});

/** The page links a stylesheet of another build than the one whose statements were read. */
export const StatementsStale = Schema.TaggedStruct("StatementsStale", {
  manifest: Schema.String,
  page: Schema.Array(Schema.String),
});

/**
 * The run measured the page, and the artifacts layer could not keep its screenshots: a directory
 * that cannot be written, or a file of them that did not decode.
 */
export const ArtifactsUnsaved = Schema.TaggedStruct("ArtifactsUnsaved", { issue: Schema.String });

export const AuditErrorReason = Schema.Union([
  HostFailed,
  SecondHost,
  DriverMismatch,
  NotInstalled,
  ScriptMismatch,
  ResultUndecoded,
  InvalidOption,
  ControlDiscoveryFailed,
  PopupCheckFailed,
  RootNotFound,
  MatchesNothing,
  NothingRendered,
  ForcedColorsUnemulated,
  NotSettled,
  MotionUnrecorded,
  FocusVisibleUnsupported,
  NoCanvas,
  PixelsFailed,
  UnsupportedHost,
  StatementsUnreadable,
  StatementsStale,
  ArtifactsUnsaved,
]).pipe(Schema.toTaggedUnion("_tag"));

export type AuditErrorReason = typeof AuditErrorReason.Type;

// A host as people name it.
const hostName = (host: string) => (host === "playwright" ? "Playwright" : "Vitest");

// A cause's message, which may end a sentence of its own, inside one of ours.
const clause = (issue: string) => issue.trim().replace(/\.+$/, "");

const sentence = (reason: AuditErrorReason): string =>
  AuditErrorReason.match(reason, {
    HostFailed: ({ host, cause }) =>
      `The ${hostName(host)} host failed while it drove the page: ${cause instanceof Error ? cause.message : String(cause)}`,
    SecondHost: ({ host }) =>
      `A second ${hostName(host)} host layer was built for a page another host layer already serves. One host serves a page: build one layer, and give it every option all runs share in one list, defaults: [preset, own].`,
    DriverMismatch: ({ by }) =>
      ({
        otherPage:
          "Audit.Driver is not the page that Audit.Host measures, so the check would drive one page and measure another. Take both from one Audit.layerPlaywright(page): a layer that wraps its host keeps the driver with Layer.provideMerge.",
        unnamedPage:
          "Audit.Host names no Playwright page, so the audit cannot tell that Audit.Driver drives the page it measures. Take both from one Audit.layerPlaywright(page): a layer that wraps its host spreads it, Audit.Host.of({ ...host, screenshot }).",
      })[by],
    NotInstalled: ({ host }) =>
      `The page holds no audit program. Build Audit.layer${host === "playwright" ? "Playwright" : "Vitest"} for this page before the run, and keep its scope open while the page is audited.`,
    ScriptMismatch: ({ host, page }) =>
      `The page holds the audit program of another build of @kutur-kit/strict-css (${page.join(", ")}) than the host's (${host}). Install one copy of the package.`,
    ResultUndecoded: ({ issue }) => `The page's answer did not decode: ${issue}`,
    ControlDiscoveryFailed: ({ issue }) => `Cannot identify control groups. ${issue}`,
    PopupCheckFailed: ({ issue }) => `Cannot check the popup. ${issue}`,
    InvalidOption: ({ option, value, expected }) =>
      `The option ${option} is ${value}, where the audit expects ${expected}.`,
    MatchesNothing: ({ option, selector }) =>
      `The ${option} selector "${selector}" matches no element in scope or around it, so it ${option === "exclude" ? "excludes" : "marks as checked by eye"} nothing. Correct the selector, or leave it out on this page.`,
    NothingRendered: ({ root }) =>
      `Nothing is rendered in "${root}": no element in it has a box with an area, and no text shows. Check that the page loaded and the app mounted before the run.`,
    ForcedColorsUnemulated: ({ engine }) =>
      `The page matches (forced-colors: active), but ${engine} does not replace its colors, so the audit would read the author's colors as forced ones. Run the forced-colors variations in Chromium or Firefox.`,
    RootNotFound: ({ root }) =>
      `No element matches the root "${root}". Pass the selector of an element on the page, or leave root out to check the whole body.`,
    NotSettled: ({ at, by, attribute }) =>
      `${at} ${by === "animating" ? "was still animating" : `still carried ${attribute ?? "a settling attribute"}`} after 5s, so the audit cannot measure the page at rest. Let finite animations and transitions end, or exclude the element.`,
    MotionUnrecorded: ({ by, at }) =>
      ({
        notRunning:
          "No motion recorder runs in this document, so the audit cannot tell what moved under reduced motion. Keep the host layer's scope open while the page is audited.",
        startedLate: `${at ?? "An element"} was drawn before the motion recorder started, so what it did before then is unknown. Build the host layer before the app renders: before the first navigation in Playwright, or around each test in Vitest.`,
        documentReplaced:
          "The document was replaced and the motion recorder did not follow it, so the audit cannot tell what moved under reduced motion.",
      })[by],
    FocusVisibleUnsupported: ({ at }) =>
      `${at} took focus without matching :focus-visible, so the audit cannot see its keyboard focus style. Run the audit in an engine that supports focus({ focusVisible: true }).`,
    NoCanvas: () => "The audit reads colors through a 2D canvas, which this page cannot create.",
    PixelsFailed: ({ host, issue }) =>
      `The page could not read its pixels through the ${hostName(host)} host: ${clause(issue)}. The audit reads them where computed styles give no color, as over an image or a gradient, and to see what focus changes.`,
    StatementsUnreadable: ({ from, issue }) =>
      `The build's statements could not be read from ${from}: ${clause(issue)}. In Vitest put the plugin of @kutur-kit/strict-css/vite in the config and use Audit.layerStatementsServer(); after a build use Audit.layerStatementsFile with the build's .vite/strict-css-statements.json; where the app has no style modules, provide Audit.layerStatementsNone({ because }).`,
    StatementsStale: ({ manifest, page }) =>
      `The statements were read from the build of ${manifest}, and the page links ${page.join(", ")}: read the statements of the build the page is served from.`,
    ArtifactsUnsaved: ({ issue }) =>
      `The audit measured the page, and its screenshots were not saved: ${clause(issue)}.`,
    UnsupportedHost: ({ found }) =>
      `The audit needs a browser that lays out boxes, and found ${found}. Run it in Vitest browser mode or through Playwright.`,
  });

/** What kept the audit from measuring the page. Its `reason` says what. */
export class AuditError extends Schema.TaggedError<AuditError, { readonly brand: unique symbol }>()(
  "AuditError",
  {
    reason: AuditErrorReason,
  },
) {
  override get message(): string {
    return sentence(this.reason);
  }
}
