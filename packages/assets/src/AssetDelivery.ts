import type * as Asset from "./Asset.ts";
import type * as AssetBucket from "./AssetBucket.ts";

import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Result from "effect/Result";

import { checkedKey, parseBase } from "./internal/url.ts";

/** Public URLs for a bucket's objects, such as on a CDN. Only public buckets have them. */
export interface Delivery {
  /**
   * The URL of a key as it is stored. Throws for one no URL can hold: an empty
   * key, or one with `.` or `..` segments, which clients resolve to another
   * path. An asset has no such keys.
   */
  readonly url: (key: string) => string;
}

/** The service a bucket's `Delivery` is provided as. */
export interface DeliveryOf<Self> {
  readonly "~@kutur-kit/assets/AssetDelivery": Self;
}

/** The key a bucket's `Delivery` is provided and required by. */
export const of = <Self, Id extends string>(
  bucket: AssetBucket.Tag<Self, Id>,
): Context.Service<DeliveryOf<Self>, Delivery> =>
  Context.Service<DeliveryOf<Self>, Delivery>(`@kutur-kit/assets/AssetDelivery/${bucket.id}`);

/**
 * Public URLs for a bucket's objects under a base URL, such as a CDN or custom
 * domain in front of the storage: `${baseUrl}/${key}`. Slashes the base URL
 * ends with are left out. Throws for one with credentials, a query or a
 * fragment.
 */
export const layer = <Self, Id extends string>(
  bucket: AssetBucket.Tag<Self, Id>,
  options: { readonly baseUrl: string },
): Layer.Layer<DeliveryOf<Self>> => {
  const { href } = parseBase(options.baseUrl);

  return Layer.succeed(of(bucket), {
    url: (key) => `${href}/${Result.getOrThrow(checkedKey(key))}`,
  });
};

/** The object's public URL. */
export const url = <Type extends Asset.MediaType, K, B>(
  asset: Asset.Asset<string, Type, K, B>,
  key: K,
): Effect.Effect<string, Asset.InvalidKey, DeliveryOf<B>> =>
  Effect.flatMap(asset.storedKey(key), (stored) =>
    of(asset.bucket).useSync((delivery) => delivery.url(stored)),
  );
