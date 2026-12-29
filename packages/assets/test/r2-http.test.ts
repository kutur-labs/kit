import type * as R2 from "@alchemy.run/cloudflare/R2";

import { gzipSync } from "node:zlib";

import Undici from "@effect/platform-node/Undici";
import { it } from "@effect/vitest";
import { ByteSize, Effect, Option, Result, type Schema, Stream } from "effect";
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
  { answer: "has as many keys as it can have, and does not say more", info: { per_page: 2 } },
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
])("proves nothing if the API of R2 $answer", ({ result = objects, info, ...fields }) =>
  Effect.gen(function* () {
    let requests = 0;

    const error = yield* AssetBucket.keys(Private).pipe(
      Stream.take(6),
      Stream.runDrain,
      Effect.flip,
      Effect.provideService(Private, yield* r2),
      Effect.provideService(FetchHttpClient.Fetch, () => {
        requests += 1;

        return Promise.resolve(new Response(envelope({ result, result_info: info, ...fields })));
      }),
    );

    expect(error).toMatchObject({ operation: "list", reason: "IncompleteListing" });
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

const answerOf = (keys: ReadonlyArray<string>, info: Schema.Json | undefined) =>
  new Response(envelope({ result: keys.map((key) => ({ key })), result_info: info }));

const unclear = [
  { answer: "null of its page", info: null },
  { answer: "nothing in the info of its page", info: {} },
  { answer: "only that it can have 1000", info: { per_page: 1000 } },
  { answer: "only that it can have 2000", info: { per_page: 2000 } },
  { answer: "null for how many it can have", info: { per_page: null } },
  { answer: "no cursor", info: { cursor: null } },
  { answer: "an empty cursor", info: { cursor: "" } },
];

it.live.each(unclear)(
  "proves nothing if the API of R2 has as many keys as it was asked for and says $answer",
  ({ info }) =>
    Effect.gen(function* () {
      expect(yield* Effect.flip(listing(() => answerOf(fullPage, info)))).toMatchObject({
        operation: "list",
        reason: "IncompleteListing",
      });
      expect(yield* listing(() => answerOf(fullPage.slice(1), info))).toEqual({
        keys: fullPage.slice(1),
        next: Option.none(),
      });
    }),
);

it.live("ends a listing with 1000 keys of the API of R2 that have no `result_info`", () =>
  Effect.gen(function* () {
    expect(yield* listing(() => answerOf(fullPage, undefined))).toEqual({
      keys: fullPage,
      next: Option.none(),
    });
  }),
);

it.live(
  "ends a listing of the API of R2 with a full answer without `result_info` after another",
  () =>
    Effect.gen(function* () {
      const keys = Array.from({ length: 2000 }, (_, index) => `a/${1e4 + index}`);
      const asked: Array<string | null> = [];

      const listed = yield* Stream.runCollect(AssetBucket.keys(Private)).pipe(
        Effect.provideService(Private, yield* r2),
        Effect.provideService(FetchHttpClient.Fetch, (input) => {
          const cursor = new URL(input instanceof Request ? input.url : input).searchParams.get(
            "cursor",
          );

          asked.push(cursor);

          return Promise.resolve(
            cursor === null
              ? answerOf(keys.slice(0, 1000), {
                  cursor: "more",
                  is_truncated: true,
                  per_page: 1000,
                })
              : answerOf(keys.slice(1000), undefined),
          );
        }),
      );

      expect(listed).toEqual(keys);
      // Each of the two pages reads all keys.
      expect(asked).toEqual([null, "more", null, "more"]);
    }),
);

it.live(
  "reads an answer of the API of R2 by what R2 was asked for, not by the size of a page",
  () =>
    Effect.gen(function* () {
      const asked: Array<string | null> = [];

      const pageOfTwo = (keys: ReadonlyArray<string>) =>
        listing(
          ({ searchParams }) => {
            asked.push(searchParams.get("per_page"));

            return answerOf(keys, {});
          },
          { limit: 2 },
        );

      expect(yield* Effect.flip(pageOfTwo(fullPage))).toMatchObject({
        operation: "list",
        reason: "IncompleteListing",
      });
      expect(yield* pageOfTwo(["a/1", "a/2"])).toEqual({
        keys: ["a/1", "a/2"],
        next: Option.none(),
      });
      expect(asked).toEqual(["1000", "1000"]);
    }),
);

it.live(
  "takes 1000 keys from the API of R2 where it says whether it goes on, and refuses 1001",
  () =>
    Effect.gen(function* () {
      const last = { is_truncated: false, per_page: 1000 };
      const cut = { is_truncated: true, cursor: "more", per_page: 1000 };

      expect(yield* listing(() => answerOf(fullPage, last))).toEqual({
        keys: fullPage,
        next: Option.none(),
      });

      let requests = 0;

      const page = yield* listing(() => {
        requests += 1;

        return requests === 1 ? answerOf(fullPage, cut) : answerOf(manyKeys.slice(1000), last);
      });

      expect(page).toEqual({ keys: fullPage, next: Option.fromUndefinedOr(fullPage.at(-1)) });
      expect(requests).toBe(2);

      for (const [info, reason] of [
        [undefined, "UnexpectedListing"],
        [{ is_truncated: false }, "UnexpectedListing"],
        // What an answer says of itself is checked before what was asked for.
        [last, "IncompleteListing"],
      ] as const)
        expect(yield* Effect.flip(listing(() => answerOf(manyKeys, info)))).toMatchObject({
          operation: "list",
          reason,
        });
    }),
);

it.live("lists no key that the API of R2 has under another spelling of the prefix", () =>
  Effect.gen(function* () {
    const last = { is_truncated: false };

    const listed = (keys: ReadonlyArray<string>) =>
      listing(() => answerOf(keys, last), { prefix: "\u00e9" });

    expect(yield* listed(["e\u0301x", "\u00e9y"])).toEqual({
      keys: ["\u00e9y"],
      next: Option.none(),
    });
    expect(yield* Effect.flip(listed(["ex", "\u00e9y"]))).toMatchObject({
      operation: "list",
      reason: "UnexpectedListing",
    });
  }),
);

/** What a bucket lists where the API of R2 gives these answers, and the cursors it is asked with. */
const listingOf = (...answers: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const asked: Array<string | null> = [];
    const bucket = yield* r2;

    const result = yield* Effect.result(bucket.list()).pipe(
      Effect.provideService(FetchHttpClient.Fetch, (input) => {
        const { searchParams } = new URL(input instanceof Request ? input.url : input);

        asked.push(searchParams.get("cursor"));

        return Promise.resolve(new Response(answers[asked.length - 1]));
      }),
    );

    return { result, asked };
  });

it.live("checks a second answer of the API of R2 as it checks the first", () =>
  Effect.gen(function* () {
    const first = envelope({
      result: objects,
      result_info: { is_truncated: true, cursor: "more", per_page: 2 },
    });

    const second = (info?: Schema.Json) =>
      envelope({ result: [{ key: "a/3" }, { key: "a/4" }], result_info: info });

    const asked = [null, "more"];

    for (const last of [second({ is_truncated: false, per_page: 2 }), second()])
      expect(yield* listingOf(first, last)).toEqual({
        result: Result.succeed({ keys: ["a/1", "a/2", "a/3", "a/4"], next: Option.none() }),
        asked,
      });

    expect(yield* listingOf(first, second({ per_page: 2 }))).toMatchObject({
      result: { failure: { operation: "list", reason: "IncompleteListing" } },
      asked,
    });
  }),
);

// An address has no way to write half of a pair, so `URLSearchParams` would send another cursor.
it.live("goes on over the API of R2 with the cursor it was given, or not at all", () =>
  Effect.gen(function* () {
    const listed = (cursor: string) =>
      listingOf(
        `{"success":true,"result":[{"key":"a/1"}],"result_info":{"is_truncated":true,"cursor":"${cursor}"}}`,
        envelope({ result: [{ key: "a/2" }], result_info: { is_truncated: false, per_page: 1 } }),
      );

    expect(yield* listed(String.raw`\ud83d\ude00 +&%2F=\ufffd`)).toEqual({
      result: Result.succeed({ keys: ["a/1", "a/2"], next: Option.none() }),
      asked: [null, "😀 +&%2F=\ufffd"],
    });

    for (const cursor of [String.raw`\ud800`, String.raw`more\udc00`])
      expect(yield* listed(cursor)).toMatchObject({
        result: { failure: { operation: "list", reason: "IncompleteListing" } },
        asked: [null],
      });
  }),
);

// Its schema has the info of a page as optional, and Cloudflare's clients go on by the cursor alone.
it.live.each([
  ...unclear,
  { answer: "nothing of its page", info: undefined },
  { answer: "only that it can have 3", info: { per_page: 3 } },
  { answer: "that it ends", info: { is_truncated: false } },
  { answer: "that it ends and can have no more", info: { is_truncated: false, per_page: 2 } },
])(
  "takes a listing of the API of R2 that has 2 keys and says $answer for one that ends",
  ({ info }) =>
    Effect.gen(function* () {
      const listed = yield* listing(() => answerOf(["a/1", "a/2"], info));

      expect(listed).toEqual({ keys: ["a/1", "a/2"], next: Option.none() });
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
