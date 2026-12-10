// The audit from Node, with the package's preset: Chromium opens the page at `url` once per
// variation, and the run fails with the findings of the first variation that has any.

import * as EffectUiAudit from "@kutur-kit/effect-ui/audit";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Effect, Layer } from "effect";
import { chromium, type Page } from "playwright";

// Built before the first navigation: the motion recorder is an init script, which runs in every
// document the page opens.
const auditing = (page: Page) =>
  Layer.mergeAll(Audit.layerPlaywright(page), Audit.layerDefaults(EffectUiAudit.preset));

export const audited = (url: string, options: Audit.Options = {}) =>
  Effect.gen(function* () {
    const browser = yield* Effect.acquireRelease(
      Effect.promise(() => chromium.launch()),
      (launched) => Effect.promise(() => launched.close()),
    );

    for (const { context } of Audit.variations) {
      const page = yield* Effect.acquireRelease(
        Effect.promise(() => browser.newPage(context)),
        (opened) => Effect.promise(() => opened.close()),
      );

      yield* Effect.gen(function* () {
        yield* Effect.promise(() => page.goto(url));
        yield* Audit.check(options);
      }).pipe(Effect.provide(auditing(page)));
    }
  }).pipe(Effect.scoped);
