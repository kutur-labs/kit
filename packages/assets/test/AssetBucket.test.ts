import { inspect } from "node:util";

import { it } from "@effect/vitest";
import {
  ByteSize,
  Cause,
  Context,
  Data,
  Effect,
  ErrorReporter,
  Option,
  References,
  Schema,
  Stream,
} from "effect";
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

/** Has the tag of this package's error, and names of its own. */
class ForeignError extends Data.TaggedError("AssetBucketError")<{
  readonly names: ReadonlyArray<string>;
}> {}

/** What an operation of a bucket fails with when its store fails with the cause. */
const failedWith = (cause: NonNullable<unknown>) => {
  const failure = Effect.fail(cause);

  const bucket = AssetBucket.make(Public, {
    put: () => failure,
    create: () => failure,
    get: () => failure,
    head: () => failure,
    delete: () => failure,
    list: () => failure,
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
      [wrapped, { reason: "10001", names: ["PlatformError", "RangeError", "10001"] }],
      // That code threw says less than what it did.
      [
        new StoreError({ cause: new RangeError("avatar/ada") }),
        { reason: "PlatformError", names: ["PlatformError", "RangeError"] },
      ],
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
      ["avatar/ada", { reason: "Unknown", names: [] }],
      // One that was told already has the names of what failed.
      [
        new StoreError({
          cause: new AssetBucket.AssetBucketError({
            operation: "get",
            bucket: "other",
            reason: "ECONNRESET",
            names: ["TransportError", "ECONNRESET"],
            status: 502,
          }),
        }),
        { reason: "ECONNRESET", names: ["TransportError", "ECONNRESET"], status: 502 },
      ],
      [
        new StoreError({ cause: new ForeignError({ names: ["avatar/ada"] }) }),
        { reason: "AssetBucketError", names: ["PlatformError", "AssetBucketError"] },
      ],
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
      list: () => Effect.never,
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
      list: () => Effect.succeed({ keys: [], goesOn: false }),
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
      names: ["AccessDenied"],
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

  for (const operation of AssetBucket.AssetBucketError.fields.operation.literals)
    expect(Schema.decodeSync(codec)(Schema.encodeSync(codec)(failure(operation)))).toHaveProperty(
      "operation",
      operation,
    );

  expect(() =>
    Schema.decodeSync(codec)(Object.assign({}, encoded, { operation: "copy" })),
  ).toThrow();
});

const listing = (listed: AssetBucket.ListedKeys) => {
  const asked: Array<AssetBucket.ListRequest> = [];

  const bucket = AssetBucket.make(Public, {
    put: () => Effect.die("unused"),
    create: () => Effect.die("unused"),
    get: () => Effect.die("unused"),
    head: () => Effect.die("unused"),
    delete: () => Effect.die("unused"),
    list: (request) =>
      Effect.sync(() => {
        asked.push(request);

        return listed;
      }),
  });

  return { asked, bucket };
};

it.effect.each([
  { answer: "keys in no order", keys: ["a/c", "a/b"], reason: "UnorderedListing" },
  { answer: "a key twice", keys: ["a/b", "a/b"], reason: "UnorderedListing" },
  { answer: "a key under another prefix", keys: ["a/b", "b"], reason: "UnexpectedListing" },
  { answer: "the key it was to begin after", keys: ["a/a", "a/b"], reason: "UnexpectedListing" },
  { answer: "more keys than asked for", keys: ["a/b", "a/c", "a/d"], reason: "UnexpectedListing" },
  { answer: "no key and that more follow", keys: [], reason: "IncompleteListing" },
  { answer: "an empty key", keys: ["", "a/b"], reason: "IncompleteListing" },
  // The other way around in the units of UTF-16.
  {
    answer: "a character past the others first",
    keys: ["a/\u{10000}", "a/\ue000"],
    reason: "UnorderedListing",
  },
])("takes no page from a store that answers with $answer", ({ keys, reason }) =>
  Effect.gen(function* () {
    const { bucket } = listing({ keys, goesOn: true });
    const error = yield* Effect.flip(bucket.list({ prefix: "a/", after: "a/a", limit: 2 }));

    expect(error).toMatchObject({ operation: "list", bucket: "public", reason });
  }),
);

it.effect("takes no empty key from a store, which would list from the start again", () =>
  Effect.gen(function* () {
    const { asked, bucket } = listing({ keys: [""], goesOn: true });

    const error = yield* Stream.runDrain(Stream.take(AssetBucket.keys(Public), 3)).pipe(
      Effect.flip,
      Effect.provideService(Public, bucket),
    );

    expect(error).toMatchObject({ operation: "list", reason: "IncompleteListing" });
    expect(asked).toHaveLength(1);
  }),
);

it.effect("asks a store for 1000 keys unless told otherwise, and says where the next are", () =>
  Effect.gen(function* () {
    const { asked, bucket } = listing({ keys: ["a", "b"], goesOn: true });

    expect(yield* bucket.list()).toEqual({ keys: ["a", "b"], next: Option.some("b") });
    yield* bucket.list({ after: "", limit: 2 });

    expect(asked).toEqual([
      { prefix: "", after: undefined, limit: 1000 },
      { prefix: "", after: undefined, limit: 2 },
    ]);

    for (const limit of [0, 1.5, 1001, Number.NaN]) {
      const cause = yield* Effect.flip(Effect.sandbox(bucket.list({ limit })));

      expect(Cause.pretty(cause)).toContain("limit must be an integer from 1 to 1000");
    }

    expect(asked).toHaveLength(2);
  }),
);

test("orders keys as their bytes are, and not as JavaScript does", () => {
  const keys = [
    "a",
    "a/",
    "a/b",
    "ab",
    "\u00fc",
    "\ud7ff",
    "\ue000",
    "\uffff",
    "\u{10000}",
    "\u{1f600}",
  ];

  const bytes = (key: string) => Buffer.from(key).toString("hex");

  expect([...keys].reverse().sort(AssetBucket.keyOrder)).toEqual(keys);
  expect(keys.map(bytes).sort()).toEqual(keys.map(bytes));
  expect([...keys].sort()).not.toEqual(keys);
});

it.effect("tells a reporter what failed, where and why", () =>
  Effect.gen(function* () {
    const told: Array<unknown> = [];

    const reporter = ErrorReporter.make(({ attributes }) => {
      told.push(attributes);
    });

    const failures = [
      failedWith(new StoreError({ cause: { code: "ECONNREFUSED" } })),
      failedWith(new StoreError({ status: 503 })),
    ];

    for (const failure of failures)
      yield* Effect.flatMap(failure, (error) => Effect.fail(error)).pipe(
        Effect.withErrorReporting,
        Effect.ignore,
        Effect.provide(ErrorReporter.layer([reporter])),
      );

    expect(told).toEqual([
      { operation: "delete", bucket: "public", reason: "ECONNREFUSED" },
      { operation: "delete", bucket: "public", reason: "PlatformError", status: 503 },
    ]);
  }),
);
