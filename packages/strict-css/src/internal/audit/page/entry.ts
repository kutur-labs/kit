// The page's registry: the motion recorder, held by a count of the host layers that acquired it,
// and the runs, one at a time. The Vitest host imports this module into the test's page; the
// package build bundles it, Effect included, into the script the Playwright host injects.

import type { Registry } from "../protocol.ts";

import * as Effect from "effect/Effect";
import * as Exit from "effect/Exit";
import * as Schema from "effect/Schema";
import * as Scope from "effect/Scope";
import * as Semaphore from "effect/Semaphore";

import { AuditError, AuditErrorReason } from "../error.ts";
import { prefix } from "../geometry.ts";
import { layoutRequest } from "../layout.ts";
import { RequestJson, Response, ResponseJson } from "../protocol.ts";
import { audited } from "./dom.ts";
import { geometryTools } from "./geometry.ts";
import { layout } from "./layout.ts";
import * as Pixels from "./pixels.ts";
import { program } from "./program.ts";
import * as Recorder from "./recorder.ts";

interface Held {
  readonly scope: Scope.Closeable;
  readonly recorder: Recorder.Recorder;
  count: number;
}

interface State {
  held: Held | undefined;
}

const encode = Schema.encodeSync(ResponseJson);

const decodeRequest = Schema.decodeUnknownEffect(RequestJson);

/** A registry of its own: one a realm holds. */
export const install = (): Registry => {
  const geometry = geometryTools();
  const state: State = { held: undefined };
  // Two runs at once would adopt each other's sheets and move each other's focus.
  const one = Semaphore.makeUnsafe(1);

  const once = (request: string, pixels: Pixels.Pixels["Service"], where: string | undefined) =>
    decodeRequest(request).pipe(
      Effect.mapError(
        (error) =>
          new AuditError({
            reason: AuditErrorReason.cases.ResultUndecoded.make({ issue: error.message }),
          }),
      ),
      Effect.flatMap((decoded) =>
        program(decoded, state.held?.recorder).pipe(Effect.provideService(Pixels.Pixels, pixels)),
      ),
      Effect.map((findings) =>
        encode(Response.cases.Measured.make({ findings, page: audited(where) })),
      ),
      Effect.catchTag("AuditError", (error) =>
        Effect.succeed(encode(Response.cases.Refused.make({ reason: error.reason }))),
      ),
    );

  return {
    acquire: () => {
      if (state.held !== undefined) {
        state.held.count += 1;

        return state.held.count;
      }

      const scope = Scope.makeUnsafe();
      const recorder = Effect.runSync(Scope.provide(scope)(Recorder.make));
      state.held = { scope, recorder, count: 1 };

      return 1;
    },
    release: () => {
      const { held } = state;

      if (held === undefined) return;
      held.count -= 1;

      if (held.count > 0) return;
      geometry.clear();
      state.held = undefined;
      Effect.runSync(Scope.close(held.scope, Exit.void));
    },
    run: (request, { host, capture, where }, signal) =>
      Effect.runPromise(
        one.withPermits(1)(
          request === layoutRequest
            ? layout(where)
            : request.startsWith(prefix)
              ? geometry.run(request.slice(prefix.length), capture)
              : once(request, Pixels.make(host, capture), where),
        ),
        signal === undefined ? {} : { signal },
      ),
  };
};

interface Shared {
  registry: Registry | undefined;
}

const shared: Shared = { registry: undefined };

/** The registry of this realm, made at the first call. */
export const registry = (): Registry => {
  shared.registry ??= install();

  return shared.registry;
};
