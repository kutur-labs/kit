import type * as R2 from "@alchemy.run/cloudflare/R2";

import { gzipSync } from "node:zlib";

import Undici from "@effect/platform-node/Undici";
import { it } from "@effect/vitest";
import { ByteSize, Effect, Option, type Schema, Stream } from "effect";
import { FetchHttpClient } from "effect/http";
import { expect } from "vitest";

import * as AssetBucket from "../src/AssetBucket.ts";
import { bucketOver, Private, r2, r2Client } from "./r2-http.ts";
import { serve } from "./serve.ts";

it.live("takes no part of an object that the API of R2 answers with as the whole", () =>
  Effect.gen(function* () {
    const bucket = yield* r2;

    const reading = (response: () => Response) =>
      bucket.get("a").pipe(
        Effect.flatMap((object) =>
          Stream.mkString(Stream.decodeText(Option.getOrThrow(object).body)),
        ),
        Effect.provideService(FetchHttpClient.Fetch, () => Promise.resolve(response())),
      );

    const headers = { "content-type": "video/mp4", "content-length": "3" };

    expect(yield* reading(() => new Response("012", { headers }))).toBe("012");
    expect(
      yield* Effect.flip(reading(() => new Response("012", { status: 206, headers }))),
    ).toEqual(
      new AssetBucket.AssetBucketError({
        operation: "get",
        bucket: "private",
        reason: "UnexpectedRange",
        names: ["UnexpectedRange"],
      }),
    );
  }),
);

it.live("fails a body of the API of R2 for its size where the connection is closed", () =>
  Effect.gen(function* () {
    const fetch = yield* FetchHttpClient.Fetch;

    const origin = yield* serve((_, response) => {
      response
        .writeHead(200, {
          "content-type": "video/mp4",
          "content-length": 10,
          connection: "close",
        })
        .end("abc");
    });

    const error = yield* (yield* r2).get("a").pipe(
      Effect.flatMap((object) => Stream.runDrain(Option.getOrThrow(object).body)),
      Effect.flip,
      Effect.provideService(FetchHttpClient.Fetch, (_, init) => fetch(origin, init)),
    );

    expect(error).toMatchObject({ operation: "get", reason: "UnexpectedBodySize" });
  }).pipe(Effect.scoped),
);

const outside = new AssetBucket.RangeNotSatisfiable({
  bucket: "private",
  size: ByteSize.bytes(100),
});

const refusedOf = (range: AssetBucket.ByteRange) => (bucket: AssetBucket.Bucket) =>
  Effect.map(Effect.flip(bucket.get("a", { range })), (error) => {
    expect(error).toEqual(outside);
  });

for (const [reading, read] of Object.entries({
  "a range past its end": refusedOf({ offset: ByteSize.bytes(200) }),
  "a range past every object": refusedOf({ offset: ByteSize.bytes(Number.MAX_SAFE_INTEGER) }),
  "a range without bytes": refusedOf({ offset: ByteSize.zero, length: ByteSize.zero }),
  "its last 0 bytes": refusedOf({ suffix: ByteSize.zero }),
  "its info": (bucket: AssetBucket.Bucket) =>
    Effect.map(bucket.head("a"), (info) => {
      expect(Option.getOrThrow(info).size).toBe(ByteSize.bytes(100));
    }),
}))
  it.live(`leaves no answer of the API of R2 open for a read of ${reading}`, () =>
    Effect.gen(function* () {
      let requests = 0;

      const origin = yield* serve((_, response) => {
        requests += 1;
        response.writeHead(200, { "content-type": "video/mp4", "content-length": 100 });

        // The first answer never ends, and holds the one connection there is.
        if (requests === 1) response.write("a");
        else response.end("a".repeat(100));
      });

      const dispatcher = yield* Effect.acquireRelease(
        Effect.sync(() => new Undici.Agent({ connections: 1 })),
        (agent) => Effect.promise(() => agent.destroy()),
      );

      const send = yield* FetchHttpClient.Fetch;

      const fetch: typeof send = (_, init) =>
        send(origin, Object.assign({ ...init }, { dispatcher }));

      yield* Effect.gen(function* () {
        const bucket = yield* r2;

        yield* read(bucket);

        const object = Option.getOrThrow(yield* bucket.get("a"));

        expect(yield* Stream.mkString(Stream.decodeText(object.body))).toBe("a".repeat(100));
        expect(requests).toBe(2);
      }).pipe(Effect.provideService(FetchHttpClient.Fetch, fetch));
    }).pipe(Effect.scoped),
  );

