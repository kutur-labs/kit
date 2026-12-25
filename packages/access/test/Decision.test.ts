import { it } from "@effect/vitest";
import { Effect, ErrorReporter, Layer, Schema } from "effect";
import { expect } from "vitest";

import { Decision, Permission } from "../src/index.ts";

it.effect("does not report refusals as faults, but reports the policy's own errors", () =>
  Effect.gen(function* () {
    class Unavailable extends Schema.TaggedError<Unavailable, { readonly brand: unique symbol }>()(
      "Unavailable",
      {},
    ) {}

    class ViewReport extends Permission.Service<ViewReport>()("test/ViewReport", {
      target: Schema.Literals(["public", "secret", "unreadable"]),
      error: Unavailable,
    }) {}

    class ShareReport extends Permission.Service<ShareReport>()("test/ShareReport", {
      target: ViewReport.definition.target,
      error: Schema.Union([ViewReport.Denied, Unavailable]),
    }) {}

    const ViewReportLayer = ViewReport.toLayer((report) =>
      report === "unreadable"
        ? Effect.fail(new Unavailable())
        : Effect.succeed(report === "secret" ? Decision.deny() : Decision.allow()),
    );

    const ShareReportLayer = ShareReport.toLayer(
      Effect.map(
        ViewReport,
        (view) => (report) => Effect.as(view.require(report), Decision.allow()),
      ),
    );

    const reported: Array<unknown> = [];
    const reporter = ErrorReporter.make(({ error }) => reported.push(error.name));

    // Reports failures as Effect.withErrorReporting does, under which HttpApiBuilder runs handlers.
    const handle = <E, R>(effect: Effect.Effect<void, E, R>) =>
      effect.pipe(Effect.tapCause(ErrorReporter.report), Effect.flip);

    yield* Effect.gen(function* () {
      yield* handle(ViewReport.require("secret"));
      yield* handle(ShareReport.require("secret"));
      yield* handle(ViewReport.require("public").pipe(Permission.restrictTo([ShareReport])));

      expect(reported).toEqual([]);

      yield* handle(ViewReport.require("unreadable"));

      expect(reported).toEqual(["Unavailable"]);
    }).pipe(
      Effect.provide(
        ShareReportLayer.pipe(
          Layer.provideMerge(ViewReportLayer),
          Layer.merge(ErrorReporter.layer([reporter])),
        ),
      ),
    );
  }),
);

it("encodes refusals for clients with the permission and a 403 status, without reasons", () => {
  const denied = new Decision.Denied({ permission: "notes.edit" });

  const encoded = Schema.encodeSync(Decision.Denied)(denied);

  expect(new Set(Object.keys(encoded))).toEqual(new Set(["_tag", "permission"]));
  expect(encoded).toHaveProperty("_tag", "AccessDenied");
  expect(encoded).toHaveProperty("permission", "notes.edit");
  expect(Schema.resolveAnnotations(Decision.Denied)?.["httpApiStatus"]).toBe(403);
});

it("marks policy denials apart from restrictions and unmet requirements", () => {
  expect(Decision.deny()).toMatchObject({ by: "policy" });
  expect(Decision.deny()).not.toHaveProperty("reason");
  expect(Decision.deny("Hidden")).toMatchObject({ by: "policy", reason: "Hidden" });
  expect(Decision.restricted()).toMatchObject({ by: "restriction" });
  expect(Decision.unmet("notes.view")).toMatchObject({
    by: "requirement",
    requirement: "notes.view",
  });
});
