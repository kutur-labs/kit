import type { ServerResponse } from "node:http";

import * as Credentials from "@distilled.cloud/aws/Credentials";
import * as Endpoint from "@distilled.cloud/aws/Endpoint";
import * as S3 from "@distilled.cloud/aws/s3";
import * as NodeHttpClient from "@effect/platform-node/NodeHttpClient";
import { it } from "@effect/vitest";
import * as RustfsContainer from "@kutur-kit/testcontainers/RustfsContainer";
import { rustfs } from "@kutur-kit/testcontainers/vitest";
import {
  ByteSize,
  Cause,
  Deferred,
  Duration,
  Effect,
  ErrorReporter,
  Exit,
  Fiber,
  Layer,
  Option,
  Predicate,
  Queue,
  Redacted,
  Schema,
  Stream,
} from "effect";
import { FetchHttpClient, HttpClient, HttpClientResponse } from "effect/http";
import { TestClock } from "effect/testing";
import { expect, it as test, vi } from "vitest";

import * as AssetBucket from "../src/AssetBucket.ts";
import * as S3Assets from "../src/s3.ts";
import { key, leak, leaked, show } from "./hostile.ts";
import { serve } from "./serve.ts";

class Private extends AssetBucket.Service<Private>()("private") {}

const credentials = Credentials.fromCredentials(
  { accessKeyId: Redacted.make("key id"), secretAccessKey: Redacted.make("secret") },
  "eu-central-1",
);

const mebibyte = 1024 * 1024;

const chunks = (count: number, value = 1) =>
  Stream.fromIterable(Array.from({ length: count }, () => new Uint8Array(mebibyte).fill(value)));

const inputOf = <E>(body: Stream.Stream<Uint8Array, E>, mebibytes: number) => ({
  key,
  contentType: "video/mp4",
  cacheControl: "private, no-store",
  body,
  contentLength: ByteSize.mebibytes(mebibytes),
});

/** The end of a body that fails once `sent` is done, such as when a part arrived. */
const failingAfter = <E>(sent: Deferred.Deferred<void>, failure: Effect.Effect<never, E>) =>
  Stream.fromEffect(Effect.andThen(Deferred.await(sent), failure));

interface Asked {
  readonly name: string;
  readonly size: number;
}

/**
 * An S3 storage that answers `answer`, or as one that stores an upload in
 * parts. A request is named by its method and what it asks for.
 */
const storage = (answer: (asked: Asked) => Effect.Effect<Response | undefined>) => {
  const asked: Array<Asked> = [];

  const client = HttpClient.make((request, { searchParams }) =>
    Effect.gen(function* () {
      const [query] = ["uploads", "partNumber", "uploadId"].filter((name) =>
        searchParams.has(name),
      );

      const received = {
        name: [request.method, query, searchParams.get("partNumber")].filter(Boolean).join(" "),
        size: Predicate.isTagged(request.body, "Uint8Array") ? request.body.body.length : 0,
      };

      asked.push(received);

      const usual =
        query === "uploads"
          ? "<InitiateMultipartUploadResult><UploadId>upload</UploadId></InitiateMultipartUploadResult>"
          : request.method === "POST"
            ? "<CompleteMultipartUploadResult><ETag>etag</ETag></CompleteMultipartUploadResult>"
            : "";

      const response =
        (yield* answer(received)) ?? new Response(usual, { headers: { etag: '"etag"' } });

      return HttpClientResponse.fromWeb(request, response);
    }),
  );

  const layer = S3Assets.layer(Private, { bucket: "films", addressing: "path" }).pipe(
    Layer.provide([
      Layer.succeed(HttpClient.HttpClient, client),
      Endpoint.of("https://storage.test"),
      credentials,
    ]),
  );

  return { asked, bucket: Effect.provide(Private.use(Effect.succeed), layer) };
};

const usually = () => Effect.undefined;