it.live("asks the API of R2 for the bytes as they are stored, and fails without their size", () =>
  Effect.gen(function* () {
    const text = "0123456789".repeat(100);
    let sized = true;

    const origin = yield* serve(({ headers }, response) => {
      const compressed = /gzip/u.test(String(headers["accept-encoding"]));

      response.setHeader("content-type", "text/plain");

      if (compressed) response.setHeader("content-encoding", "gzip");
      else if (sized) response.setHeader("content-length", text.length);

      response.writeHead(200).end(compressed ? gzipSync(text) : text);
    });

    const send = yield* FetchHttpClient.Fetch;
    const fetch: typeof send = (_, init) => send(origin, init);

    yield* Effect.gen(function* () {
      const bucket = yield* r2;
      const { info, body } = Option.getOrThrow(yield* bucket.get("a"));

      expect(info.size).toBe(ByteSize.bytes(1000));
      expect(yield* Stream.mkString(Stream.decodeText(body))).toBe(text);
      expect(Option.getOrThrow(yield* bucket.head("a")).size).toBe(ByteSize.bytes(1000));

      sized = false;

      for (const [operation, ask] of [
        ["get", Effect.asVoid(bucket.get("a"))],
        ["head", Effect.asVoid(bucket.head("a"))],
      ] as const)
        expect(yield* Effect.flip(ask)).toEqual(
          new AssetBucket.AssetBucketError({
            operation,
            bucket: "private",
            reason: "SizeNotReported",
            names: ["SizeNotReported"],
          }),
        );
    }).pipe(Effect.provideService(FetchHttpClient.Fetch, fetch));
  }).pipe(Effect.scoped),
);

it.live("lists the keys that the API of R2 answers with, without the size of its answer", () =>
  Effect.gen(function* () {
    const asked: Array<string> = [];

    const page = (keys: ReadonlyArray<string>, cursor?: string) =>
      Response.json({
        success: true,
        errors: [],
        messages: [],
        result: keys.map((key) => ({ key })),
        result_info: { cursor, is_truncated: cursor !== undefined },
      });

    const listed = yield* Stream.runCollect(AssetBucket.keys(Private, { prefix: "a/" })).pipe(
      Effect.provideService(Private, yield* r2),
      Effect.provideService(FetchHttpClient.Fetch, (input) => {
        const { searchParams } = new URL(input instanceof Request ? input.url : input);

        asked.push(["prefix", "cursor", "per_page"].map((name) => searchParams.get(name)).join());

        return Promise.resolve(
          searchParams.has("cursor") ? page(["a/3"]) : page(["a/1", "a/2"], "more"),
        );
      }),
    );

    expect(listed).toEqual(["a/1", "a/2", "a/3"]);
    expect(asked).toEqual(["a/,,1000", "a/,more,1000"]);
  }),
);

const envelope = (fields: Readonly<Record<string, Schema.Json | undefined>>) =>
  JSON.stringify({ success: true, errors: [], messages: [], ...fields });

const objects = [{ key: "a/1" }, { key: "a/2" }];

