import type * as AssetSigning from "./AssetSigning.ts";

import * as Credentials from "@distilled.cloud/aws/Credentials";
import * as Endpoint from "@distilled.cloud/aws/Endpoint";
import * as Region from "@distilled.cloud/aws/Region";
import * as Retry from "@distilled.cloud/aws/Retry";
import * as S3 from "@distilled.cloud/aws/s3";
import * as Signer from "@distilled.cloud/aws/Signer";
import * as ByteSize from "effect/ByteSize";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as HttpClient from "effect/http/HttpClient";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Stream from "effect/Stream";

import * as AssetBucket from "./AssetBucket.ts";
import * as AssetSigningModule from "./AssetSigning.ts";
import { type Addressing, bucketUrl, toPathStyle, trimEndpoint } from "./internal/addressing.ts";
import { concat } from "./internal/bytes.ts";
import * as LocalSigner from "./internal/signer.ts";
import * as SigV4 from "./internal/sigv4.ts";
import { withSpan } from "./internal/span.ts";

export type { Addressing } from "./internal/addressing.ts";

export interface Options {
  /** The bucket's name in the storage. */
  readonly bucket: string;
  /**
   * Where requests name the bucket: `path` for `https://host/bucket/key`,
   * `virtual-hosted` for `https://bucket.host/key`. AWS recommends
   * `virtual-hosted` and Tigris needs it for newer buckets; R2 and servers
   * reached by one host name or an IP address, such as a local RustFS, take
   * `path`. There is no default: a store that expects the other reports
   * something else, such as a missing bucket.
   */
  readonly addressing: Addressing;
}

export interface SigningOptions extends Options {
  /**
   * Where clients reach the storage, without the bucket, such as
   * `https://t3.storage.dev` or `http://localhost:9000`.
   */
  readonly endpoint: string;
}

type Requirements = Credentials.Credentials | HttpClient.HttpClient;

/** The signer that is provided, or one with the credentials. */
const signerFor = (credentials: LocalSigner.CredentialsService) =>
  Effect.map(
    Effect.serviceOption(Signer.Signer),
    Option.match({
      onNone: () => LocalSigner.make(credentials),
      onSome: LocalSigner.typed,
    }),
  );

/**
 * What the S3 client reads from the context of a call. All of it is taken
 * when the layer is built, so a caller's credentials or endpoint for another
 * store never reach this bucket, and nothing else is, so a call keeps its
 * caller's span, logger and other services.
 */
const services = ({ bucket, addressing }: Options) =>
  Effect.gen(function* () {
    const credentials = yield* Credentials.Credentials;
    const region = yield* Effect.serviceOption(Region.Region);
    const signer = yield* signerFor(credentials);
    const configured = yield* Effect.serviceOption(Endpoint.Endpoint);

    const endpoint = Effect.map(
      Option.getOrElse(configured, () => Effect.undefined),
      (url) => (url === undefined || url === "" ? undefined : trimEndpoint(url)),
    );

    // The client puts the bucket in the path under an `Endpoint`, and where
    // AWS's rules say without one. It has no option for either, so the URL is
    // changed at its last step before the request: signing it.
    const address = (url: string) =>
      Effect.flatMap(endpoint, (base) => {
        if (base === undefined)
          return Effect.succeed(addressing === "path" ? toPathStyle(url, bucket) : url);

        return Effect.map(
          Effect.fromResult(bucketUrl(base, bucket, addressing)),
          (addressed) => `${addressed}${url.slice(`${base}/${bucket}`.length)}`,
        );
      });

    return Context.make(Credentials.Credentials, credentials).pipe(
      Context.add(HttpClient.HttpClient, yield* HttpClient.HttpClient),
      Context.add(Endpoint.Endpoint, endpoint),
      Context.add(
        Region.Region,
        Option.getOrElse(region, () => Effect.map(credentials, (resolved) => resolved.region)),
      ),
      Context.add(Signer.Signer, {
        sign: (request) =>
          Effect.flatMap(address(request.url), (url) => signer.sign({ ...request, url })),
      }),
      Context.addOrOmit(Retry.Retry, yield* Effect.serviceOption(Retry.Retry)),
    );
  });

const infoOf = (object: S3.GetObjectOutput | S3.HeadObjectOutput): AssetBucket.Info => ({
  size: ByteSize.bytes(object.ContentLength ?? 0),
  contentType: object.ContentType ?? "application/octet-stream",
  cacheControl: object.CacheControl,
});

/**
 * Backs a bucket with S3 or a store with its API, such as R2 or RustFS,
 * through `@distilled.cloud/aws`. Provide its `Credentials` and an
 * `HttpClient`, and an `Endpoint` for stores other than AWS. The layer also
 * takes its `Region`, `Retry` and `Signer` where they are provided.
 *
 * Bodies are collected before they are sent, so a failing body sends nothing.
 * Uploads through the app are small by `maxSize`; larger files go to storage
 * directly, through `signing`.
 */