/** Answers as usual, and says that the first part arrived. */
const saying = (arrived: Deferred.Deferred<void>) => (asked: Asked) =>
  asked.name === "PUT partNumber 1"
    ? Effect.as(Deferred.succeed(arrived, undefined), undefined)
    : Effect.undefined;

for (const operation of ["put", "create"] as const) {
  it.effect(`sends a body of ${operation} before it has all of it`, () =>
    Effect.gen(function* () {
      const arrived = yield* Deferred.make<void>();

      const { asked, bucket } = storage(saying(arrived));

      // The rest of the body waits for the storage to have its start.
      const body = chunks(8).pipe(
        Stream.concat(Stream.fromEffectDrain(Deferred.await(arrived))),
        Stream.concat(chunks(4)),
      );

      const info = yield* (yield* bucket)[operation](inputOf(body, 12));

      expect(info).toEqual({
        size: ByteSize.mebibytes(12),
        contentType: "video/mp4",
        cacheControl: "private, no-store",
      });
      expect(asked).toMatchObject([
        { name: "POST uploads" },
        { name: "PUT partNumber 1", size: 5 * mebibyte },
        { name: "PUT partNumber 2", size: 5 * mebibyte },
        { name: "PUT partNumber 3", size: 2 * mebibyte },
        { name: "POST uploadId" },
      ]);
    }),
  );

  it.live(`sends a part of ${operation} again that the storage had no room for`, () =>
    Effect.gen(function* () {
      let refusals = 1;

      const { asked, bucket } = storage(({ name }) =>
        Effect.sync(() =>
          name === "PUT partNumber 2" && refusals-- > 0
            ? new Response("<Error><Code>SlowDown</Code></Error>", { status: 503 })
            : undefined,
        ),
      );

      yield* (yield* bucket)[operation](inputOf(chunks(6), 6));

      expect(asked.map(({ name }) => name)).toEqual([
        "POST uploads",
        "PUT partNumber 1",
        "PUT partNumber 2",
        "PUT partNumber 2",
        "POST uploadId",
      ]);
    }),
  );

  it.effect(`passes on what a large body of ${operation} fails with, and drops its parts`, () =>
    Effect.gen(function* () {
      const arrived = yield* Deferred.make<void>();
      const { asked, bucket } = storage(saying(arrived));
      const store = yield* bucket;

      const run = store[operation](
        inputOf(
          Stream.concat(chunks(6), failingAfter(arrived, leak(key, "failure", leaked(key)))),
          12,
        ),
      );

      expect(yield* Effect.flip(run)).toEqual(leaked(key));
      // The start of the next part, which was read before the failure, is not sent.
      expect(asked).toEqual([
        { name: "POST uploads", size: 0 },
        { name: "PUT partNumber 1", size: 5 * mebibyte },
        { name: "DELETE uploadId", size: 0 },
      ]);

      const { spans, logs } = yield* show(run);

      expect(spans.map(({ name }) => name)).toEqual([
        "caller",
        `AssetBucket.${operation}`,
        `request ${key}`,
      ]);
      expect(logs.join()).toContain(key);
      expect(spans[1]?.text).toContain(`${operation} failed in bucket private: BodyFailed\n`);
      expect(spans[1]?.text).not.toContain("Confidential");
    }),
  );

  it.effect(`stores no large body of ${operation} that has another length than declared`, () =>
    Effect.gen(function* () {
      const arrived = yield* Queue.unbounded<string>();

      // Refuses what is no whole part, whose error must not replace the body's.
      const { asked, bucket } = storage(({ name, size }) =>
        name.startsWith("PUT")
          ? Effect.as(
              Queue.offer(arrived, name),
              size < 5 * mebibyte
                ? new Response("<Error><Code>AccessDenied</Code></Error>", { status: 403 })
                : undefined,
            )
          : Effect.undefined,
      );

      const store = yield* bucket;

      for (const { start, end, parts } of [
        { start: 0, end: 0, parts: [] },
        { start: 6, end: 0, parts: ["PUT partNumber 1"] },
        { start: 11, end: 0, parts: ["PUT partNumber 1", "PUT partNumber 2"] },
        { start: 11, end: 2, parts: ["PUT partNumber 1", "PUT partNumber 2"] },
      ]) {
        const body = chunks(start).pipe(
          Stream.concat(Stream.fromEffectDrain(Queue.takeN(arrived, parts.length))),
          Stream.concat(chunks(end)),
        );

        const error = yield* Effect.flip(store[operation](inputOf(body, 12)));

        expect(error).toMatchObject({ operation, reason: "UnexpectedBodySize" });
        expect(asked.splice(0).map(({ name }) => name)).toEqual([
          "POST uploads",
          ...parts,
          "DELETE uploadId",
        ]);
      }
    }),
  );

  it.effect(`names what a storage refuses a part of ${operation} with, without the key`, () =>
    Effect.gen(function* () {
      const { asked, bucket } = storage(({ name }) =>
        Effect.succeed(
          name === "PUT partNumber 2"
            ? new Response(`<Error><Code>AccessDenied</Code><Message>${key}</Message></Error>`, {
                status: 403,
              })
            : undefined,
        ),
      );

      const shown = yield* show((yield* bucket)[operation](inputOf(chunks(6), 6)));

      expect(shown.text).toContain(
        `${operation} failed in bucket private: AccessDeniedException\n`,
      );
      expect(JSON.stringify(shown)).not.toMatch(/Confidential|storage\.test/u);
      expect(asked.at(-1)?.name).toBe("DELETE uploadId");
    }),
  );

  it.effect(`ends a ${operation} whose part is refused before its body ends`, () =>
    Effect.gen(function* () {
      const { asked, bucket } = storage(({ name }) =>
        Effect.succeed(
          name === "PUT partNumber 1"
            ? new Response("<Error><Code>AccessDenied</Code></Error>", { status: 403 })
            : undefined,
        ),
      );

      const body = Stream.concat(chunks(6), Stream.never);
      const error = yield* Effect.flip((yield* bucket)[operation](inputOf(body, 12)));

      expect(error).toMatchObject({ operation, reason: "AccessDeniedException" });
      expect(asked.at(-1)?.name).toBe("DELETE uploadId");
    }),
  );

  it.effect(`waits 10 seconds at most to drop the parts of a ${operation} whose body fails`, () =>
    Effect.gen(function* () {
      const sent = yield* Deferred.make<void>();
      const dropped = yield* Deferred.make<void>();

      const { asked, bucket } = storage(({ name }) =>
        name.startsWith("POST")
          ? Effect.undefined
          : Effect.andThen(
              Deferred.succeed(name === "DELETE uploadId" ? dropped : sent, undefined),
              Effect.never,
            ),
      );

      const body = Stream.concat(chunks(6), failingAfter(sent, Effect.fail("body failed")));

      const fiber = yield* Effect.forkChild(
        Effect.flip((yield* bucket)[operation](inputOf(body, 12))),
      );

      yield* Deferred.await(dropped);
      yield* TestClock.adjust(Duration.seconds(10));

      expect(yield* Fiber.join(fiber)).toBe("body failed");
      expect(asked.map(({ name }) => name)).toEqual([
        "POST uploads",
        "PUT partNumber 1",
        "DELETE uploadId",
      ]);
    }),
  );

  it.effect(`ends an interrupted ${operation} soon where the storage no longer answers`, () =>
    Effect.gen(function* () {
      const stuck = yield* Deferred.make<void>();

      const { asked, bucket } = storage(({ name }) =>
        name.startsWith("POST")
          ? Effect.undefined
          : Effect.andThen(Deferred.succeed(stuck, undefined), Effect.never),
      );

      const fiber = yield* Effect.forkChild((yield* bucket)[operation](inputOf(chunks(6), 6)));

      yield* Deferred.await(stuck);

      const interrupting = yield* Effect.forkChild(Fiber.interrupt(fiber));

      yield* TestClock.adjust(Duration.seconds(10));
      yield* Fiber.join(interrupting);

      const exit = yield* Fiber.await(fiber);

      expect(Exit.isFailure(exit) && Cause.hasInterruptsOnly(exit.cause)).toBe(true);
      expect(asked.at(-1)?.name).toBe("DELETE uploadId");
    }),
  );
}