it.live.each([
  { answer: "goes on, and does not say where", result: objects, info: { is_truncated: true } },
  {
    answer: "goes on after nothing",
    result: objects,
    info: { is_truncated: true, cursor: "" },
  },
  { answer: "ends, and says where it goes on", info: { is_truncated: false, cursor: "more" } },
  { answer: "says where it goes on, and not whether", info: { cursor: "more" } },
  { answer: "has a word for whether it goes on", info: { is_truncated: "false" } },
  { answer: "has nothing for whether it goes on", info: { is_truncated: null } },
  { answer: "has no word for where it goes on", info: { cursor: 1 } },
  { answer: "has more keys than it can have", info: { is_truncated: false, per_page: 1 } },
  {
    answer: "goes on after more keys than it can have",
    info: { is_truncated: true, cursor: "more", per_page: 1 },
  },
  {
    answer: "has a word for how many keys it can have",
    info: { is_truncated: false, per_page: "20" },
  },
  { answer: "can have a part of a key", info: { is_truncated: false, per_page: 2.5 } },
  { answer: "ends, and can have no key", result: [], info: { is_truncated: false, per_page: 0 } },
  {
    answer: "goes on after an answer that can have no key",
    result: [],
    info: { is_truncated: true, cursor: "more", per_page: 0 },
  },
  {
    answer: "has the start of some keys, and does not say whether it goes on",
    info: { delimited: ["a/b/"] },
  },
  { answer: "does not say that it succeeded", success: undefined, info: { is_truncated: false } },
  { answer: "has nothing for its success", success: null, info: { is_truncated: false } },
  { answer: "has a word for its success", success: "true", info: { is_truncated: false } },
  {
    answer: "has the start of some keys in place of the keys",
    info: { is_truncated: false, delimited: ["a/b/"] },
  },
  { answer: "has no list", result: null, info: { is_truncated: false } },
  { answer: "has an object without a key", result: [{ size: 1 }], info: { is_truncated: false } },
  {
    answer: "goes on after an object without a key",
    result: [{ size: 1 }],
    info: { is_truncated: true, cursor: "more" },
  },
  {
    answer: "has an object with an empty key",
    result: [{ key: "" }],
    info: { is_truncated: true, cursor: "more" },
  },
  {
    answer: "has a key that does not start with the prefix",
    result: [{ key: "b/1" }],
    info: { is_truncated: false },
    reason: "UnexpectedListing",
  },
])(
  "proves nothing if the API of R2 $answer",
  ({ result = objects, info, reason = "IncompleteListing", ...fields }) =>
    Effect.gen(function* () {
      let requests = 0;

      const error = yield* AssetBucket.keys(Private, { prefix: "a/" }).pipe(
        Stream.take(6),
        Stream.runDrain,
        Effect.flip,
        Effect.provideService(Private, yield* r2),
        Effect.provideService(FetchHttpClient.Fetch, () => {
          requests += 1;

          return Promise.resolve(new Response(envelope({ result, result_info: info, ...fields })));
        }),
      );

      expect(error).toMatchObject({ operation: "list", reason });
      expect(requests).toBe(1);
    }),
);

const listing = (answer: (url: URL) => Response, options?: AssetBucket.ListOptions) =>
  Effect.flatMap(r2, (bucket) => bucket.list(options)).pipe(
    Effect.provideService(FetchHttpClient.Fetch, (input) =>
      Promise.resolve(answer(new URL(input instanceof Request ? input.url : input))),
    ),
  );

it.live.each([
  { key: "with a byte that is no text", written: "a/*", byte: 255 },
  { key: "with the first half of a pair alone", written: String.raw`a/\ud83d` },
  { key: "with the second half of a pair alone", written: String.raw`a/\ude00` },
])("lists no key $key from the API of R2", ({ written, byte }) =>
  Effect.gen(function* () {
    const answer = (key: string) =>
      new TextEncoder().encode(
        `{"success":true,"result":[{"key":"${key}"}],"result_info":{"is_truncated":false}}`,
      );

    const broken = answer(written);

    if (byte !== undefined) broken[broken.indexOf(42)] = byte;

    expect(yield* Effect.flip(listing(() => new Response(broken)))).toMatchObject({
      operation: "list",
      reason: "IncompleteListing",
    });

    // The whole pair, the mark that stands for a broken byte and what no address of this package has.
    for (const [key, read] of [
      [String.raw`a/\ud83d\ude00`, "a/😀"],
      ["a/😀", "a/😀"],
      ["a/\ufffd", "a/\ufffd"],
      ["folder/", "folder/"],
      [String.raw`a\u0000`, "a\u0000"],
    ] as const)
      expect((yield* listing(() => new Response(answer(key)))).keys).toEqual([read]);
  }),
);

