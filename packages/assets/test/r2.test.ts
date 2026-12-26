import * as R2 from "@alchemy.run/cloudflare/R2";
import { it } from "@effect/vitest";
import { ByteSize, DateTime, Effect, Layer, Option, Result, Stream } from "effect";
import { expect } from "vitest";

import * as AssetsR2 from "../src/alchemy/r2.ts";
import * as AssetBucket from "../src/AssetBucket.ts";

// What a Worker's binding is asked, and answers that R2 rarely gives. The
// contract runs over the binding itself, in `alchemy-r2.test.ts`.

class Private extends AssetBucket.Service<Private>()("private") {}

const unused = () => Effect.die("unused");

const encode = (text: string) => new TextEncoder().encode(text);

const objectOf = (body: string, size: number, range?: R2.R2Object["range"]): R2.ObjectBody => ({
  key: "a",
  version: "",
  size,
  etag: "",
  httpEtag: "",
  checksums: { toJSON: () => ({}) },
  uploaded: DateTime.toDateUtc(DateTime.makeUnsafe(0)),
  storageClass: "Standard",
  ...(range !== undefined && { range }),
  httpMetadata: { contentType: "video/mp4" },
  writeHttpMetadata: unused,
  body: Stream.make(encode(body)),
  bodyUsed: false,
  arrayBuffer: unused,
  bytes: unused,
  text: unused,
  json: unused,
  blob: unused,
});

/** The bucket over a binding with an object of this size, and the ranges it was asked for. */
const bucketOf = (
  size: number,
  get: (options: R2.GetOptions | undefined) => Effect.Effect<R2.ObjectBody, R2.R2Error>,
) => {
  const asked: Array<R2.GetOptions["range"]> = [];

  const client: R2.ReadWriteBucketClient = {
    raw: unused(),
    put: unused,
    delete: unused,
    list: unused,
    createMultipartUpload: unused,
    resumeMultipartUpload: unused,
    head: () => Effect.succeed(objectOf("", size)),
    get: (_: string, options?: R2.GetOptions) => {
      asked.push(options?.range);

      return get(options);
    },
  };

  // SAFETY: `ReadWriteBucket` is given its client, so nothing reads the resource.
  const layer = AssetsR2.layer(Private, {} as R2.Bucket).pipe(
    Layer.provide(Layer.succeed(R2.ReadWriteBucket, () => Effect.succeed(client))),
  );

  return { asked, bucket: Effect.provide(Private.use(Effect.succeed), layer) };
};

const invalidRange = Effect.fail(
  new R2.R2Error({
    message: "get: invalid range (10039)",
    cause: new Error("range"),
    code: 10_039,
  }),
);

const bytes = ByteSize.bytes;

it.effect("asks R2 for no number that JavaScript cannot hold", () =>
  Effect.gen(function* () {
    const { asked, bucket } = bucketOf(10, () =>
      Effect.succeed(objectOf("0123456789", 10, { offset: 0, length: 10 })),
    );

    const store = yield* bucket;
    const huge = bytes(10n ** 310n);
    const justOver = bytes(2n ** 53n + 1n);

    for (const large of [huge, justOver]) {
      yield* Effect.exit(store.get("a", { range: { offset: bytes(1), length: large } }));
      yield* Effect.exit(store.get("a", { range: { suffix: large } }));

      expect(yield* Effect.flip(store.get("a", { range: { offset: large } }))).toEqual(
        new AssetBucket.RangeNotSatisfiable({ bucket: "private", size: bytes(10) }),
      );
    }

    yield* store.get("a");

    const largest = Number.MAX_SAFE_INTEGER;

    // The offset is past every object, so R2 is asked for the size alone.
    expect(asked).toEqual([
      { offset: 1, length: largest - 1 },
      { suffix: largest },
      { offset: 1, length: largest - 1 },
      { suffix: largest },
      undefined,
    ]);
  }),
);