const clients = {
  fetch: FetchHttpClient.layer,
  undici: NodeHttpClient.layerUndici,
  "node:http": NodeHttpClient.layerNodeHttp,
};

/**
 * A storage that answers the parts of an upload as `answer` does, the methods
 * it was asked with, and a body that goes on with `rest` once a part arrived.
 */
const receiving = (answer: (response: ServerResponse) => Effect.Effect<void>) =>
  Effect.gen(function* () {
    const asked: Array<string> = [];
    const arrived = yield* Deferred.make<void>();
    const closed = yield* Deferred.make<void>();
    const parts = yield* Queue.unbounded<ServerResponse>();

    yield* Effect.forkScoped(Effect.forever(Effect.flatMap(Queue.take(parts), answer)));

    const origin = yield* serve((request, response) => {
      const { searchParams } = new URL(request.url ?? "", "http://storage.test");
      const part = searchParams.get("partNumber");

      asked.push(`${request.method}`);
      request.resume();
      request.on("end", () => {
        if (part === null)
          response.end(
            "<InitiateMultipartUploadResult><UploadId>upload</UploadId></InitiateMultipartUploadResult>",
          );
        else {
          Queue.offerUnsafe(parts, response);
          Deferred.doneUnsafe(arrived, Effect.void);
        }
      });
      response.on("close", () => {
        if (part !== null && !response.writableEnded) Deferred.doneUnsafe(closed, Effect.void);
      });
    });

    const store = Effect.provide(
      Private.use(Effect.succeed),
      S3Assets.layer(Private, { bucket: "films", addressing: "path" }).pipe(
        Layer.provide([credentials, Endpoint.of(origin)]),
      ),
    );

    const bodyOf = <E>(rest: Stream.Stream<Uint8Array, E>) =>
      chunks(6).pipe(
        Stream.concat(Stream.fromEffectDrain(Deferred.await(arrived))),
        Stream.concat(rest),
      );

    return { asked, closed: Deferred.await(closed), store, bodyOf };
  });

