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

/**
 * What a bucket lists where the API of R2 gives these answers, one for each request, and the query
 * of each request.
 */
const listingOf = (answers: ReadonlyArray<string>, options?: AssetBucket.ListOptions) =>
  Effect.gen(function* () {
    const asked: Array<Readonly<Record<string, string>>> = [];
    const bucket = yield* r2;

    const result = yield* Effect.result(bucket.list(options)).pipe(
      Effect.provideService(FetchHttpClient.Fetch, (input) => {
        const { searchParams } = new URL(input instanceof Request ? input.url : input);

        asked.push(Object.fromEntries(searchParams));

        return Promise.resolve(new Response(answers[asked.length - 1]));
      }),
    );

    return { result, asked };
  });

const manyKeys = Array.from({ length: 1001 }, (_, index) => `a/${1e4 + index}`);
const fullPage = manyKeys.slice(0, 1000);

const bodyOf = (keys: ReadonlyArray<string>, info?: Schema.Json) =>
  envelope({ result: keys.map((key) => ({ key })), result_info: info });

const answerOf = (keys: ReadonlyArray<string>, info?: Schema.Json) =>
  new Response(bodyOf(keys, info));

const silent = [
  { answer: "nothing of its page", info: undefined },
  { answer: "null of its page", info: null },
  { answer: "only that it can have 1000", info: { per_page: 1000 } },
  { answer: "only that it can have 2000", info: { per_page: 2000 } },
  { answer: "null for how many it can have", info: { per_page: null } },
  { answer: "no cursor", info: { cursor: null } },
  { answer: "an empty cursor", info: { cursor: "" } },
];

const underA = { prefix: "a/", per_page: "1000" };

// The last key that R2 lists here is the first by its bytes.
const [firstKey = "", ...otherKeys] = fullPage;
const rotated = [...otherKeys, firstKey];
const afterRotated = { ...underA, start_after: firstKey };

// On 2026-12-29, R2 answered so for exactly 1000 keys, and with no key and no `result_info` for
// those after the last one.
it.live.each(silent)(
  "ends with 1000 keys from the API of R2 that say $answer once it has none after them",
  ({ info }) =>
    Effect.gen(function* () {
      expect(yield* listingOf([bodyOf(rotated, info), bodyOf([])], { prefix: "a/" })).toEqual({
        result: Result.succeed({ keys: fullPage, next: Option.none() }),
        asked: [underA, afterRotated],
      });

      // One that can have more is not asked about.
      expect(yield* listingOf([bodyOf(otherKeys, info)], { prefix: "a/" })).toEqual({
        result: Result.succeed({ keys: otherKeys, next: Option.none() }),
        asked: [underA],
      });
    }),
);

const decomposed = "a/e\u0301";

// In the bucket that https://github.com/varveio/swath/pull/703 measured over the S3 API, a key came
// after longer ones that begin with it, and one that is not in NFC where its NFC has it. But
// `start-after` went by the bytes of the key, and so gave back keys that were listed before it.
// Whether the API of Cloudflare does so too was not seen.
it.live.each([
  { last: "one that another begins with", before: ["a/z.jpg.orig"], key: "a/z.jpg" },
  {
    last: "a folder with ten keys",
    before: Array.from({ length: 10 }, (_, index) => `a/z/${index}`),
    key: "a/z/",
  },
  { last: "one that is not in NFC", before: ["a/zz"], key: decomposed },
])(
  "ends with 1000 keys from the API of R2 if it has only listed ones after the last, $last",
  ({ before, key }) =>
    Effect.gen(function* () {
      const others = fullPage.slice(before.length + 1);
      const answers = [bodyOf([...others, ...before, key]), bodyOf(before)];

      expect(yield* listingOf(answers, { prefix: "a/" })).toEqual({
        result: Result.succeed({ keys: [...others, key, ...before], next: Option.none() }),
        asked: [underA, { ...underA, start_after: key }],
      });
    }),
);

// The first is an object of its own in a bucket that Cloudflare set to keep keys as bytes, and the
// second in every bucket.
it.live("takes a key from the API of R2 in another spelling for one that it did not list", () =>
  Effect.gen(function* () {
    const others = otherKeys.slice(1);

    // The last key cannot come back at all, so the one with two spellings is before it.
    const listed = bodyOf([...others, decomposed, firstKey]);
    const asked = [underA, afterRotated];

    expect(yield* listingOf([listed, bodyOf([decomposed])], { prefix: "a/" })).toEqual({
      result: Result.succeed({ keys: [firstKey, ...others, decomposed], next: Option.none() }),
      asked,
    });

    for (const other of ["a/\u00e9", "a/E\u0301"])
      expect(yield* listingOf([listed, bodyOf([other])], { prefix: "a/" })).toMatchObject({
        result: { failure: { operation: "list", reason: "IncompleteListing" } },
        asked,
      });
  }),
);

