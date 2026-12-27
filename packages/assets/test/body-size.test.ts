import type { OutgoingHttpHeaders, ServerResponse } from "node:http";

import { gzipSync } from "node:zlib";

import * as Credentials from "@distilled.cloud/aws/Credentials";
import * as Endpoint from "@distilled.cloud/aws/Endpoint";
import * as NodeFileSystem from "@effect/platform-node/NodeFileSystem";
import * as NodeHttpClient from "@effect/platform-node/NodeHttpClient";
import * as NodePath from "@effect/platform-node/NodePath";
import { it } from "@effect/vitest";
import {
  ByteSize,
  Cause,
  Deferred,
  Effect,
  Exit,
  Fiber,
  FileSystem,
  Layer,
  Option,
  Redacted,
  Stream,
} from "effect";
import { FetchHttpClient, HttpClient, HttpClientResponse } from "effect/http";
import { expect } from "vitest";

import * as Asset from "../src/Asset.ts";
import * as AssetBucket from "../src/AssetBucket.ts";
import * as Filesystem from "../src/filesystem.ts";
import * as Memory from "../src/memory.ts";
import * as S3Assets from "../src/s3.ts";
import { serve } from "./serve.ts";

class Private extends AssetBucket.Service<Private>()("private") {}

const Scan = Asset.make("scan", {
  bucket: Private,
  contentTypes: ["application/pdf"],
  maxSize: 8,
});

const contentType = "application/pdf";

const page = Asset.Key.make("page");

const stored = "scan/page";

const size = 4;

const encode = (text: string) => new TextEncoder().encode(text);

const credentials = Credentials.fromCredentials(
  { accessKeyId: Redacted.make("key id"), secretAccessKey: Redacted.make("secret") },
  "eu-central-1",
);

const s3 = S3Assets.layer(Private, { bucket: "scans", addressing: "path" }).pipe(
  Layer.provide(credentials),
);

const answering = (body: string) =>
  s3.pipe(
    Layer.provide([
      Endpoint.of("https://storage.test"),
      Layer.succeed(
        HttpClient.HttpClient,
        HttpClient.make((request) =>
          Effect.sync(() =>
            HttpClientResponse.fromWeb(
              request,
              new Response(body, {
                headers: { "content-type": contentType, "content-length": String(size) },
              }),
            ),
          ),
        ),
      ),
    ]),
  );

/** A directory with an object of the size, whose body was changed since. */
const changed = (body: string) =>
  Layer.unwrap(
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const directory = yield* fs.makeTempDirectoryScoped();
      const layer = Filesystem.layer(Private, { directory });

      yield* Effect.flatMap(Private, (bucket) =>
        bucket.put({ key: stored, contentType, body: Stream.make(new Uint8Array(size)) }),
      ).pipe(Effect.provide(layer));

      const files = yield* fs.readDirectory(directory, { recursive: true });

      yield* Effect.forEach(
        files.filter((file) => /[\da-f]{64}\.(?!json)/u.test(file)),
        (file) => fs.writeFileString(`${directory}/${file}`, body),
      );

      return layer;
    }),
  ).pipe(Layer.provide([NodeFileSystem.layer, NodePath.layer]));

const store: AssetBucket.Store<never> = {
  put: () => Effect.succeed({ size: ByteSize.zero, contentType }),
  create: () => Effect.succeedNone,
  get: () => Effect.succeedNone,
  head: () => Effect.succeedNone,
  delete: () => Effect.void,
  list: () => Effect.succeed({ keys: [], goesOn: false }),
};

const claiming = (body: Stream.Stream<Uint8Array>) => ({
  info: { size: ByteSize.bytes(size), contentType },
  body,
});

const made = (body: string) =>
  Layer.succeed(
    Private,
    AssetBucket.make(Private, {
      ...store,
      get: () => Effect.succeedSome(claiming(Stream.make(encode(body)))),
    }),
  );