const ofAnotherLength = new AssetBucket.AssetBucketError({
  operation: "put",
  bucket: "private",
  reason: "UnexpectedBodySize",
  names: ["UnexpectedBodySize"],
});

for (const [name, client] of Object.entries(clients))
  for (const [state, answer] of Object.entries({
    "the storage does not answer a part": () => Effect.void,
    "the storage is about to refuse a part": (response: ServerResponse) =>
      Effect.delay(
        Effect.sync(() => {
          response.writeHead(403).end("<Error><Code>AccessDenied</Code></Error>");
        }),
        Duration.millis(300),
      ),
  }))
    for (const { ending, rest, error } of [
      { ending: "ends too early", rest: Stream.empty, error: ofAnotherLength },
      { ending: "goes on for too long", rest: chunks(7), error: ofAnotherLength },
      { ending: "fails", rest: Stream.fail("body failed"), error: "body failed" },
    ])
      it.live(`ends an upload whose body ${ending} while ${state}, with ${name}`, () =>
        Effect.gen(function* () {
          const { asked, closed, store, bodyOf } = yield* receiving(answer);

          expect(yield* Effect.flip((yield* store).put(inputOf(bodyOf(rest), 12)))).toEqual(error);
          // Nothing asks the storage to join the parts.
          expect(asked.filter((method) => method !== "PUT")).toEqual(["POST", "DELETE"]);

          // The request of the part ended without its answer.
          yield* closed;
        }).pipe(Effect.scoped, Effect.provide(client)),
      );

const xml = (body: string) => new Response(body, { headers: { etag: '"etag"' } });

