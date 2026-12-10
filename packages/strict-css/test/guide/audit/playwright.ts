// The audit from Node: Chromium opens the page at `url` once per variation, and the run fails
// with the findings of the first variation that has any.
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Effect } from "effect";
import { chromium } from "playwright";

export const audited = (url: string) =>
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

      // Built before the first navigation: the motion recorder is an init script, which runs in
      // every document the page opens.
      yield* Effect.gen(function* () {
        yield* Effect.promise(() => page.goto(url));
        yield* Audit.check({ exclude: "#payment-frame" });
      }).pipe(Effect.provide(Audit.layerPlaywright(page)));
    }
  }).pipe(Effect.scoped);