/** A bucket that no one made with `AssetBucket.make`. */
const provided = (body: string) =>
  Layer.effect(
    Private,
    Effect.map(Private, (bucket) =>
      Private.of({
        ...bucket,
        get: () => Effect.succeedSome(claiming(Stream.make(encode(body)))),
      }),
    ),
  ).pipe(Layer.provide(Memory.layer(Private)));

const viaBucket = Effect.flatMap(Private, (bucket) => bucket.get(stored));

const viaAsset = Scan.get(page);

const readers = { "a bucket": viaBucket, "an asset": viaAsset };

for (const [store, layerOf, reading] of [
  ["S3", answering, readers],
  ["the file system", changed, readers],
  ["a store of the app", made, readers],
  ["a bucket of the app", provided, { "an asset": viaAsset }],
] as const)
  for (const [reader, get] of Object.entries(reading))
    it.effect(`fails a body from ${store} that ${reader} reads unless it has its size`, () =>
      Effect.gen(function* () {
        const read = (body: string) =>
          Effect.gen(function* () {
            const received: Array<number> = [];
            const object = Option.getOrThrow(yield* get);

            const ended = yield* Effect.result(
              Stream.runForEach(object.body, (chunk) =>
                Effect.sync(() => {
                  received.push(chunk.length);
                }),
              ),
            );

            return { ended, received };
          }).pipe(Effect.provide(layerOf(body)));

        const failure = new AssetBucket.AssetBucketError({
          operation: "get",
          bucket: "private",
          reason: "UnexpectedBodySize",
          names: ["UnexpectedBodySize"],
        });

        expect(yield* Effect.flip(Effect.fromResult((yield* read("abc")).ended))).toEqual(failure);

        const longer = yield* read("abcde");

        expect(yield* Effect.flip(Effect.fromResult(longer.ended))).toEqual(failure);
        // Not one byte of a chunk that goes past the size is passed on.
        expect(longer.received).toEqual([]);

        const whole = yield* read("abcd");

        yield* Effect.fromResult(whole.ended);
        expect(whole.received).toEqual([4]);
      }),
    );

const files = Layer.unwrap(
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;

    return Filesystem.layer(Private, { directory: yield* fs.makeTempDirectoryScoped() });
  }),
).pipe(Layer.provide([NodeFileSystem.layer, NodePath.layer]));

for (const [store, layer] of [
  ["memory", Memory.layer(Private)],
  ["the file system", files],
] as const)
  it.effect(`stores a body in ${store} only if it has the length declared for it`, () =>
    Effect.gen(function* () {
      const bucket = yield* Private;
      const input = { key: stored, contentType, contentLength: ByteSize.bytes(size) };

      yield* bucket.put({ ...input, body: Stream.make(encode("abcd")) });

      for (const operation of ["put", "create"] as const)
        for (const body of ["abc", "abcde"])
          expect(
            yield* Effect.flip(
              bucket[operation]({
                ...input,
                key: operation === "put" ? stored : "scan/other",
                body: Stream.make(encode(body)),
              }),
            ),
          ).toEqual(
            new AssetBucket.AssetBucketError({
              operation,
              bucket: "private",
              reason: "UnexpectedBodySize",
              names: ["UnexpectedBodySize"],
            }),
          );

      const kept = Option.getOrThrow(yield* bucket.get(stored));

      expect(yield* Stream.mkString(Stream.decodeText(kept.body))).toBe("abcd");
      expect(yield* bucket.head("scan/other")).toEqual(Option.none());
    }).pipe(Effect.provide(layer)),
  );

it.effect("closes the body of an object that an asset refuses, through a store", () =>
  Effect.gen(function* () {
    const closed: Array<string> = [];

    const body = Stream.fromReadableStream({
      evaluate: () =>
        new ReadableStream<Uint8Array>(
          {
            pull: () => {
              closed.push("pulled");
            },
            cancel: () => {
              closed.push("cancelled");
            },
          },
          { highWaterMark: 0 },
        ),
      onError: () => new AssetBucket.ObjectExists({ bucket: "private" }),
    }).pipe(Stream.orDie);

    const info = { size: ByteSize.bytes(size), contentType: "text/html" };

    const bucket = AssetBucket.make(Private, {
      ...store,
      get: () => Effect.succeedSome({ info, body }),
    });

    yield* Effect.flip(Effect.provideService(viaAsset, Private, bucket));

    expect(closed).toEqual(["cancelled"]);
  }),
);