for (const [answer, { to, response, reason, after }] of Object.entries({
  "an empty upload id": {
    to: "POST uploads",
    response: () =>
      xml("<InitiateMultipartUploadResult><UploadId/></InitiateMultipartUploadResult>"),
    reason: "UploadNotStarted",
    // There is no upload to end.
    after: [],
  },
  "no upload id": {
    to: "POST uploads",
    response: () => xml(""),
    reason: "UploadNotStarted",
    after: [],
  },
  "a part without an ETag": {
    to: "PUT partNumber 1",
    response: () => new Response(""),
    reason: "PartNotConfirmed",
    after: ["DELETE uploadId"],
  },
  "a part with an empty ETag": {
    to: "PUT partNumber 1",
    response: () => new Response("", { headers: { etag: '""' } }),
    reason: "PartNotConfirmed",
    after: ["DELETE uploadId"],
  },
  "nothing to the last request": {
    to: "POST uploadId",
    response: () => new Response(""),
    reason: "CompletionNotConfirmed",
    after: ["DELETE uploadId"],
  },
  "a result without an ETag to the last request": {
    to: "POST uploadId",
    response: () => xml("<CompleteMultipartUploadResult><ETag/></CompleteMultipartUploadResult>"),
    reason: "CompletionNotConfirmed",
    after: ["DELETE uploadId"],
  },
} as const))
  it.effect(`does not take a large body as stored after ${answer}`, () =>
    Effect.gen(function* () {
      const { asked, bucket } = storage(({ name }) =>
        Effect.sync(() => (name === to ? response() : undefined)),
      );

      const error = yield* Effect.flip((yield* bucket).put(inputOf(chunks(6), 6)));

      expect(error).toEqual(
        new AssetBucket.AssetBucketError({
          operation: "put",
          bucket: "private",
          reason,
          names: [reason],
        }),
      );

      const names = asked.map(({ name }) => name);

      expect(
        names.slice(names.lastIndexOf(to) + 1).filter((name) => !name.startsWith("PUT")),
      ).toEqual(after);
    }),
  );

const largest = ByteSize.tebibytes(5);

it.effect("makes the parts of a very large body so large that there are 10,000 at most", () =>
  Effect.gen(function* () {
    for (const { contentLength, part } of [
      { contentLength: ByteSize.bytes(5n * BigInt(mebibyte) * 10_000n), part: 5 * mebibyte },
      {
        contentLength: ByteSize.bytes(5n * BigInt(mebibyte) * 10_000n + 1n),
        part: 5 * mebibyte + 1,
      },
    ]) {
      const arrived = yield* Deferred.make<void>();
      const { asked, bucket } = storage(saying(arrived));
      const body = Stream.concat(chunks(6), failingAfter(arrived, Effect.fail("body failed")));

      yield* Effect.flip((yield* bucket).put({ ...inputOf(body, 6), contentLength }));

      expect(asked).toEqual([
        { name: "POST uploads", size: 0 },
        { name: "PUT partNumber 1", size: part },
        { name: "DELETE uploadId", size: 0 },
      ]);
    }
  }),
);

it.effect("refuses a body over 5 TiB before it reads it or asks the storage", () =>
  Effect.gen(function* () {
    const { asked, bucket } = storage(usually);
    const store = yield* bucket;
    const unread = Stream.fromEffect(Effect.die("read"));

    for (const operation of ["put", "create"] as const)
      for (const contentLength of [ByteSize.bytes(largest + 1n), ByteSize.bytes(10n ** 400n)])
        expect(
          yield* Effect.flip(store[operation]({ ...inputOf(unread, 6), contentLength })),
        ).toEqual(
          new AssetBucket.AssetBucketError({
            operation,
            bucket: "private",
            reason: "UnsupportedBodySize",
            names: ["UnsupportedBodySize"],
          }),
        );

    expect(asked).toEqual([]);
  }),
);

