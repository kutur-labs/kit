import * as R2 from "@alchemy.run/cloudflare/R2";
import { it } from "@effect/vitest";
import { Effect, Layer, Option, Stream } from "effect";
import { expect } from "vitest";

import * as AssetsR2 from "../src/alchemy/r2.ts";
import * as AssetBucket from "../src/AssetBucket.ts";
import { AssetBucketContract } from "../src/testing/index.ts";
import { objectOf } from "./r2-object.ts";

const { ContractBucket } = AssetBucketContract;

const unused = () => Effect.die("unused");

const layerOf = (client: Pick<R2.ReadWriteBucketClient, "list" | "put" | "delete">) =>
  // SAFETY: `ReadWriteBucket` is given its client, so nothing reads the resource.
  AssetsR2.layer(ContractBucket, {} as R2.Bucket).pipe(
    Layer.provide(
      Layer.succeed(R2.ReadWriteBucket, () =>
        Effect.succeed({
          raw: unused(),
          head: unused,
          get: unused,
          createMultipartUpload: unused,
          resumeMultipartUpload: unused,
          ...client,
        }),
      ),
    ),
  );

const answerOf = (keys: ReadonlyArray<string>, cursor?: string): R2.Objects => {
  const page = {
    objects: keys.map((key) => objectOf("", 0, undefined, key)),
    delimitedPrefixes: [],
  };

  return cursor === undefined
    ? { ...page, truncated: false }
    : { ...page, truncated: true, cursor };
};

/** How a bucket of R2 sorts: by a text it has for each key, in an order of texts. */
interface Sorting {
  readonly sorting: string;
  readonly textOf: (key: string) => string;
  readonly compare: (one: string, other: string) => number;
}

const byBytes = (one: string, other: string) =>
  Buffer.compare(Buffer.from(one), Buffer.from(other));

const byUnits = (one: string, other: string) => {
  if (one === other) return 0;

  return one < other ? -1 : 1;
};

// Cloudflare documents no more than that a list is "ordered lexicographically". The second fits
// the listings of one bucket that https://github.com/varveio/swath/pull/703 measured over the S3
// API on 2026-11-27. Which of them a bucket has that the binding lists has not been seen.
const sortings: ReadonlyArray<Sorting> = [
  { sorting: "the bytes of its keys", textOf: (key) => key, compare: byBytes },
  {
    sorting: "the bytes of its keys in NFC with `:7e` after them",
    textOf: (key) => `${key.normalize("NFC")}:7e`,
    compare: byBytes,
  },
  { sorting: "the units of its keys in UTF-16", textOf: (key) => key, compare: byUnits },
];

/** A binding of a bucket that sorts so, and answers with at most so many keys whatever it is asked. */
const bucketOf = ({ textOf, compare }: Sorting, stored: Iterable<string>, most: number) => {
  const keys = new Set(stored);
  let requests = 0;

  const layer = layerOf({
    list: ({ prefix = "", startAfter, cursor, limit = 1000 } = {}) =>
      Effect.sync(() => {
        requests += 1;

        const isAsked = (key: string) =>
          key.normalize("NFC").startsWith(prefix.normalize("NFC")) &&
          (startAfter === undefined ||
            (key !== startAfter && compare(textOf(key), startAfter) > 0));

        const found = [...keys]
          .filter(isAsked)
          .sort((one, other) => compare(textOf(one), textOf(other)));

        const from = Number(cursor ?? 0);
        const until = from + Math.min(limit, most);

        return answerOf(found.slice(from, until), until < found.length ? String(until) : undefined);
      }),
    put: (key: string) =>
      Effect.sync(() => {
        keys.add(key);

        return objectOf("", 0, undefined, key);
      }),
    delete: (key) =>
      Effect.sync(() => {
        for (const one of [key].flat()) keys.delete(one);
      }),
  });

  return { layer, requests: () => requests };
};

const contract = Option.getOrThrow(
  Option.fromUndefinedOr(
    AssetBucketContract.cases.find(({ name }) => name.startsWith("lists its keys")),
  ),
);

it.effect.each(sortings.flatMap((sorting) => [1000, 3].map((most) => ({ ...sorting, most }))))(
  "an R2 bucket that sorts by $sorting and answers with $most keys at most keeps the contract",
  ({ most, ...sorting }) => contract.run.pipe(Effect.provide(bucketOf(sorting, [], most).layer)),
);

