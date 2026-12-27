import type * as Asset from "./Asset.ts";

import * as ByteSize from "effect/ByteSize";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Stream from "effect/Stream";

import * as AssetBucket from "./AssetBucket.ts";
import { concat } from "./internal/bytes.ts";
import { listedFrom } from "./internal/listing.ts";
import { readablePart } from "./internal/range.ts";

interface Entry {
  readonly info: AssetBucket.Info;
  readonly bytes: Uint8Array;
}

/**
 * Backs a bucket with memory for the lifetime of the layer. Bodies are copied
 * in and out, so callers cannot change stored bytes.
 */
export const layer = <Self, Id extends string>(
  bucket: AssetBucket.Tag<Self, Id>,
): Layer.Layer<Self> =>
  Layer.sync(bucket, () => {
    const objects = new Map<string, Entry>();

    const collect = <E>({ contentType, cacheControl, body }: AssetBucket.PutInput<E>) =>
      Effect.map(Stream.runCollect(body), (chunks): Entry => {
        const bytes = concat(chunks);

        return { info: { size: ByteSize.bytes(bytes.length), contentType, cacheControl }, bytes };
      });

    return AssetBucket.make(bucket, {
      put: (input) =>
        Effect.map(collect(input), (entry) => {
          objects.set(input.key, entry);

          return entry.info;
        }),
      create: (input) =>
        Effect.map(collect(input), (entry) => {
          if (objects.has(input.key)) return Option.none();

          objects.set(input.key, entry);

          return Option.some(entry.info);
        }),
      get: (key, range) =>
        Effect.sync(() =>
          Option.map(Option.fromUndefinedOr(objects.get(key)), ({ info, bytes }) => {
            const part = readablePart(range, info.size);

            return {
              info,
              range: part,
              body: Stream.sync(() =>
                part === undefined
                  ? bytes.slice()
                  : bytes.slice(Number(part.offset), Number(part.offset + part.length)),
              ),
            };
          }),
        ),
      head: (key) =>
        Effect.sync(() => Option.map(Option.fromUndefinedOr(objects.get(key)), ({ info }) => info)),
      delete: (key) =>
        Effect.sync(() => {
          objects.delete(key);
        }),
      list: (request) => Effect.sync(() => listedFrom(objects.keys(), request)),
    });
  });

/** Backs the buckets of the given assets with memory, one store per bucket. */
export const toLayer = <const Assets extends ReadonlyArray<Asset.Any>>(
  assets: Assets,
): Layer.Layer<Asset.BucketOf<Assets[number]>> => {
  // SAFETY: asset buckets are tags from AssetBucket.Service.
  const buckets = new Set(assets.map((asset) => asset.bucket as AssetBucket.Tag<unknown>));

  const merged = [...buckets].reduce<Layer.Layer<never>>(
    (layers, bucket) => Layer.merge(layers, layer(bucket)),
    Layer.empty,
  );

  // SAFETY: the merged layers provide exactly the buckets of the listed assets.
  return merged as Layer.Layer<Asset.BucketOf<Assets[number]>>;
};