/**
 * The sizes of the arrays made with `new Uint8Array(size)` while the scope is
 * open. Fails for those that `refused` accepts, as V8 does where a process has
 * no room left for the buffer.
 */
const allocations = (refused: (sizes: ReadonlyArray<number>) => boolean = () => false) =>
  Effect.gen(function* () {
    const sizes: Array<number> = [];

    vi.stubGlobal(
      "Uint8Array",
      new Proxy(Uint8Array, {
        construct: (target, args: [size: number]) => {
          sizes.push(args[0]);

          if (refused(sizes)) throw new RangeError("Array buffer allocation failed");

          return new target(...args);
        },
      }),
    );
    yield* Effect.addFinalizer(() => Effect.sync(() => vi.unstubAllGlobals()));

    return sizes;
  });

it.effect("refuses a body whose parts the runtime has no memory for, before it asks", () =>
  Effect.gen(function* () {
    const { asked, bucket } = storage(usually);
    const store = yield* bucket;

    yield* allocations((sizes) => Number(sizes.at(-1)) > 500 * mebibyte);

    const error = yield* Effect.flip(
      store.put({ ...inputOf(chunks(6), 6), contentLength: largest }),
    );

    expect(error).toMatchObject({ operation: "put", reason: "UnsupportedBodySize" });
    expect(asked).toEqual([]);
  }).pipe(Effect.scoped),
);

it.effect("ends an upload that the runtime has no memory for the next part of", () =>
  Effect.gen(function* () {
    const arrived = yield* Deferred.make<void>();
    const { asked, bucket } = storage(saying(arrived));
    const store = yield* bucket;

    // The first part has room, so the storage has it before the second has none.
    yield* allocations((sizes) => sizes.filter((size) => size === 5 * mebibyte).length > 1);

    const body = chunks(5).pipe(
      Stream.concat(Stream.fromEffectDrain(Deferred.await(arrived))),
      Stream.concat(chunks(1)),
    );

    expect(yield* Effect.flip(store.put(inputOf(body, 6)))).toEqual(
      new AssetBucket.AssetBucketError({
        operation: "put",
        bucket: "private",
        reason: "UnsupportedBodySize",
        names: ["UnsupportedBodySize"],
      }),
    );
    expect(asked.map(({ name }) => name)).toEqual([
      "POST uploads",
      "PUT partNumber 1",
      "DELETE uploadId",
    ]);
  }).pipe(Effect.scoped),
);

it.effect("makes room for a part only once there are bytes for it", () =>
  Effect.gen(function* () {
    const store = yield* storage(usually).bucket;
    const sizes = yield* allocations();

    for (const [mebibytes, parts] of [
      [10, 2],
      [11, 3],
      [15, 3],
    ] as const) {
      sizes.length = 0;

      yield* store.put(inputOf(chunks(mebibytes), mebibytes));

      expect(sizes.filter((size) => size === 5 * mebibyte)).toHaveLength(parts);
    }
  }).pipe(Effect.scoped),
);

it.effect("sends a body that fits in one part as one request", () =>
  Effect.gen(function* () {
    const { asked, bucket } = storage(usually);

    yield* (yield* bucket).put(inputOf(chunks(5), 5));

    expect(asked).toEqual([{ name: "PUT", size: 5 * mebibyte }]);
  }),
);

it.effect("collects a body of unknown length, so one that fails sends nothing", () =>
  Effect.gen(function* () {
    const { asked, bucket } = storage(usually);
    const store = yield* bucket;
    const { contentLength: _, ...input } = inputOf(chunks(6), 6);

    yield* store.put(input);
    yield* Effect.flip(
      store.put({ ...input, body: Stream.concat(chunks(6), Stream.fail("body failed")) }),
    );

    expect(asked).toEqual([{ name: "PUT", size: 6 * mebibyte }]);
  }),
);

const refusal = (status: number, code?: string) => () =>
  new Response(code === undefined ? "" : `<Error><Code>${code}</Code></Error>`, { status });

const exists = new AssetBucket.ObjectExists({ bucket: "private" });