/** All keys of a bucket of R2, a page of `limit` at a time. */
const keysOf = (limit: number) => Stream.runCollect(AssetBucket.keys(ContractBucket, { limit }));

// The second order has a key after longer ones that start with it, and one that is not in NFC far
// from where its bytes are: the sign of kelvin has the bytes of a late key, and is a K in NFC. The
// third has the last key here, which takes two units, before the one that its bytes come after.
it.effect.each(sortings)(
  "leaves out no key between the pages of an R2 bucket that sorts by $sorting",
  (sorting) =>
    Effect.gen(function* () {
      const stored = [
        "J",
        "L",
        "a",
        "a/1",
        "a/10",
        "a/2",
        "e\u0301",
        "z",
        "\u212a",
        "\ue000",
        "\u{10000}",
      ];

      const { layer } = bucketOf(sorting, stored, 1000);

      for (const limit of [1, 2, 4, 1000])
        expect(yield* Effect.provide(keysOf(limit), layer)).toEqual(stored);
    }),
);

it.effect("asks R2 for all keys under the prefix for each page", () =>
  Effect.gen(function* () {
    const stored = ["a", "b", "c", "d", "e"];

    for (const sorting of sortings) {
      const { layer, requests } = bucketOf(sorting, stored, 3);

      expect(yield* Effect.provide(keysOf(2), layer)).toEqual(stored);
      // Two answers for each of three pages.
      expect(requests()).toBe(6);
    }
  }),
);

/** What a bucket lists under `p/` where R2 gives these answers, one for each request. */
const listingOf = (answers: ReadonlyArray<R2.Objects>, options?: AssetBucket.ListOptions) => {
  const left = answers.values();

  return ContractBucket.use((bucket) => bucket.list({ prefix: "p/", ...options })).pipe(
    Effect.provide(
      layerOf({
        // One more than there are would go on for ever.
        list: () =>
          Effect.suspend(() => {
            const { value } = left.next();

            return value === undefined
              ? Effect.die("asked after the last answer")
              : Effect.succeed(value);
          }),
        put: unused,
        delete: unused,
      }),
    ),
  );
};

/** As many keys, in the order of a listing. */
const manyKeys = (count: number) => Array.from({ length: count }, (_, index) => `p/${1e4 + index}`);

it.effect.each([
  { answer: "goes on where it was", later: [answerOf(["p/b"], "1")], reason: "IncompleteListing" },
  {
    answer: "goes on where it was two answers ago",
    later: [answerOf(["p/b"], "2"), answerOf(["p/c"], "1")],
    reason: "IncompleteListing",
  },
  { answer: "has a key again", later: [answerOf(["p/a"])], reason: "UnorderedListing" },
  { answer: "has a key without the prefix", later: [answerOf(["b"])], reason: "UnexpectedListing" },
  {
    answer: "has more keys than R2 can list at once",
    later: [answerOf(manyKeys(1001))],
    reason: "UnexpectedListing",
  },
])("proves nothing if a later answer of R2 $answer", ({ later, reason }) =>
  Effect.gen(function* () {
    const first = answerOf(["p/a"], "1");

    expect((yield* listingOf([first, answerOf(["p/b"])])).keys).toEqual(["p/a", "p/b"]);
    expect(yield* Effect.flip(listingOf([first, ...later]))).toMatchObject({
      operation: "list",
      reason,
    });
  }),
);

it.effect("asks R2 for no page after a cursor with half of a surrogate pair", () =>
  Effect.gen(function* () {
    expect(yield* listingOf([answerOf(["p/a"], "\ud83d\ude00"), answerOf(["p/b"])])).toEqual({
      keys: ["p/a", "p/b"],
      next: Option.none(),
    });

    // There is no second answer, so a second request would fail for another reason.
    for (const cursor of ["\ud800", "more\udc00"])
      expect(yield* Effect.flip(listingOf([answerOf(["p/a"], cursor)]))).toMatchObject({
        operation: "list",
        reason: "IncompleteListing",
      });
  }),
);