for (const { answer, held } of [
  { answer: "with a part past the end of the object", held: { offset: 20 } },
  { answer: "with no number", held: { offset: Number.NaN, length: 3 } },
  { answer: "with another part", held: { offset: 3, length: 3 } },
])
  it.effect(`refuses the part of an R2 bucket that answers ${answer}`, () =>
    Effect.gen(function* () {
      const { bucket } = bucketOf(10, () => Effect.succeed(objectOf("345", 10, held)));

      const range = { offset: bytes(2), length: bytes(3) };

      expect(yield* Effect.flip((yield* bucket).get("a", { range }))).toMatchObject({
        operation: "get",
        reason: "UnexpectedRange",
      });
    }),
  );

it.effect("fails where an object grew after R2 refused the range", () =>
  Effect.gen(function* () {
    const get = (size: number) =>
      Effect.flatMap(bucketOf(size, () => invalidRange).bucket, (store) =>
        store.get("a", { range: { offset: bytes(10) } }),
      );

    expect(yield* Effect.flip(get(10))).toEqual(
      new AssetBucket.RangeNotSatisfiable({ bucket: "private", size: bytes(10) }),
    );
    expect(yield* Effect.flip(get(20))).toMatchObject({
      operation: "get",
      reason: "UnexpectedRange",
    });
  }),
);

/** What reading the object gives, or fails with, and how often its body was closed. */
const readOf = (object: R2.ObjectBody, range?: AssetBucket.ByteRange) =>
  Effect.gen(function* () {
    let closed = 0;

    const body = Stream.ensuring(
      object.body,
      Effect.sync(() => {
        closed += 1;
      }),
    );

    const { bucket } = bucketOf(object.size, () => Effect.succeed({ ...object, body }));

    // The call alone, so a body that fails is not taken for a call that does.
    const found = yield* Effect.result((yield* bucket).get("a", { range }));

    if (Result.isFailure(found)) return { failed: found.failure, closed };

    const { body: read, range: part } = Option.getOrThrow(found.success);

    return { text: yield* Stream.mkString(Stream.decodeText(read)), part, closed };
  });

for (const { answer, object } of [
  { answer: "by its length", object: objectOf("0123456789", 10, { offset: 0, length: 10 }) },
  { answer: "from its start", object: objectOf("0123456789", 10, { offset: 0 }) },
  { answer: "by its last bytes", object: objectOf("0123456789", 10, { suffix: 10 }) },
  { answer: "that is empty", object: objectOf("", 0, { offset: 0, length: 0 }) },
])
  it.effect(`reads a whole R2 object that the binding names unasked ${answer}`, () =>
    Effect.gen(function* () {
      expect(yield* readOf(object)).toEqual({
        text: object.size === 0 ? "" : "0123456789",
        part: undefined,
        closed: 1,
      });
    }),
  );

for (const { answer, object } of [
  { answer: "a part of it", object: objectOf("34", 10, { offset: 3, length: 2 }) },
  { answer: "a part with the whole", object: objectOf("0123456789", 10, { offset: 3, length: 2 }) },
  { answer: "all but its start", object: objectOf("123456789", 10, { offset: 1 }) },
  { answer: "its last bytes", object: objectOf("89", 10, { suffix: 2 }) },
  { answer: "more than it has", object: objectOf("0123456789", 10, { offset: 0, length: 20 }) },
  { answer: "no number", object: objectOf("0123456789", 10, { offset: Number.NaN }) },
  { answer: "a part of an empty one", object: objectOf("", 0, { offset: 3 }) },
])
  it.effect(`refuses an R2 object of which the binding names ${answer}, unasked`, () =>
    Effect.gen(function* () {
      expect(yield* readOf(object)).toEqual({
        failed: new AssetBucket.AssetBucketError({
          operation: "get",
          bucket: "private",
          reason: "UnexpectedRange",
          names: ["UnexpectedRange"],
        }),
        closed: 1,
      });
    }),
  );

it.effect("says that an empty R2 object has no byte of a range the binding answers with", () =>
  Effect.gen(function* () {
    expect(
      yield* readOf(objectOf("", 0, { offset: 0, length: 0 }), { offset: ByteSize.zero }),
    ).toEqual({
      failed: new AssetBucket.RangeNotSatisfiable({ bucket: "private", size: ByteSize.zero }),
      closed: 1,
    });
  }),
);
