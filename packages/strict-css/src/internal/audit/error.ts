// The one error of the audit, and what was wrong as its `reason`, as `StyleError` and
// `effect/PlatformError` have it. The page fails with it as the host does: a reason crosses the
// page's boundary in a response and is decoded with these schemas.
import * as Schema from "effect/Schema";

/** The host's driver threw: the page closed, navigated during a run, or lost its context. */
export const HostFailed = Schema.TaggedStruct("HostFailed", {
  host: Schema.String,
  cause: Schema.Defect(),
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

/** The `root` option matches no element. */
export const RootNotFound = Schema.TaggedStruct("RootNotFound", { root: Schema.String });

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

/** The Vitest layer runs where no browser lays out boxes, such as happy-dom, jsdom or Node. */
export const UnsupportedHost = Schema.TaggedStruct("UnsupportedHost", { found: Schema.String });

export const AuditErrorReason = Schema.Union([
  HostFailed,
  NotInstalled,
  ScriptMismatch,
  ResultUndecoded,
  RootNotFound,
  NotSettled,
  MotionUnrecorded,
  FocusVisibleUnsupported,
  NoCanvas,
  UnsupportedHost,
]).pipe(Schema.toTaggedUnion("_tag"));

export type AuditErrorReason = typeof AuditErrorReason.Type;

const sentence = (reason: AuditErrorReason): string =>
  AuditErrorReason.match(reason, {
    HostFailed: ({ host, cause }) =>
      `The ${host} host failed while it drove the page: ${cause instanceof Error ? cause.message : String(cause)}`,
    NotInstalled: ({ host }) =>
      `The page holds no audit program. Build Audit.layer${host === "playwright" ? "Playwright" : "Vitest"} for this page before the run, and keep its scope open while the page is audited.`,
    ScriptMismatch: ({ host, page }) =>
      `The page holds the audit program of another build of @kutur-kit/strict-css (${page.join(", ")}) than the host's (${host}). Install one copy of the package.`,
    ResultUndecoded: ({ issue }) => `The page's answer did not decode: ${issue}`,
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
