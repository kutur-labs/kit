import type * as AssetBucket from "../AssetBucket.ts";

import * as Effect from "effect/Effect";

/**
 * Records a storage call as one span without the object's key. The clients
 * underneath record the key and the URL in spans of their own, so theirs are
 * turned off for the call.
 */
export const withSpan =
  (
    bucket: string,
    operation: AssetBucket.AssetBucketError["operation"],
    attributes?: Readonly<Record<string, string>>,
  ) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>) =>
    effect.pipe(
      Effect.withTracerEnabled(false),
      Effect.withSpan(`AssetBucket.${operation}`, {
        kind: "client",
        attributes: { "asset.bucket": bucket, ...attributes },
      }),
    );
