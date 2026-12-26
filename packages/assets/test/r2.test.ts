import * as R2 from "@alchemy.run/cloudflare/R2";
import { it } from "@effect/vitest";
import { ByteSize, DateTime, Effect, Layer, Option, Stream } from "effect";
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

    const largest = Number.MAX_SAFE_INTEGER;

    // The offset is past every object, so R2 is asked for the size alone.
    expect(asked).toEqual([
      { offset: 1, length: largest - 1 },
      { suffix: largest },
      { offset: 1, length: largest - 1 },
      { suffix: largest },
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

it.effect("reads the whole of an R2 object whose range the binding names unasked", () =>
  Effect.gen(function* () {
    const { asked, bucket } = bucketOf(10, () =>
      Effect.succeed(objectOf("0123456789", 10, { offset: 0, length: 10 })),
    );

    const { body, range } = Option.getOrThrow(yield* (yield* bucket).get("a"));

    expect(range).toBeUndefined();
    expect(yield* Stream.mkString(Stream.decodeText(body))).toBe("0123456789");
    expect(asked).toEqual([undefined]);
  }),
);
