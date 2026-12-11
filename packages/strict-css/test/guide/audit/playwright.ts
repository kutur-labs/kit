// The audit from Node: Chromium opens the page at `url` once per variation, and the run fails
// with the findings of the first variation that has any, or with why the page did not open.
// `statements` is the build's `.vite/strict-css-statements.json`, which the audit holds the
// page to.
import * as NodeServices from "@effect/platform-node/NodeServices";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Data, Effect, Layer } from "effect";
import { chromium } from "playwright";

/** The browser did not launch, open a page or navigate. */
export class BrowserFailed extends Data.TaggedError("BrowserFailed")<{
  readonly cause: unknown;
}> {
  override get message(): string {
    return `The browser failed: ${this.cause instanceof Error ? this.cause.message : String(this.cause)}`;
  }
}

/** The server answered the page with no document, or with an error status. */
export class PageNotServed extends Data.TaggedError("PageNotServed")<{
  readonly url: string;
  readonly status: number | null;
}> {
  override get message(): string {
    return `${this.url} answered ${this.status ?? "no document"}, so there is no page to audit.`;
  }
}

const failed = (cause: unknown) => new BrowserFailed({ cause });

export const audited = (url: string, statements: string) =>
  Effect.gen(function* () {
    const browser = yield* Effect.acquireRelease(
      Effect.tryPromise({ try: () => chromium.launch(), catch: failed }),
      (launched) => Effect.promise(() => launched.close()),
    );

    for (const { context } of Audit.variations) {
      const page = yield* Effect.acquireRelease(
        Effect.tryPromise({ try: () => browser.newPage(context), catch: failed }),
        (opened) => Effect.promise(() => opened.close()),
      );

      // Built before the first navigation: the motion recorder is an init script, which runs in
      // every document the page opens. Options every page shares are the host's defaults: any
      // page of the app may hold a payment frame, which no rule checks, and a selector of the
      // defaults may match nothing. A call's own options are the page's, and each must match.
      yield* Effect.gen(function* () {
        yield* Effect.tryPromise({ try: () => page.goto(url), catch: failed }).pipe(
          Effect.filterOrFail(
            (response) => response?.ok() === true,
            (response) => new PageNotServed({ url, status: response?.status() ?? null }),
          ),
        );

        yield* Audit.check();
      }).pipe(
        Effect.provide(
          Layer.mergeAll(
            Audit.layerPlaywright(page, { defaults: [{ exclude: "#payment-frame" }] }),
            Audit.layerStatementsFile(statements),
          ),
        ),
      );
    }
  }).pipe(Effect.scoped, Effect.provide(NodeServices.layer));