const goingOn = { is_truncated: true, cursor: "more" };

// More than 1000 keys, each of which R2 listed, and none of which is the one that it was asked after.
const tooManyListed = [...otherKeys, ...otherKeys.slice(0, 2)];

// R2 documents that `start_after` leaves out the key that it is given.
// https://developers.cloudflare.com/api/resources/r2/subresources/buckets/subresources/objects/methods/list/
it.live.each([
  { answer: "has a key", body: bodyOf(["a/2"]) },
  {
    answer: "has a key that it listed and one that it did not",
    body: bodyOf([...otherKeys.slice(0, 1), "a/2"]),
  },
  { answer: "has a key and says that it ends", body: bodyOf(["a/2"], { is_truncated: false }) },
  { answer: "repeats the last one", body: bodyOf([firstKey]) },
  {
    answer: "has one of them twice",
    body: bodyOf([...otherKeys.slice(0, 1), ...otherKeys.slice(0, 1)]),
  },
  {
    answer: "has as many keys that it listed as it can have and says nothing",
    body: bodyOf(otherKeys.slice(0, 2), { per_page: 2 }),
  },
  {
    answer: "has a key that was not asked for",
    body: bodyOf(["b"]),
    reason: "UnexpectedListing",
  },
  {
    answer: "has 1001 keys that it listed and says nothing",
    body: bodyOf(tooManyListed),
    reason: "UnexpectedListing",
  },
  {
    answer: "has 1001 keys that it listed and says that it ends",
    body: bodyOf(tooManyListed, { is_truncated: false }),
    reason: "UnexpectedListing",
  },
  { answer: "goes on without a key", body: bodyOf([], goingOn) },
  {
    answer: "goes on after a key that it listed",
    body: bodyOf(otherKeys.slice(0, 1), goingOn),
  },
  { answer: "goes on, and does not say where", body: bodyOf([], { is_truncated: true }) },
  { answer: "can have no key", body: bodyOf([], { is_truncated: false, per_page: 0 }) },
  { answer: "is no listing", body: "Welcome" },
])(
  "proves nothing of 1000 keys that say no more if the API of R2 $answer after them",
  ({ body, reason = "IncompleteListing" }) =>
    Effect.gen(function* () {
      expect(yield* listingOf([bodyOf(rotated), body, bodyOf([])], { prefix: "a/" })).toMatchObject(
        { result: { failure: { operation: "list", reason } }, asked: [underA, afterRotated] },
      );
    }),
);

it.live("asks the API of R2 for keys after a last answer, and not after one that goes on", () =>
  Effect.gen(function* () {
    const stored = Array.from({ length: 2000 }, (_, index) => `a/${1e4 + index}`);

    const answers = [
      bodyOf(stored.slice(0, 1000), { ...goingOn, per_page: 1000 }),
      bodyOf(stored.slice(1000)),
    ];

    const asked = [
      underA,
      { ...underA, cursor: "more" },
      { ...underA, start_after: stored.at(-1) },
    ];

    expect(yield* listingOf([...answers, bodyOf([])], { prefix: "a/" })).toEqual({
      result: Result.succeed({
        keys: stored.slice(0, 1000),
        next: Option.fromUndefinedOr(stored[999]),
      }),
      asked,
    });

    // For the next page too, R2 is asked after its own last key, and not after the caller's `after`.
    expect(
      yield* listingOf([...answers, bodyOf([])], { prefix: "a/", after: stored[999] }),
    ).toEqual({
      result: Result.succeed({ keys: stored.slice(1000), next: Option.none() }),
      asked,
    });

    // The second is one that R2 listed, but not in its last answer.
    for (const key of ["a/2", "a/10000"])
      expect(yield* listingOf([...answers, bodyOf([key])], { prefix: "a/" })).toMatchObject({
        result: { failure: { reason: "IncompleteListing" } },
        asked,
      });
  }),
);