it.effect("takes 1000 keys from one answer of R2, and refuses 1001 for a page of any size", () =>
  Effect.gen(function* () {
    const keys = manyKeys(1001);
    const most = keys.slice(0, 1000);

    expect(yield* listingOf([answerOf(most)])).toEqual({ keys: most, next: Option.none() });
    expect(yield* listingOf([answerOf(most, "1"), answerOf(keys.slice(1000))])).toEqual({
      keys: most,
      next: Option.fromUndefinedOr(most.at(-1)),
    });

    for (const limit of [1, 1000])
      expect(yield* Effect.flip(listingOf([answerOf(keys)], { limit }))).toMatchObject({
        reason: "UnexpectedListing",
      });
  }),
);

it.effect.each([
  { place: "in two answers", limit: 1, answers: [answerOf(["p/a"], "1"), answerOf(["p/a"])] },
  { place: "in one answer", limit: 1, answers: [answerOf(["p/a", "p/a"])] },
  {
    place: "before another key",
    limit: 2,
    answers: [answerOf(["p/b", "p/c"], "1"), answerOf(["p/a", "p/b"])],
  },
])("names no next page after a last key that R2 has twice $place", ({ limit, answers }) =>
  Effect.gen(function* () {
    expect(yield* Effect.flip(listingOf(answers, { limit }))).toMatchObject({
      operation: "list",
      reason: "UnorderedListing",
    });
  }),
);

it.effect("refuses a key that R2 has twice in the page it belongs to, and in no other", () =>
  Effect.gen(function* () {
    const answers = [answerOf(["p/a", "p/b", "p/b", "p/c"])];

    expect(yield* listingOf(answers, { limit: 1 })).toEqual({
      keys: ["p/a"],
      next: Option.some("p/a"),
    });
    expect(yield* Effect.flip(listingOf(answers, { limit: 1, after: "p/a" }))).toMatchObject({
      reason: "UnorderedListing",
    });
    expect(yield* listingOf(answers, { limit: 1, after: "p/b" })).toEqual({
      keys: ["p/c"],
      next: Option.none(),
    });
  }),
);

const [decomposed, composed] = ["e\u0301", "\u00e9"];

// The bucket of https://github.com/varveio/swath/pull/703 has a key in another spelling under the
// prefix. The first page here begins after that key in the order of R2, and before it in bytes.
it.effect("lists the keys with the prefix as it is spelled, where R2 has others under it", () =>
  Effect.gen(function* () {
    const stored = [`${decomposed}x`, `${composed}y`];

    for (const sorting of sortings) {
      const { layer } = bucketOf(sorting, stored, 1000);

      for (const { options, keys } of [
        { options: { prefix: composed, after: `${composed}xz` }, keys: [`${composed}y`] },
        { options: { prefix: composed }, keys: [`${composed}y`] },
        { options: { prefix: decomposed }, keys: [`${decomposed}x`] },
        { options: {}, keys: stored },
      ])
        expect(
          yield* ContractBucket.use((bucket) => bucket.list(options)).pipe(Effect.provide(layer)),
        ).toEqual({ keys, next: Option.none() });
    }
  }),
);

it.effect("counts no key that R2 has under another spelling of the prefix", () =>
  Effect.gen(function* () {
    const other = `${decomposed}x`;
    const own = [`${composed}y`, `${composed}z`];
    const answers = [answerOf([other, other], "1"), answerOf([...own, other])];

    expect(yield* listingOf(answers, { prefix: composed, limit: 1 })).toEqual({
      keys: own.slice(0, 1),
      next: Option.some(`${composed}y`),
    });
    expect(yield* listingOf(answers, { prefix: composed, limit: 2 })).toEqual({
      keys: own,
      next: Option.none(),
    });
  }),
);

// A bucket that Cloudflare set to keep keys as bytes has the first under `e`. The last is one
// letter with two marks in NFC, which begins with no spelling of the prefix.
it.effect("refuses a key that begins with the prefix in no spelling", () =>
  Effect.gen(function* () {
    expect(yield* listingOf([answerOf([`${decomposed}x`])], { prefix: "e" })).toEqual({
      keys: [`${decomposed}x`],
      next: Option.none(),
    });

    for (const { prefix, key } of [
      { prefix: composed, key: "ex" },
      { prefix: composed, key: "\u0113x" },
      { prefix: decomposed, key: `${composed}\u0323x` },
    ])
      expect(yield* Effect.flip(listingOf([answerOf([key])], { prefix }))).toMatchObject({
        operation: "list",
        reason: "UnexpectedListing",
      });
  }),
);
