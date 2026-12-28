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
// every listing in https://github.com/varveio/swath/pull/703, taken from a bucket on 2026-11-27.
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

// R2 can have a key after longer ones that start with it, and one that is not in NFC far from
// where its bytes are: the sign of kelvin has the bytes of a late key, and is a K in NFC.
it.effect.each(sortings)(
  "leaves out no key between the pages of an R2 bucket that sorts by $sorting",
  (sorting) =>
    Effect.gen(function* () {
      const stored = ["J", "L", "a", "a/1", "a/10", "a/2", "e\u0301", "z", "\u212a"];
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

it.effect.each([
  { answer: "goes on where it was", later: answerOf(["p/b"], "1"), reason: "IncompleteListing" },
  { answer: "has a key again", later: answerOf(["p/a"]), reason: "UnorderedListing" },
  { answer: "has a key without the prefix", later: answerOf(["b"]), reason: "UnexpectedListing" },
])("proves nothing if a later answer of R2 $answer", ({ later, reason }) =>
  Effect.gen(function* () {
    const listing = (second: R2.Objects) =>
      Effect.flatMap(ContractBucket, (bucket) => bucket.list({ prefix: "p/" })).pipe(
        Effect.provide(
          layerOf({
            list: (options) =>
              Effect.succeed(options?.cursor === undefined ? answerOf(["p/a"], "1") : second),
            put: unused,
            delete: unused,
          }),
        ),
      );

    expect((yield* listing(answerOf(["p/b"]))).keys).toEqual(["p/a", "p/b"]);
    expect(yield* Effect.flip(listing(later))).toMatchObject({ operation: "list", reason });
  }),
);
