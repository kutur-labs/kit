import type * as AssetSigning from "./AssetSigning.ts";
import type * as Credentials from "@distilled.cloud/aws/Credentials";

import * as Endpoint from "@distilled.cloud/aws/Endpoint";
import * as Retry from "@distilled.cloud/aws/Retry";
import * as S3 from "@distilled.cloud/aws/s3";
import * as ByteSize from "effect/ByteSize";
import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Stream from "effect/Stream";

import * as AssetBucket from "./AssetBucket.ts";
import * as AssetSigningModule from "./AssetSigning.ts";
import { access, awsEndpoint, servicesOf } from "./internal/access.ts";
import { type Addressing, addressOf, readdress } from "./internal/addressing.ts";
import { concat } from "./internal/bytes.ts";
import { refuseRedirects } from "./internal/redirects.ts";
import * as SigV4 from "./internal/sigv4.ts";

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

/**
 * Runs requests of the S3 client. What it reads from the context is taken
 * when the layer is built, so a caller's credentials or endpoint for another
 * store never reach this bucket, and nothing else is, so a call keeps its
 * caller's other services.
 */
const client = ({ bucket, addressing }: Options) =>
  Effect.gen(function* () {
    const resolve = yield* access;

    const http = refuseRedirects(
      yield* HttpClient.HttpClient,
      Option.getOrUndefined(yield* Effect.serviceOption(FetchHttpClient.RequestInit)),
    ).pipe(
      // `fetch` asks for compressed responses and decodes them, which leaves a
      // body of another size than the storage reports.
      HttpClient.mapRequest(HttpClientRequest.setHeader("accept-encoding", "identity")),
    );

    const retry = yield* Effect.serviceOption(Retry.Retry);

    const configured = Option.getOrElse(
      yield* Effect.serviceOption(Endpoint.Endpoint),
      () => Effect.undefined,
    );

    return Effect.fnUntraced(function* <A, E>(request: Effect.Effect<A, E, Requirements>) {
      const resolved = yield* resolve;
      // Only an endpoint that is not set is AWS's. An empty one is refused.
      const endpoint = (yield* configured) ?? (yield* awsEndpoint(resolved));
      const address = yield* Effect.fromResult(addressOf(endpoint, bucket, addressing));

      // The client puts the bucket in the path under an `Endpoint`, and has
      // no option for the host, so the URL is changed at its last step
      // before the request: signing it.
      const sign = (unsigned: Parameters<typeof resolved.signer.sign>[0]) =>
        Effect.flatMap(Effect.fromResult(readdress(address, unsigned.url)), (url) =>
          resolved.signer.sign({ ...unsigned, url }),
        );

      const access = yield* Effect.fromResult(servicesOf({ ...resolved, signer: { sign } }));

      const services = access.pipe(
        Context.add(HttpClient.HttpClient, http),
        Context.add(Endpoint.Endpoint, Effect.succeed(address.endpoint)),
      );

      return yield* Effect.updateContext(request, (caller: Context.Context<never>) =>
        // Left out where the layer had none, or the caller's would be used.
        caller.pipe(Context.merge(services), Context.addOrOmit(Retry.Retry, retry)),
      );
    });
  });

const methods = {
  put: "PutObject",
  create: "PutObject",
  get: "GetObject",
  head: "HeadObject",
  delete: "DeleteObject",
};

const infoOf = (object: S3.GetObjectOutput | S3.HeadObjectOutput): AssetBucket.Info => ({
  size: ByteSize.bytes(object.ContentLength ?? 0),
  contentType: object.ContentType ?? "application/octet-stream",
  cacheControl: object.CacheControl,
});

/**
 * Backs a bucket with S3 or a store with its API, such as R2 or RustFS,
 * through `@distilled.cloud/aws`. Provide its `Credentials` and an
 * `HttpClient`, and an `Endpoint` for stores other than AWS. The layer also
 * takes its `Region`, `Retry` and `Signer`, and the `RequestInit` of
 * `FetchHttpClient`, where they are provided. It follows no redirect.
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
      const send = yield* client(options);
      const Bucket = options.bucket;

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

      return AssetBucket.make(
        bucket,
        {
          put: ({ body, ...input }) =>
            Effect.gen(function* () {
              const bytes = concat(yield* Stream.runCollect(body));

              yield* send(S3.putObject(requestOf(input, bytes)));

              return stored(input, bytes);
            }),
          create: ({ body, cacheControl = "no-cache", ...rest }) =>
            Effect.gen(function* () {
              // `fetch` adds `no-cache` to conditional requests without a cache
              // control, and S3 stores it. Sent and returned as the default, it
              // is the same with every HTTP client.
              const input = { ...rest, cacheControl };
              const bytes = concat(yield* Stream.runCollect(body));

              return yield* S3.putObject({ ...requestOf(input, bytes), IfNoneMatch: "*" }).pipe(
                Effect.as(Option.some(stored(input, bytes))),
                Effect.catchTag("PreconditionFailed", () => Effect.succeedNone),
                send,
              );
            }),
          get: (key) =>
            S3.getObject({ Bucket, Key: key }).pipe(
              Effect.map((object) =>
                Option.some({ info: infoOf(object), body: object.Body ?? Stream.empty }),
              ),
              Effect.catchTag("NoSuchKey", () => Effect.succeedNone),
              send,
            ),
          head: (key) =>
            S3.headObject({ Bucket, Key: key }).pipe(
              Effect.map((object) => Option.some(infoOf(object))),
              Effect.catchTag("NotFound", () => Effect.succeedNone),
              send,
            ),
          delete: (key) => S3.deleteObject({ Bucket, Key: key }).pipe(Effect.asVoid, send),
        },
        {
          kind: "client",
          attributes: (operation) => ({
            "rpc.system.name": "aws-api",
            "rpc.method": `S3/${methods[operation]}`,
            "aws.s3.bucket": Bucket,
          }),
        },
      );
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
    Effect.map(access, (resolve) =>
      AssetSigningModule.make(
        bucket,
        SigV4.make(Effect.map(resolve, (resolved) => ({ ...resolved, ...options }))),
      ),
    ),
  );

/**
 * R2's S3 endpoint for an account, for `signing` and an S3 `Endpoint`.
 * Requests to it are signed for the region `auto`, with `path` addressing.
 * Throws for an account id that is not one part of a host name.
 */
export const r2Endpoint = (accountId: string, jurisdiction?: "eu" | "fedramp") => {
  if (!/^[\da-z]+$/iu.test(accountId))
    throw new Error("An R2 account id is made of letters and digits");

  return `https://${accountId}.${jurisdiction === undefined ? "" : `${jurisdiction}.`}r2.cloudflarestorage.com`;
};
