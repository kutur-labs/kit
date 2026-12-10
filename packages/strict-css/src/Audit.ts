import type { Options } from "./internal/audit/options.ts";

/**
 * The accessibility audit of a page in a browser: what needs layout, focus and animations, which
 * the build does not read yet and axe-core leaves out. Control edges, keyboard focus, pointer
 * targets, reflow, clipped text, movement under reduced motion, state under forced colors, and
 * class declarations a style attribute shadows.
 *
 * A test provides a host, `Audit.layerVitest` in Vitest browser mode or
 * `Audit.layerPlaywright(page)` from Node, and runs `Audit.run` for the findings as data or
 * `Audit.check` to fail with them. The checks are an Effect program that runs in the page and
 * answers in JSON, which the host decodes into the finding classes below.
 *
 * Test code only: no view imports this module, and nothing of it reaches an app's bundle.
 *
 * @since 0.1.0
 */
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Predicate from "effect/Predicate";
import * as Schema from "effect/Schema";

import { AuditError, AuditErrorReason } from "./internal/audit/error.ts";
import { Finding } from "./internal/audit/finding.ts";
import { merge } from "./internal/audit/options.ts";
import { keyPrefix, RequestJson, Response, ResponseJson } from "./internal/audit/protocol.ts";

/**
 * The finding classes, one per rule, and their union `Finding`, a schema whose `guards`,
 * `isAnyOf` and `match` take the tags.
 *
 * @since 0.1.0
 * @category findings
 */
export {
  Clipped,
  ClippedReason,
  Edge,
  EdgeReason,
  Finding,
  Focus,
  FocusReason,
  Hex,
  Inline,
  InlineReason,
  Motion,
  MotionReason,
  Reflow,
  ReflowReason,
  RuleName,
  State,
  StateReason,
  Target,
  TargetReason,
  Unmeasured,
  UnmeasuredReason,
} from "./internal/audit/finding.ts";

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
export { variation, variations } from "./internal/audit/variation.ts";

export type {
  Context as VariationContext,
  Name as VariationName,
  Variation,
} from "./internal/audit/variation.ts";

/**
 * A refinement by tag: `findings.filter(Audit.is(["Target"]))`.
 *
 * @since 0.1.0
 * @category findings
 */
export const is = Finding.isAnyOf;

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
}) {
  /** One line a finding: its message. */
  override get message(): string {
    return this.findings.map((finding) => finding.message).join("\n");
  }
}

/**
 * The options every run in a layer's scope starts from, such as a library's preset. Default: none.
 *
 * @since 0.1.0
 * @category options
 */
export const Defaults = Context.Reference<Options>("@kutur-kit/strict-css/Audit/Defaults", {
  defaultValue: () => ({}),
});

/**
 * Provides `Defaults`. Two such layers do not merge: the inner one replaces the outer. Merge
 * presets with `Audit.merge` first: `Audit.layerDefaults(Audit.merge(preset, own))`.
 *
 * @since 0.1.0
 * @category options
 */
export const layerDefaults = (options: Options): Layer.Layer<never> =>
  Layer.succeed(Defaults)(options);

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
    /** One run in the page: a JSON request in, a JSON response out. */
    readonly run: (request: string) => Effect.Effect<string, AuditError>;
  }
>()("@kutur-kit/strict-css/Audit/Host") {}

const hostFailed = (host: string) => (cause: unknown) =>
  new AuditError({ reason: AuditErrorReason.cases.HostFailed.make({ host, cause }) });

const unsupported = (found: string) =>
  new AuditError({ reason: AuditErrorReason.cases.UnsupportedHost.make({ found }) });

// A browser that lays out boxes: happy-dom and jsdom have a document whose boxes measure 0×0.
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
 * Vitest browser mode: the program runs in the test's own page, imported through Vite as any
 * module, and shares the test's copy of effect. The motion recorder starts when the layer is
 * built and stops when its scope closes, so build it before the test renders: with
 * `layer(Audit.layerVitest, { buildPerTest: true })` each test has a recorder of its own. Fails
 * with `UnsupportedHost` outside a browser.
 *
 * @since 0.1.0
 * @category host
 */