// The key may hold no object: S3 answers so where a deletion came in between.
const conflict = new AssetBucket.WriteConflict({ bucket: "private" });

for (const { answer, response, sent, error } of [
  { answer: "412", response: refusal(412, "PreconditionFailed"), sent: 1, error: exists },
  {
    answer: "409",
    response: refusal(409, "ConditionalRequestConflict"),
    // The S3 client sends a body again that it has.
    sent: 3,
    error: conflict,
  },
  { answer: "409 without a code", response: refusal(409), sent: 1, error: conflict },
  {
    answer: "409 for a request in progress",
    response: refusal(409, "OperationAborted"),
    sent: 1,
    error: conflict,
  },
])
  it.live(`says whether to create again after ${answer}, for bodies of any size`, () =>
    Effect.gen(function* () {
      const { asked, bucket } = storage(({ name }) =>
        Effect.sync(() => (name === "PUT" || name === "POST uploadId" ? response() : undefined)),
      );

      const store = yield* bucket;

      expect(yield* Effect.flip(store.create(inputOf(chunks(1), 1)))).toEqual(error);
      expect(asked.splice(0).map(({ name }) => name)).toEqual(Array(sent).fill("PUT"));

      expect(yield* Effect.flip(store.create(inputOf(chunks(6), 6)))).toEqual(error);
      expect(asked.map(({ name }) => name)).toEqual([
        "POST uploads",
        "PUT partNumber 1",
        "PUT partNumber 2",
        "POST uploadId",
        "DELETE uploadId",
      ]);
    }),
  );

test("answers a conflict of writes with 409, and does not report it", () => {
  const encoded = Schema.encodeSync(Schema.toCodecJson(AssetBucket.WriteConflict))(conflict);

  expect(encoded).toHaveProperty("_tag", "AssetWriteConflict");
  expect(encoded).toMatchObject({ bucket: "private" });
  expect(Schema.resolveAnnotations(AssetBucket.WriteConflict)?.["httpApiStatus"]).toBe(409);
  expect(conflict[ErrorReporter.ignore]).toBe(true);
});

const server = Layer.provideMerge(RustfsContainer.aws, rustfs);

it.live("creates a large object only where there is none, and leaves no parts behind", () =>
  Effect.gen(function* () {
    const Bucket = yield* RustfsContainer.bucket;

    const store = yield* Effect.provide(
      Private.use(Effect.succeed),
      S3Assets.layer(Private, { bucket: Bucket, addressing: "path" }),
    );

    const writers = [1, 2, 3];

    const outcomes = yield* Effect.forEach(
      writers,
      (value) => Effect.exit(store.create(inputOf(chunks(6, value), 6))),
      { concurrency: "unbounded" },
    );

    expect(outcomes.filter(Exit.isSuccess)).toHaveLength(1);
    // Every other writer is told why, and one that comes later is told the same.
    expect(outcomes.filter(Exit.isFailure)).toEqual([Exit.fail(exists), Exit.fail(exists)]);
    expect(yield* Effect.flip(store.create(inputOf(chunks(6, 9), 6)))).toEqual(exists);

    yield* Effect.flip(
      store.put(inputOf(Stream.concat(chunks(6, 9), Stream.fail("body failed")), 7)),
    );

    const { info, body } = Option.getOrThrow(yield* store.get(key));

    expect(info).toEqual({
      size: ByteSize.mebibytes(6),
      contentType: "video/mp4",
      cacheControl: "private, no-store",
    });

    const values = yield* Stream.runFold(
      body,
      () => new Set<number>(),
      (seen, chunk) => {
        for (const value of chunk) seen.add(value);

        return seen;
      },
    );

    expect([...values]).toEqual(writers.filter((_, index) => outcomes.map(Exit.isSuccess)[index]));
    expect((yield* S3.listMultipartUploads({ Bucket })).Uploads ?? []).toEqual([]);
  }).pipe(Effect.scoped, Effect.provide(server)),
);
