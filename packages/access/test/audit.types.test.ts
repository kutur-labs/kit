import type * as Audit from "@kutur-kit/audit/Audit";

import { type Layer, Schema } from "effect";
import { expectTypeOf, it } from "vitest";

import * as PermissionAudit from "../src/audit.ts";
import { Decision, Permission } from "../src/index.ts";

class View extends Permission.Service<View>()("test/View", {
  target: Schema.Struct({ id: Schema.String, email: Schema.String }),
}) {}

class Publish extends Permission.Service<Publish>()("test/Publish", {}) {}

const ViewLayer = View.toLayer(() => Decision.allow());

const PublishLayer = Publish.toLayer(() => Decision.allow());

it("adds the audit log to the requirements of recorded Layers", () => {
  const recorded = ViewLayer.pipe(PermissionAudit.record(View));

  expectTypeOf<Layer.Success<typeof recorded>>().toEqualTypeOf<View>();
  expectTypeOf<Layer.Services<typeof recorded>>().toEqualTypeOf<Audit.AuditLog>();
});

it("rejects views describing fields the target does not have", () => {
  ViewLayer.pipe(PermissionAudit.record(View, { view: Schema.Struct({ id: Schema.String }) }));
  ViewLayer.pipe(PermissionAudit.record(View, { view: false }));
  // @ts-expect-error -- the target has no `name` field
  ViewLayer.pipe(PermissionAudit.record(View, { view: Schema.Struct({ name: Schema.String }) }));
});

it("rejects views for permissions without a target", () => {
  PublishLayer.pipe(PermissionAudit.record(Publish, { view: false }));
  const view = Schema.Struct({ id: Schema.String });

  // @ts-expect-error -- Publish has no target to view
  PublishLayer.pipe(PermissionAudit.record(Publish, { view }));
});

it("accepts only sets of decision outcomes that record something", () => {
  PublishLayer.pipe(PermissionAudit.record(Publish, { outcomes: ["Deny"] }));
  PublishLayer.pipe(PermissionAudit.record(Publish, { outcomes: ["Allow", "Deny"] }));
  // @ts-expect-error -- decisions have no such outcome
  PublishLayer.pipe(PermissionAudit.record(Publish, { outcomes: ["Denied"] }));
  // @ts-expect-error -- an empty set would record nothing
  PublishLayer.pipe(PermissionAudit.record(Publish, { outcomes: [] }));
});
