import type * as AssetSigning from "../AssetSigning.ts";
import type { CredentialsService, SignerService } from "./signer.ts";

import * as Credentials from "@distilled.cloud/aws/Credentials";
import * as Presign from "@distilled.cloud/aws/Presign";
import * as Region from "@distilled.cloud/aws/Region";
import * as Signer from "@distilled.cloud/aws/Signer";
import * as Context from "effect/Context";
import * as DateTime from "effect/DateTime";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";

import * as AssetBucket from "../AssetBucket.ts";
import { type Addressing, bucketUrl } from "./addressing.ts";
import { encodeKey } from "./url.ts";

/** Where signed URLs point. */
export interface Target {
  readonly endpoint: string;
  readonly bucket: string;
  readonly addressing: Addressing;
}

// The longest S3 allows for a presigned URL.
const maxExpiry = Duration.days(7);

/**
 * Signs with SigV4 for the S3 API. The target and the credentials are
 * resolved for each request, so stores that deliver them at runtime, such as
 * alchemy's R2 bindings, can sign too.
 */
export const make = (
  bucketId: string,
  target: Effect.Effect<Target>,
  credentials: CredentialsService,
  signer: SignerService,
): AssetSigning.Signing => {
  const sign = (
    method: "PUT" | "GET",
    key: string,
    expiresIn: Duration.Duration,
    signed: Readonly<Record<string, string>>,
  ) =>
    Effect.gen(function* () {
      const { endpoint, bucket, addressing } = yield* target;
      const base = yield* Effect.fromResult(bucketUrl(endpoint, bucket, addressing));
      const { region } = yield* credentials;
      const now = yield* DateTime.now;
      const seconds = Math.ceil(Duration.toMillis(Duration.min(expiresIn, maxExpiry)) / 1000);

      const url = yield* Presign.presignUrl({
        method,
        url: `${base}/${encodeKey(key)}`,
        service: "s3",
        region,
        expiresIn: seconds,
        headers: signed,
        // The signing time comes from Effect's clock, as the expiry does.
        datetime: DateTime.formatIso(now).replace(/[-:]|\.\d{3}/gu, ""),
      }).pipe(
        Effect.provideContext(
          Context.make(Credentials.Credentials, credentials).pipe(
            Context.add(Region.Region, Effect.succeed(region)),
            Context.add(Signer.Signer, signer),
          ),
        ),
      );

      return {
        method,
        url,
        // Browsers set Content-Length from the body; the rest is sent as given.
        headers: Object.fromEntries(
          Object.entries(signed).filter(([name]) => name !== "content-length"),
        ),
        expiresAt: DateTime.add(now, { seconds }),
      };
    }).pipe(Effect.mapError(AssetBucket.failure(bucketId, "sign")));

  return {
    // Content-Length is signed: without it, the storage accepts any size.
    // `If-None-Match: *` makes the URL write-once: replayed after its
    // upload, even with other bytes of the same length, it is refused.
    signPut: ({ key, contentType, contentLength, cacheControl, expiresIn }) =>
      sign("PUT", key, expiresIn, {
        "content-type": contentType,
        "content-length": String(contentLength),
        "if-none-match": "*",
        // Signed, or browsers' `no-cache` for conditional requests is stored.
        "cache-control": cacheControl,
      }),
    signGet: ({ key, expiresIn }) => sign("GET", key, expiresIn, {}),
  };
};