const clients = {
  fetch: FetchHttpClient.layer,
  undici: NodeHttpClient.layerUndici,
  "node:http": NodeHttpClient.layerNodeHttp,
};

/** A storage that sends the start of a body of ten bytes, and then what `next` does with it. */
const starting = (headers: OutgoingHttpHeaders = {}) =>
  Effect.gen(function* () {
    const responses: Array<ServerResponse> = [];

    const origin = yield* serve((_, response) => {
      responses.push(response);
      response
        .writeHead(200, {
          "content-type": contentType,
          "content-length": 10,
          connection: "close",
          ...headers,
        })
        .write("abc");
    });

    const next = (act: (response: ServerResponse) => void) =>
      Effect.sync(() => {
        responses.forEach(act);
      });

    return { origin, next };
  });

/** Ways a connection ends before the body it sends does. */
const endings = {
  "is closed after an answer that ends early": (response: ServerResponse) => {
    response.end();
  },
  "is closed": (response: ServerResponse) => {
    response.destroy();
  },
  "is reset": (response: ServerResponse) => {
    response.socket?.resetAndDestroy();
  },
};

for (const [name, client] of Object.entries(clients)) {
  for (const [ending, end] of Object.entries(endings))
    it.live(`fails a body for its size where the connection ${ending}, with ${name}`, () =>
      Effect.gen(function* () {
        const { origin, next } = yield* starting();
        const received: Array<Uint8Array> = [];

        const ended = yield* viaBucket.pipe(
          Effect.flatMap((object) =>
            Stream.runForEach(Option.getOrThrow(object).body, (chunk) => {
              received.push(chunk);

              return next(end);
            }),
          ),
          Effect.exit,
          Effect.provide(s3.pipe(Layer.provide([client, Endpoint.of(origin)]))),
        );

        expect(ended).toEqual(
          Exit.fail(
            new AssetBucket.AssetBucketError({
              operation: "get",
              bucket: "private",
              reason: "UnexpectedBodySize",
              names: ["UnexpectedBodySize"],
            }),
          ),
        );
        expect(Buffer.concat(received).toString()).toBe("abc");
      }).pipe(Effect.scoped),
    );

  it.live(`refuses an object whose size the storage does not say, with ${name}`, () =>
    Effect.gen(function* () {
      const closing: Array<Deferred.Deferred<void>> = [];

      // The answers stay open: they say no length, and their end never comes.
      const origin = yield* serve(({ method }, response) => {
        const closed = Deferred.makeUnsafe<void>();

        closing.push(closed);
        response.on("close", () => {
          Deferred.doneUnsafe(closed, Effect.void);
        });
        response.writeHead(200, { "content-type": contentType });

        if (method === "HEAD") response.end();
        else response.write("0123456789");
      });

      yield* Effect.gen(function* () {
        const bucket = yield* Private;
        const range = { offset: ByteSize.bytes(2), length: ByteSize.bytes(3) };

        for (const [operation, ask] of [
          ["get", Effect.asVoid(bucket.get(stored))],
          ["get", Effect.asVoid(bucket.get(stored, { range }))],
          ["head", Effect.asVoid(bucket.head(stored))],
        ] as const)
          expect(yield* Effect.flip(ask)).toEqual(
            new AssetBucket.AssetBucketError({
              operation,
              bucket: "private",
              reason: "SizeNotReported",
              names: ["SizeNotReported"],
            }),
          );

        yield* Effect.forEach(closing, Deferred.await);
      }).pipe(Effect.provide(s3.pipe(Layer.provide([client, Endpoint.of(origin)]))));
    }).pipe(Effect.scoped),
  );

  it.live(`takes the size of an object from what the storage says of it, with ${name}`, () =>
    Effect.gen(function* () {
      const range = { offset: ByteSize.bytes(2), length: ByteSize.bytes(3) };

      // A part names the size of the object, and needs no length of its own.
      const origin = yield* serve(({ headers }, response) => {
        if (headers.range === undefined)
          response.writeHead(200, { "content-type": contentType, "content-length": 0 }).end();
        else
          response
            .writeHead(206, { "content-type": contentType, "content-range": "bytes 2-4/10" })
            .end("234");
      });

      yield* Effect.gen(function* () {
        const bucket = yield* Private;
        const empty = Option.getOrThrow(yield* bucket.get(stored));
        const part = Option.getOrThrow(yield* bucket.get(stored, { range }));

        expect(empty.info.size).toBe(ByteSize.zero);
        expect(yield* Stream.runCollect(empty.body)).toEqual([]);
        expect(part.info.size).toBe(ByteSize.bytes(10));
        expect(yield* Stream.mkString(Stream.decodeText(part.body))).toBe("234");
      }).pipe(Effect.provide(s3.pipe(Layer.provide([client, Endpoint.of(origin)]))));
    }).pipe(Effect.scoped),
  );

  it.live(`passes on that a read was interrupted, with ${name}`, () =>
    Effect.gen(function* () {
      const { origin } = yield* starting();
      const received = yield* Deferred.make<void>();

      const fiber = yield* viaBucket.pipe(
        Effect.flatMap((object) =>
          Stream.runForEach(Option.getOrThrow(object).body, () =>
            Deferred.succeed(received, undefined),
          ),
        ),
        Effect.provide(s3.pipe(Layer.provide([client, Endpoint.of(origin)]))),
        Effect.forkChild,
      );

      yield* Deferred.await(received);
      yield* Fiber.interrupt(fiber);

      const ended = yield* Fiber.await(fiber);

      expect(Exit.isFailure(ended) && Cause.hasInterruptsOnly(ended.cause)).toBe(true);
    }).pipe(Effect.scoped),
  );
}