export const layer = <Self, Id extends string>(
  bucket: AssetBucket.Tag<Self, Id>,
  options: Options,
): Layer.Layer<Self, never, Requirements> =>
  Layer.effect(
    bucket,
    Effect.gen(function* () {
      const context = yield* services(options);
      const Bucket = options.bucket;

      const call =
        (operation: AssetBucket.AssetBucketError["operation"], method: string) =>
        <A, E>(request: Effect.Effect<A, E, Requirements>) =>
          request.pipe(
            Effect.provideContext(context),
            Effect.mapError(AssetBucket.failure(bucket.id, operation)),
            withSpan(bucket.id, operation, {
              "rpc.system.name": "aws-api",
              "rpc.method": `S3/${method}`,
              "aws.s3.bucket": Bucket,
            }),
          );

      const requestOf = (
        { key, contentType, cacheControl }: Omit<AssetBucket.PutInput<never>, "body">,
        bytes: Uint8Array,
      ) => {
        const request: S3.PutObjectRequest = {
          Bucket,
          Key: key,
          Body: bytes,
          ContentType: contentType,
        };

        if (cacheControl !== undefined) request.CacheControl = cacheControl;

        return request;
      };

      const stored = (
        { contentType, cacheControl }: Omit<AssetBucket.PutInput<never>, "body">,
        bytes: Uint8Array,
      ): AssetBucket.Info => ({ size: ByteSize.bytes(bytes.length), contentType, cacheControl });

      return bucket.of({
        put: ({ body, ...input }) =>
          Effect.gen(function* () {
            const bytes = concat(yield* Stream.runCollect(body));

            yield* call("put", "PutObject")(S3.putObject(requestOf(input, bytes)));

            return stored(input, bytes);
          }),
        create: ({ body, cacheControl = "no-cache", ...rest }) =>
          Effect.gen(function* () {
            // `fetch` adds `no-cache` to conditional requests without a cache
            // control, and S3 stores it. Sent and returned as the default, it
            // is the same with every HTTP client.
            const input = { ...rest, cacheControl };
            const bytes = concat(yield* Stream.runCollect(body));

            const created = yield* S3.putObject({
              ...requestOf(input, bytes),
              IfNoneMatch: "*",
            }).pipe(
              Effect.as(true),
              Effect.catchTag("PreconditionFailed", () => Effect.succeed(false)),
              call("create", "PutObject"),
            );

            return yield* created
              ? Effect.succeed(stored(input, bytes))
              : Effect.fail(new AssetBucket.ObjectExists({ bucket: bucket.id }));
          }),
        get: (key) =>
          S3.getObject({ Bucket, Key: key }).pipe(
            Effect.map((object) =>
              Option.some({
                info: infoOf(object),
                body:
                  object.Body === undefined
                    ? Stream.empty
                    : Stream.mapError(object.Body, AssetBucket.failure(bucket.id, "get")),
              }),
            ),
            Effect.catchTag("NoSuchKey", () => Effect.succeedNone),
            call("get", "GetObject"),
          ),
        head: (key) =>
          S3.headObject({ Bucket, Key: key }).pipe(
            Effect.map((object) => Option.some(infoOf(object))),
            Effect.catchTag("NotFound", () => Effect.succeedNone),
            call("head", "HeadObject"),
          ),
        delete: (key) =>
          S3.deleteObject({ Bucket, Key: key }).pipe(Effect.asVoid, call("delete", "DeleteObject")),
      });
    }),
  );

/**
 * Signs URLs for a bucket with SigV4, for clients to upload to and download
 * from the storage directly. Uploads are signed with their content type and
 * length, the cache control to store, and to create an object only, which
 * the storage enforces.
 */
export const signing = <Self, Id extends string>(
  bucket: AssetBucket.Tag<Self, Id>,
  options: SigningOptions,
): Layer.Layer<AssetSigning.SigningOf<Self>, never, Credentials.Credentials> =>
  Layer.effect(
    AssetSigningModule.of(bucket),
    Effect.gen(function* () {
      const credentials = yield* Credentials.Credentials;
      const signer = yield* signerFor(credentials);

      return SigV4.make(bucket.id, Effect.succeed(options), credentials, signer);
    }),
  );

/**
 * R2's S3 endpoint for an account, for `signing` and an S3 `Endpoint`.
 * Requests to it are signed for the region `auto`, with `path` addressing.
 */
export const r2Endpoint = (accountId: string, jurisdiction?: "eu" | "fedramp") =>
  `https://${accountId}.${jurisdiction === undefined ? "" : `${jurisdiction}.`}r2.cloudflarestorage.com`;
