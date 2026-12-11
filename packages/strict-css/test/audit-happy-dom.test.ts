// @vitest-environment happy-dom
// The Vitest layer under happy-dom, which has a document whose boxes measure 0×0: every rule
// would pass there, so the layer refuses it.

import { expect, it } from "@effect/vitest";
import { Effect, Layer } from "effect";

import * as Audit from "../src/Audit.ts";

it.effect("refuses a document that lays out no boxes", () =>
  Effect.gen(function* () {
    expect("document" in globalThis).toBe(true);

    const error = yield* Effect.flip(
      Audit.run().pipe(
        Effect.provide(
          Layer.mergeAll(Audit.layerVitest(), Audit.layerStatementsNone({ because: "no page" })),
        ),
      ),
    );

    expect(error.reason).toEqual(
      Audit.AuditErrorReason.cases.UnsupportedHost.make({
        found: "a document that lays a 10px box out 0px wide",
      }),
    );
  }),
);