it.live("passes on another failure of the client than a connection that closed", () =>
  Effect.gen(function* () {
    // `fetch` decodes it, though it was asked for as it is, and cannot.
    const { origin } = yield* starting({ "content-encoding": "gzip" });

    const error = yield* viaBucket.pipe(
      Effect.flatMap((object) => Stream.runDrain(Option.getOrThrow(object).body)),
      Effect.flip,
      Effect.provide(s3.pipe(Layer.provide([FetchHttpClient.layer, Endpoint.of(origin)]))),
    );

    expect(error).toEqual(
      new AssetBucket.AssetBucketError({
        operation: "get",
        bucket: "private",
        reason: "DecodeError",
        names: ["HttpClientError", "DecodeError", "TypeError"],
        status: 200,
      }),
    );
  }).pipe(Effect.scoped),
);

// `fetch` offers to take a compressed response, and decodes it.
it.live("asks a storage for the bytes as they are stored, so their size is the stored one", () =>
  Effect.gen(function* () {
    const text = "%PDF".repeat(100);

    const origin = yield* serve(({ headers }, response) => {
      const compressed = /gzip/u.test(String(headers["accept-encoding"]));
      const sent = compressed ? gzipSync(text) : text;

      if (compressed) response.setHeader("content-encoding", "gzip");

      response
        .writeHead(200, {
          "content-type": contentType,
          "content-length": sent.length,
        })
        .end(sent);
    });

    const object = yield* viaBucket.pipe(
      Effect.provide(s3.pipe(Layer.provide([FetchHttpClient.layer, Endpoint.of(origin)]))),
    );

    const { info, body } = Option.getOrThrow(object);

    expect(info.size).toBe(ByteSize.bytes(400));
    expect(yield* Stream.mkString(Stream.decodeText(body))).toBe(text);
  }).pipe(Effect.scoped),
);