const manyKeys = Array.from({ length: 1001 }, (_, index) => `a/${1e4 + index}`);
const fullPage = manyKeys.slice(0, 1000);

const answerOf = (keys: ReadonlyArray<string>, info?: Schema.Json) =>
  new Response(envelope({ result: keys.map((key) => ({ key })), result_info: info }));

it.live("returns the keys and opaque cursor from R2 REST listings in one request per page", () =>
  Effect.gen(function* () {
    const last = { is_truncated: false, per_page: 1000 };
    const cut = { is_truncated: true, cursor: "more", per_page: 1000 };

    expect(yield* listing(() => answerOf(fullPage, last))).toEqual({
      keys: fullPage,
      next: Option.none(),
    });
    expect(yield* listing(() => answerOf(fullPage, cut))).toEqual({
      keys: fullPage,
      next: Option.some("more"),
    });
    // Without `result_info`, treated as the last page (no follow-up start_after call).
    expect(yield* listing(() => answerOf(fullPage))).toEqual({
      keys: fullPage,
      next: Option.none(),
    });
    expect(yield* Effect.flip(listing(() => answerOf(manyKeys, last)))).toMatchObject({
      operation: "list",
      reason: "IncompleteListing",
    });
    expect(
      yield* Effect.flip(listing(() => answerOf(manyKeys, { is_truncated: false }))),
    ).toMatchObject({
      operation: "list",
      reason: "UnexpectedListing",
    });
  }),
);

// An address has no way to write half of a pair, so `URLSearchParams` would send another cursor.
it.live("passes valid opaque cursors to R2 and refuses lone surrogates", () =>
  Effect.gen(function* () {
    const listed = (cursor: string) =>
      listing(
        () =>
          new Response(
            `{"success":true,"result":[{"key":"a/1"}],"result_info":{"is_truncated":true,"cursor":"${cursor}"}}`,
          ),
      );

    expect(yield* listed(String.raw`\ud83d\ude00 +&%2F=\ufffd`)).toEqual({
      keys: ["a/1"],
      next: Option.some("😀 +&%2F=\ufffd"),
    });

    for (const cursor of [String.raw`\ud800`, String.raw`more\udc00`])
      expect(yield* Effect.flip(listed(cursor))).toMatchObject({
        operation: "list",
        reason: "IncompleteListing",
      });
  }),
);

it.live("fails a listing with what the API of R2 refused it for", () =>
  Effect.gen(function* () {
    const refusal = envelope({ success: false, errors: [{ code: 10_006, message: "none" }] });

    for (const status of [200, 404])
      expect(yield* Effect.flip(listing(() => new Response(refusal, { status })))).toMatchObject({
        operation: "list",
        reason: "10006",
      });

    expect(yield* Effect.flip(listing(() => new Response("Welcome")))).toMatchObject({
      reason: "IncompleteListing",
    });
  }),
);

it.live.each([
  { answer: "goes on, and does not say where", page: { truncated: true } },
  { answer: "ends, and says where it goes on", page: { truncated: false, cursor: "more" } },
  { answer: "does not say whether it goes on", page: { truncated: undefined } },
  {
    answer: "has the start of some keys in place of the keys",
    page: { delimitedPrefixes: ["a/b/"] },
  },
  { answer: "has an object without a key", page: { objects: [{ size: 1 }] } },
])("proves nothing if the binding of R2 $answer", ({ page }) =>
  Effect.gen(function* () {
    const listed: R2.Objects = { objects: [], delimitedPrefixes: [], truncated: false };
    const bucket = yield* bucketOver({ ...r2Client, list: () => Effect.succeed(listed) });

    expect(yield* bucket.list()).toEqual({ keys: [], next: Option.none() });

    // What a runtime answers with that breaks its own types.
    Object.assign(listed, page);

    expect(yield* Effect.flip(bucket.list())).toMatchObject({
      operation: "list",
      reason: "IncompleteListing",
    });
  }),
);
