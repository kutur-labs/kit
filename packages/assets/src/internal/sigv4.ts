import type * as AssetSigning from "../AssetSigning.ts";

import * as Presign from "@distilled.cloud/aws/Presign";
import * as DateTime from "effect/DateTime";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";

import { type Access, servicesOf } from "./access.ts";
import { type Addressing, addressOf } from "./addressing.ts";
import { objectUrl } from "./url.ts";

/** Where signed URLs point, and whom they are signed for. */
export interface Target extends Access {
  readonly endpoint: string;
  readonly bucket: string;
  readonly addressing: Addressing;
}

// The longest S3 allows for a presigned URL.
const maxExpiry = Duration.days(7);

/**
 * Signs with SigV4 for the S3 API. The target is resolved once for each
 * request, so stores that deliver it at runtime, such as alchemy's R2
 * bindings, can sign too.
 */
export const make = <E>(target: Effect.Effect<Target, E>) => {
  const sign = Effect.fnUntraced(function* (
    method: "PUT" | "GET",
    key: string,
    expiresIn: Duration.Duration,
    signed: Readonly<Record<string, string>>,
  ) {
    const { endpoint, bucket, addressing, ...access } = yield* target;
    const { objects } = yield* Effect.fromResult(addressOf(endpoint, bucket, addressing));
    const unsigned = yield* Effect.fromResult(objectUrl(objects, key));
    const services = yield* Effect.fromResult(servicesOf(access));
    const now = yield* DateTime.now;
    const seconds = Math.ceil(Duration.toMillis(Duration.min(expiresIn, maxExpiry)) / 1000);

    const url = yield* Presign.presignUrl({
      method,
      url: unsigned,
      service: "s3",
      region: access.region,
      expiresIn: seconds,
      headers: signed,
      // The signing time comes from Effect's clock, as the expiry does.
      datetime: DateTime.formatIso(now).replace(/[-:]|\.\d{3}/gu, ""),
    }).pipe(Effect.provideContext(services));

    return {
      method,
      url,
      // Browsers set Content-Length from the body; the rest is sent as given.
      headers: Object.fromEntries(
        Object.entries(signed).filter(([name]) => name !== "content-length"),
      ),
      expiresAt: DateTime.add(now, { seconds }),
    };
  });

  return {
    // Content-Length is signed: without it, the storage accepts any size.
    // `If-None-Match: *` makes the URL write-once: replayed after its
    // upload, even with other bytes of the same length, it is refused.
    signPut: ({
      key,
      contentType,
      contentLength,
      cacheControl,
      expiresIn,
    }: AssetSigning.SignPutInput) =>
      sign("PUT", key, expiresIn, {
        "content-type": contentType,
        "content-length": String(contentLength),
        "if-none-match": "*",
        // Signed, or browsers' `no-cache` for conditional requests is stored.
        "cache-control": cacheControl,
      }),
    signGet: ({ key, expiresIn }: AssetSigning.SignGetInput) => sign("GET", key, expiresIn, {}),
  };
};
