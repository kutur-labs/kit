import type * as AssetSigning from "../AssetSigning.ts";
import type { Bucket, BucketCorsRule, PutOptions, R2Object } from "@alchemy.run/cloudflare/R2";
import type { WorkerEnvironment } from "@alchemy.run/cloudflare/Workers";

import { ReadWriteBucket, S3Credentials } from "@alchemy.run/cloudflare/R2";
import * as Credentials from "@distilled.cloud/aws/Credentials";
import { RuntimeContext } from "alchemy";
import * as ByteSize from "effect/ByteSize";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";
import * as Stream from "effect/Stream";

import * as AssetBucket from "../AssetBucket.ts";
import * as AssetSigningModule from "../AssetSigning.ts";
import { concat } from "../internal/bytes.ts";
import * as LocalSigner from "../internal/signer.ts";
import * as SigV4 from "../internal/sigv4.ts";
import { withSpan } from "../internal/span.ts";

/** An R2 bucket resource, or the Effect that declares it. */
export type R2Bucket<R = never> = Bucket | Effect.Effect<Bucket, never, R>;

// Alchemy marks binding methods as callable only while handling a request.
// `Bucket` methods carry no requirements, so the marker is satisfied here,
// as alchemy does where it implements other interfaces. The methods read
// nothing from it, but they fail if called while a Worker is constructed.
const handling = <A, E>(effect: Effect.Effect<A, E, RuntimeContext>): Effect.Effect<A, E> =>
  Effect.provide(effect, RuntimeContext.phantom);

/** The HTTP metadata R2 stores with an object and serves with it. */
type HttpMetadata = Exclude<NonNullable<PutOptions["httpMetadata"]>, Headers>;

const infoOf = (object: R2Object): AssetBucket.Info => ({
  size: ByteSize.bytes(object.size),
  contentType: object.httpMetadata?.contentType ?? "application/octet-stream",
  cacheControl: object.httpMetadata?.cacheControl,
});

/**
 * Backs a bucket with an R2 bucket through alchemy's `ReadWriteBucket`.
 * Provide its implementation for where the app runs: `ReadWriteBucketBinding`
 * in a Worker, `ReadWriteBucketHttp` elsewhere alchemy deploys. Content type
 * and cache control are stored as the object's HTTP metadata, which R2
 * serves on its public domains.
 *
 * Bodies are collected before they are sent, so a failing body sends
 * nothing. Uploads through the app are small by `maxSize`; larger files go
 * to storage directly, through `signing`. `create` needs the Worker binding:
 * `ReadWriteBucketHttp` cannot make a write conditional, so it fails there.
 */
export const layer = <Self, Id extends string, R = never>(
  bucket: AssetBucket.Tag<Self, Id>,
  r2: R2Bucket<R>,
): Layer.Layer<Self, never, ReadWriteBucket | R> =>
  Layer.effect(
    bucket,
    Effect.gen(function* () {
      const client = yield* ReadWriteBucket(r2);

      const call =
        (operation: AssetBucket.AssetBucketError["operation"]) =>
        <A, E>(request: Effect.Effect<A, E, RuntimeContext>) =>
          handling(request).pipe(
            Effect.mapError(AssetBucket.failure(bucket.id, operation)),
            withSpan(bucket.id, operation),
          );

      const metadata = <E>({ contentType, cacheControl }: AssetBucket.PutInput<E>): HttpMetadata =>
        cacheControl === undefined ? { contentType } : { contentType, cacheControl };

      const stored = <E>(
        object: R2Object,
        { contentType, cacheControl }: AssetBucket.PutInput<E>,
      ): AssetBucket.Info => ({ ...infoOf(object), contentType, cacheControl });

      return bucket.of({
        put: (input) =>
          Effect.gen(function* () {
            const bytes = concat(yield* Stream.runCollect(input.body));

            const object = yield* client
              .put(input.key, bytes, { httpMetadata: metadata(input) })
              .pipe(call("put"));

            return stored(object, input);
          }),
        create: (input) =>
          Effect.gen(function* () {
            const bytes = concat(yield* Stream.runCollect(input.body));

            // `ReadWriteBucketHttp` ignores conditions and would replace the
            // object. Only the binding has a native bucket, so requiring it
            // fails there before anything is written.
            yield* handling(client.raw).pipe(
              Effect.catchDefect((defect) =>
                Effect.fail(AssetBucket.failure(bucket.id, "create")(defect)),
              ),
            );

            const object = yield* client
              .put(input.key, bytes, {
                httpMetadata: metadata(input),
                onlyIf: { etagDoesNotMatch: "*" },
              })
              .pipe(call("create"));

            return yield* object === null
              ? Effect.fail(new AssetBucket.ObjectExists({ bucket: bucket.id }))
              : Effect.succeed(stored(object, input));
          }),
        get: (key) =>
          client.get(key).pipe(
            Effect.map((object) =>
              object === null
                ? Option.none()
                : Option.some({
                    info: infoOf(object),
                    body: Stream.mapError(object.body, AssetBucket.failure(bucket.id, "get")),
                  }),
            ),
            call("get"),
          ),
        head: (key) =>
          client.head(key).pipe(
            Effect.map((object) => (object === null ? Option.none() : Option.some(infoOf(object)))),
            call("head"),
          ),
        delete: (key) => client.delete(key).pipe(call("delete")),
      });
    }),
  );

/**
 * Signs URLs for an R2 bucket from a Worker, with the S3 credentials alchemy
 * derives for it: a token scoped to the bucket when deployed, the local S3
 * endpoint under `alchemy dev`. Signed as `S3Assets.signing` signs: uploads
 * are bound to their content type, length and cache control, and write once.
 *
 * Outside a Worker, use `S3Assets.signing` with `S3Assets.r2Endpoint` and
 * the S3 keys of an R2 API token.
 */
export const signing = <Self, Id extends string, R = never>(
  bucket: AssetBucket.Tag<Self, Id>,
  r2: R2Bucket<R>,
): Layer.Layer<AssetSigning.SigningOf<Self>, never, WorkerEnvironment | R> =>
  Layer.effect(
    AssetSigningModule.of(bucket),
    Effect.gen(function* () {
      const bound = handling(yield* S3Credentials(r2, { access: "read-write" }));

      const credentials = Effect.map(bound, ({ accessKeyId, secretAccessKey, region }) =>
        Credentials.fromAwsCredentialIdentity(
          { accessKeyId, secretAccessKey: Redacted.make(secretAccessKey) },
          region,
        ),
      );

      return SigV4.make(
        bucket.id,
        Effect.map(bound, ({ endpoint, bucketName }) => ({
          endpoint,
          bucket: bucketName,
          addressing: "path" as const,
        })),
        credentials,
        LocalSigner.make(credentials),
      );
    }),
  );

/**
 * The CORS rule an R2 bucket needs for browsers on `origins` to upload to it
 * with signed URLs: `PUT` with `AssetSigning.uploadHeaders`.
 *
 * ```ts
 * Cloudflare.R2.Bucket("Uploads", { cors: [AssetsR2.corsRule(["https://app.example.com"])] })
 * ```
 */
export const corsRule = (origins: ReadonlyArray<string>): BucketCorsRule => ({
  allowedMethods: ["PUT"],
  allowedOrigins: [...origins],
  allowedHeaders: [...AssetSigningModule.uploadHeaders],
});
