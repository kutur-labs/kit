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

it.effect("paginates R2 in one request per page using R2's opaque cursor", () =>
  Effect.gen(function* () {
    const stored = ["a", "b", "c", "d", "e"];
    const asked: Array<R2.ListOptions | undefined> = [];

    const layer = layerOf({
      list: (options) =>
        Effect.sync(() => {
          asked.push(options);
          const from = Number(options?.cursor ?? 0);
          const until = from + (options?.limit ?? 1000);

          return answerOf(
            stored.slice(from, until),
            until < stored.length ? String(until) : undefined,
          );
        }),
      put: unused,
      delete: unused,
    });

    const keys = yield* Stream.runCollect(AssetBucket.keys(ContractBucket, { limit: 2 })).pipe(
      Effect.provide(layer),
    );

    expect(keys).toEqual(stored);
    // Exactly one R2 list call per page, never re-reading the prefix.
    expect(asked).toEqual([{ limit: 2 }, { limit: 2, cursor: "2" }, { limit: 2, cursor: "4" }]);
  }),
);

it.effect("refuses malformed R2 binding listing answers", () =>
  Effect.gen(function* () {
    const listingOf = (objects: R2.Objects, options?: AssetBucket.ListOptions) =>
      ContractBucket.use((bucket) => bucket.list({ prefix: "p/", ...options })).pipe(
        Effect.provide(
          layerOf({
            list: () => Effect.succeed(objects),
            put: unused,
            delete: unused,
          }),
        ),
      );

    expect(yield* listingOf(answerOf(["p/a"], "\ud83d\ude00"))).toEqual({
      keys: ["p/a"],
      next: Option.some("\ud83d\ude00"),
    });

    for (const [bad, reason] of [
      [answerOf(["p/a"], "\ud800"), "IncompleteListing"],
      [answerOf(["p/a"], ""), "IncompleteListing"],
      [answerOf(["b"]), "UnexpectedListing"],
      [answerOf(Array.from({ length: 3 }, (_, index) => `p/${index}`)), "UnexpectedListing"],
    ] as const)
      expect(yield* Effect.flip(listingOf(bad, { limit: 2 }))).toMatchObject({
        operation: "list",
        reason,
      });
  }),
);
