import { inspect } from "node:util";

import { it } from "@effect/vitest";
import { ByteSize, Cause, Context, Data, Effect, References, Schema, Stream } from "effect";
import { expect, it as test } from "vitest";

import * as AssetBucket from "../src/AssetBucket.ts";
import * as Memory from "../src/memory.ts";
import { printed } from "./observe.ts";

class Public extends AssetBucket.Service<Public>()("public") {}

test("names buckets by their id, apart from their service key", () => {
  expect(Public.id).toBe("public");
  expect(Public.key).toBe("@kutur-kit/assets/AssetBucket/public");
});

class StoreError extends Data.TaggedError("PlatformError")<{
  readonly message?: string;
  readonly cause?: unknown;
  readonly response?: { readonly status: number };
  readonly status?: number;
}> {}

class KeyError extends Data.TaggedError("ada")<{ readonly code: string }> {}

/** What an operation of a bucket fails with when its store fails with the cause. */
const failedWith = (cause: NonNullable<unknown>) => {
  const failure = Effect.fail(cause);

  const bucket = AssetBucket.make(Public, {
    put: () => failure,
    create: () => failure,
    get: () => failure,
    head: () => failure,
    delete: () => failure,
  });

  return Effect.flip(bucket.delete("avatar/ada"));
};

it.effect("names what a store failed with by known tags, names, codes and statuses alone", () =>
  Effect.gen(function* () {
    const wrapped = new StoreError({
      message: "GET https://storage.test/avatar/ada",
      cause: Object.assign(new RangeError("/data/avatar/ada"), { code: 10_001 }),
    });

    const cyclic = new TypeError("avatar/ada");

    cyclic.cause = cyclic;

    const throwing = {
      get cause() {
        throw new Error("avatar/ada");
      },
    };

    const reasons = [
      [wrapped, { reason: "PlatformError: RangeError: 10001" }],
      [new StoreError({ response: { status: 503 } }), { reason: "PlatformError", status: 503 }],
      [new StoreError({ cause: { status: 404 } }), { reason: "PlatformError", status: 404 }],
      // Text and numbers of the storage's own, which can be the key.
      [new KeyError({ code: "ada" }), { reason: "Unknown" }],
      [
        Object.assign(new KeyError({ code: "ada" }), { name: "TypeError" }),
        { reason: "TypeError" },
      ],
      [{ name: "avatar/ada", code: 1815, status: 1815 }, { reason: "Unknown" }],
      [cyclic, { reason: "TypeError" }],
      [throwing, { reason: "Unknown" }],
      [new Error("avatar/ada"), { reason: "Unknown" }],
      ["avatar/ada", { reason: "Unknown" }],
    ] as const;

    for (const [cause, described] of reasons) {
      const error = yield* failedWith(cause);

      expect(error).toMatchObject({ operation: "delete", bucket: "public", ...described });
      expect(error.status === undefined).toBe(!("status" in described));
      expect(printed(error)).not.toMatch(/ada|1815/u);
    }
  }),
);

it.effect("stays interrupted when a store is, without the names of its spans", () =>
  Effect.gen(function* () {
    const bucket = AssetBucket.make(Public, {
      put: () => Effect.never,
      create: () => Effect.never,
      get: () => Effect.never,
      head: () => Effect.withSpan(Effect.interrupt, "avatar/ada"),
      delete: () => Effect.never,
    });

    const cause = yield* Effect.flip(Effect.sandbox(bucket.head("avatar/ada")));

    expect(Cause.hasInterruptsOnly(cause)).toBe(true);
    expect(inspect(Cause.annotations(cause).mapUnsafe, { depth: null })).not.toContain("ada");
  }),
);

it.effect("runs a body with the loggers and tracing of its caller, defaults included", () =>
  Effect.gen(function* () {
    const settings = Effect.all([References.CurrentLoggers, References.TracerEnabled]);
    const seen: Array<unknown> = [];

    const body = Stream.fromEffectDrain(
      Effect.map(settings, (inside) => {
        seen.push(inside);
      }),
    );

    // Without services of the test's own, such as its loggers.
    yield* Effect.gen(function* () {
      seen.push(yield* settings);

      const bucket = yield* Public;

      yield* bucket.put({ key: "a", contentType: "a/b", body });
    }).pipe(
      Effect.provide(Memory.layer(Public)),
      Effect.updateContext<never, never>(() => Context.empty()),
    );

    expect(seen).toHaveLength(2);
    expect(seen[1]).toEqual(seen[0]);
  }),
);

it.effect("fails with the body's error, also where a store stored what came before it", () =>
  Effect.gen(function* () {
    const bucket = AssetBucket.make(Public, {
      put: ({ body, contentType }) =>
        body.pipe(
          Stream.runCount,
          Effect.orElseSucceed(() => 0),
          Effect.as({ size: ByteSize.zero, contentType }),
        ),
      create: () => Effect.succeedNone,
      get: () => Effect.succeedNone,
      head: () => Effect.succeedNone,
      delete: () => Effect.void,
    });

    const body = Stream.fail("body failed");

    expect(yield* Effect.flip(bucket.put({ key: "a", contentType: "a/b", body }))).toBe(
      "body failed",
    );
  }),
);

test("encodes store failures with the operation, bucket and reason", () => {
  const codec = Schema.toCodecJson(AssetBucket.AssetBucketError);

  const failure = (operation: AssetBucket.AssetBucketError["operation"]) =>
    new AssetBucket.AssetBucketError({
      operation,
      bucket: "public",
      reason: "AccessDenied",
      status: 403,
    });

  const encoded = Schema.encodeSync(codec)(failure("head"));

  expect(encoded).toHaveProperty("_tag", "AssetBucketError");
  expect(encoded).toMatchObject({
    operation: "head",
    bucket: "public",
    reason: "AccessDenied",
    status: 403,
  });
  expect(failure("head").message).toBe("head failed in bucket public: AccessDenied (403)");

  for (const operation of ["put", "create", "get", "head", "delete", "sign"] as const)
    expect(Schema.decodeSync(codec)(Schema.encodeSync(codec)(failure(operation)))).toHaveProperty(
      "operation",
      operation,
    );

  expect(() =>
    Schema.decodeSync(codec)(Object.assign({}, encoded, { operation: "list" })),
  ).toThrow();
});