it.live(
  "asks the API of R2 for keys after what fills its answer, not after what fills a page",
  () =>
    Effect.gen(function* () {
      const options = { prefix: "a/", limit: 2 };

      expect(yield* listingOf([bodyOf(rotated), bodyOf([])], options)).toEqual({
        result: Result.succeed({ keys: ["a/10000", "a/10001"], next: Option.some("a/10001") }),
        asked: [underA, afterRotated],
      });
      expect(yield* listingOf([bodyOf(["a/1", "a/2"])], options)).toEqual({
        result: Result.succeed({ keys: ["a/1", "a/2"], next: Option.none() }),
        asked: [underA],
      });
    }),
);

it.live("fails for what the API of R2 refuses it, also where it asks for keys after the last", () =>
  Effect.gen(function* () {
    const refusal = envelope({ success: false, errors: [{ code: 10_006, message: "none" }] });

    expect(yield* listingOf([bodyOf(rotated), refusal], { prefix: "a/" })).toMatchObject({
      result: { failure: { operation: "list", reason: "10006" } },
      asked: [underA, afterRotated],
    });
  }),
);

it.live("asks the API of R2 for no keys after some that were not asked for", () =>
  Effect.gen(function* () {
    expect(
      yield* listingOf([bodyOf([...otherKeys, "b"]), bodyOf([])], { prefix: "a/" }),
    ).toMatchObject({
      result: { failure: { operation: "list", reason: "UnexpectedListing" } },
      asked: [underA],
    });
  }),
);

it.live(
  "takes 1000 keys from the API of R2 where it says whether it goes on, and refuses 1001",
  () =>
    Effect.gen(function* () {
      const last = { is_truncated: false, per_page: 1000 };
      const cut = { is_truncated: true, cursor: "more", per_page: 1000 };

      expect(yield* listingOf([bodyOf(fullPage, last)])).toEqual({
        result: Result.succeed({ keys: fullPage, next: Option.none() }),
        asked: [{ per_page: "1000" }],
      });
      expect(yield* listingOf([bodyOf(fullPage, cut), bodyOf(manyKeys.slice(1000), last)])).toEqual(
        {
          result: Result.succeed({
            keys: fullPage,
            next: Option.fromUndefinedOr(fullPage.at(-1)),
          }),
          asked: [{ per_page: "1000" }, { per_page: "1000", cursor: "more" }],
        },
      );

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

it.live("checks a second answer of the API of R2 as it checks the first", () =>
  Effect.gen(function* () {
    const first = envelope({
      result: objects,
      result_info: { is_truncated: true, cursor: "more", per_page: 2 },
    });

    const second = (info?: Schema.Json) =>
      envelope({ result: [{ key: "a/3" }, { key: "a/4" }], result_info: info });

    const asked = [{ per_page: "1000" }, { per_page: "1000", cursor: "more" }];

    const result = Result.succeed({ keys: ["a/1", "a/2", "a/3", "a/4"], next: Option.none() });

    // R2 was seen to end a listing with an answer that has no `result_info`.
    for (const last of [second({ is_truncated: false, per_page: 2 }), second()])
      expect(yield* listingOf([first, last])).toEqual({ result, asked });

    // This one has as many keys as it says it can have.
    expect(yield* listingOf([first, second({ per_page: 2 }), bodyOf([])])).toEqual({
      result,
      asked: [...asked, { per_page: "1000", start_after: "a/4" }],
    });
    expect(yield* listingOf([first, second({ per_page: 1 })])).toMatchObject({
      result: { failure: { operation: "list", reason: "IncompleteListing" } },
      asked,
    });
  }),
);

// An address has no way to write half of a pair, so `URLSearchParams` would send another cursor.
it.live("goes on over the API of R2 with the cursor it was given, or not at all", () =>
  Effect.gen(function* () {
    const listed = (cursor: string) =>
      listingOf([
        `{"success":true,"result":[{"key":"a/1"}],"result_info":{"is_truncated":true,"cursor":"${cursor}"}}`,
        envelope({ result: [{ key: "a/2" }], result_info: { is_truncated: false, per_page: 1 } }),
      ]);

    expect(yield* listed(String.raw`\ud83d\ude00 +&%2F=\ufffd`)).toEqual({
      result: Result.succeed({ keys: ["a/1", "a/2"], next: Option.none() }),
      asked: [{ per_page: "1000" }, { per_page: "1000", cursor: "😀 +&%2F=\ufffd" }],
    });

    for (const cursor of [String.raw`\ud800`, String.raw`more\udc00`])
      expect(yield* listed(cursor)).toMatchObject({
        result: { failure: { operation: "list", reason: "IncompleteListing" } },
        asked: [{ per_page: "1000" }],
      });
  }),
);

// Its schema has the info of a page as optional, and Cloudflare's clients go on by the cursor alone.
it.live.each([
  ...silent,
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
