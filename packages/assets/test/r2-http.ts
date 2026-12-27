import { authorizeWith } from "@alchemy.run/cloudflare/HttpClientUtils";
import * as R2 from "@alchemy.run/cloudflare/R2";
import { Effect, Layer, Redacted } from "effect";

import * as AssetsR2 from "../src/alchemy/r2.ts";
import * as AssetBucket from "../src/AssetBucket.ts";

export class Private extends AssetBucket.Service<Private>()("private") {}

/** The client `ReadWriteBucketHttp` makes, which has a fetch client of its own. */
export const r2ClientOf = (
  token: Redacted.Redacted<string>,
  accountId: string,
  bucketName: string,
) =>
  R2.makeReadWriteR2HttpClient(
    {
      authorize: authorizeWith({ value: Effect.succeed(token) }),
      accountId: Effect.succeed(accountId),
    },
    Effect.succeed(bucketName),
    Effect.succeed("default"),
  );

export const r2Client = r2ClientOf(Redacted.make("token"), "account", "avatars");

/** A bucket over a client of alchemy. */
export const bucketOver = (client: R2.ReadWriteBucketClient) =>
  Effect.provide(
    Private.use(Effect.succeed),
    // SAFETY: `ReadWriteBucket` is given its client, so nothing reads the resource.
    AssetsR2.layer(Private, {} as R2.Bucket).pipe(
      Layer.provide(Layer.succeed(R2.ReadWriteBucket, () => Effect.succeed(client))),
    ),
  );

/** One that asks the API of R2 with the `fetch` in its context. */
export const r2 = bucketOver(r2Client);