export const layerVitest: Layer.Layer<Host, AuditError> = Layer.effect(
  Host,
  Effect.gen(function* () {
    yield* probe;
    const { registry } = yield* Effect.promise(() => import("./internal/audit/page/entry.ts"));
    const installed = registry();

    yield* Effect.acquireRelease(Effect.sync(installed.acquire), () =>
      Effect.sync(installed.release),
    );

    return Host.of({
      name: "vitest",
      run: (request) =>
        Effect.tryPromise({
          try: (signal) => installed.run(request, signal),
          catch: hostFailed("vitest"),
        }),
    });
  }),
);

/**
 * What `layerPlaywright` calls on a page: a page of `playwright` or `playwright-core` 1.65 or
 * later, or the one an effect-playwright `Page` holds.
 *
 * @since 0.1.0
 * @category host
 */
export interface PlaywrightPage {
  readonly addInitScript: (script: { readonly content: string }) => Promise<Disposable>;
  readonly evaluate: <R>(expression: string) => Promise<R>;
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

// A specifier made at run time, so Vite, which transforms this module for Vitest's page too,
// neither resolves nor bundles the script there. Node resolves it from this package.
const pageScript = "#audit-page";

/**
 * Playwright, driven from Node: the program is the package's bundled script, injected into
 * every document of the page by an init script and into the open one at once. Build the layer
 * before the first navigation, so the recorder runs before the app renders. Expressions go into
 * the page as text, which a Content-Security-Policy without 'unsafe-eval' still lets through.
 *
 * @since 0.1.0
 * @category host
 */
export const layerPlaywright = (page: PlaywrightPage): Layer.Layer<Host, AuditError> =>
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

      yield* Effect.acquireRelease(
        Effect.tryPromise({ try: () => page.evaluate<undefined>(acquire), catch: failed }),
        () =>
          Effect.tryPromise(() => page.evaluate<undefined>(`${registry}?.release()`)).pipe(
            Effect.ignore,
          ),
      );

      // A run's answer, or, where the document holds no program of this build, the versions of
      // those it holds.
      const asked = (request: string) => `(() => {
  const registry = ${registry};
  if (registry !== undefined) return registry.run(${JSON.stringify(request)});
  const prefix = ${JSON.stringify(keyPrefix)};
  return Object.getOwnPropertySymbols(globalThis).flatMap((symbol) =>
    symbol.description?.startsWith(prefix) ? [symbol.description.slice(prefix.length)] : []);
})()`;

      return Host.of({
        name: "playwright",
        run: (request) =>
          Effect.tryPromise({
            try: () => page.evaluate<typeof PageAnswer.Encoded>(asked(request)),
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

const encodeRequest = Schema.encodeSync(RequestJson);

const decodeResponse = Schema.decodeUnknownEffect(ResponseJson);

/**
 * The findings of one run of the page as it is now, `[]` where there are none. The options
 * merge over `Defaults`. Fails with `AuditError` where the page cannot be measured.
 *
 * @since 0.1.0
 * @category running
 */
export const run = Effect.fn("Audit.run")(function* (options: Options = {}) {
  const host = yield* Host;
  const defaults = yield* Defaults;
  const answer = yield* host.run(encodeRequest({ options: merge(defaults, options) }));
  const response = yield* decodeResponse(answer).pipe(Effect.mapError(undecoded));

  return yield* Response.match(response, {
    Measured: ({ findings }) => Effect.succeed(findings),
    Refused: ({ reason }) => Effect.fail(new AuditError({ reason })),
  });
});

/**
 * One run, which fails with `AuditFailed` carrying the findings where there are any.
 *
 * @since 0.1.0
 * @category running
 */
export const check = Effect.fn("Audit.check")(function* (options: Options = {}) {
  const findings = yield* run(options);

  return yield* findings.length === 0 ? Effect.void : Effect.fail(new AuditFailed({ findings }));
});
