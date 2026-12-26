import type * as AssetSigning from "./AssetSigning.ts";

import * as Credentials from "@distilled.cloud/aws/Credentials";
import * as S3 from "@distilled.cloud/aws/s3";
import * as Signer from "@distilled.cloud/aws/Signer";
import * as ByteSize from "effect/ByteSize";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import * as Stream from "effect/Stream";

import * as AssetBucket from "./AssetBucket.ts";
import * as AssetSigningModule from "./AssetSigning.ts";
import { access } from "./internal/access.ts";
import { type Addressing, addressOf, moveToHost } from "./internal/addressing.ts";
import { cancel, concat } from "./internal/bytes.ts";
import { client, type Requirements } from "./internal/client.ts";
import { isInParts, putInParts } from "./internal/multipart.ts";
import { parseContentRange, rangeHeader, UnexpectedRange, unsatisfied } from "./internal/range.ts";
import * as LocalSigner from "./internal/signer.ts";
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

/**
 * What S3 answers a conditional write with, and 409, where another request
 * changed the key meanwhile, such as a deletion. Whether the key holds an object
 * is open then, and the body has to be sent again to find out. The S3 client
 * does so itself for one request, and not for the last of an upload in parts,
 * whose errors it has as codes. `Conflict` is its name for a 409 without one.
 * https://docs.aws.amazon.com/AmazonS3/latest/userguide/conditional-writes.html#conditional-error-response
 */
const conflicts: ReadonlySet<string | undefined> = new Set([
  "ConditionalRequestConflict",
  "Conflict",
]);

const methods = {
  put: "PutObject",
  create: "PutObject",
  get: "GetObject",
  head: "HeadObject",
  delete: "DeleteObject",
};

// `send` fails with `SizeNotReported` for a whole object without its length.
const infoOf = (
  object: S3.GetObjectOutput | S3.HeadObjectOutput,
  size = ByteSize.bytes(object.ContentLength ?? 0),
): AssetBucket.Info => ({
  size,
  contentType: object.ContentType ?? "application/octet-stream",
  cacheControl: object.CacheControl,
});

/** An object as S3 answered with it: a part of it where it says so, or else the whole. */
const readObject = (
  object: S3.GetObjectOutput,
): Effect.Effect<
  AssetBucket.ReadObject<Stream.Error<S3.GetObjectOutput["Body"]>>,
  UnexpectedRange
> => {
  const { Body: body = Stream.empty, ContentRange } = object;

  if (ContentRange === undefined) return Effect.succeed({ info: infoOf(object), body });

  return Option.match(parseContentRange(ContentRange), {
    onNone: () => Effect.andThen(cancel(body), Effect.fail(new UnexpectedRange())),
    onSome: ({ part, size }) => Effect.succeed({ info: infoOf(object, size), range: part, body }),
  });
};

/**
 * Backs a bucket with S3 or a store with its API, such as R2 or RustFS,
 * through `@distilled.cloud/aws`. Provide its `Credentials` and an
 * `HttpClient`, and an `Endpoint` for stores other than AWS. The layer also
 * takes its `Region`, `Retry` and `Signer`, and the `RequestInit` of
 * `FetchHttpClient`, where they are provided. It follows no redirect.
 *
 * A body of a known `contentLength` over 5 MiB is sent as it is read, as an
 * upload in parts. A shorter one and one of unknown length are collected
 * first, so a failing one sends nothing.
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
      const conflict = new AssetBucket.WriteConflict({ bucket: bucket.id });

      type Body = Stream.Stream<Uint8Array, AssetBucket.BodyFailed>;

      type Condition = Pick<S3.PutObjectRequest, "IfNoneMatch">;

      /** Stores a body in one request, which the S3 client can send again. */
      const putWhole = (object: S3.PutObjectRequest, body: Body, condition: Condition) =>
        Effect.flatMap(Stream.runCollect(body), (chunks) => {
          const bytes = concat(chunks);

          return Effect.as(
            send(S3.putObject({ ...object, ...condition, Body: bytes })),
            ByteSize.bytes(bytes.length),
          );
        });

      const store = Effect.fnUntraced(function* (
        {
          key,
          contentType,
          cacheControl,
          body,
          contentLength,
        }: AssetBucket.PutInput<AssetBucket.BodyFailed>,
        condition: Condition,
      ) {
        const object: S3.PutObjectRequest = { Bucket, Key: key, ContentType: contentType };

        if (cacheControl !== undefined) object.CacheControl = cacheControl;

        const size = yield* isInParts(contentLength)
          ? putInParts(object, body, contentLength, condition, send)
          : putWhole(object, body, condition);

        return { size, contentType, cacheControl };
      });

      const head = (key: string) =>
        send(S3.headObject({ Bucket, Key: key })).pipe(
          Effect.map((object) => Option.some(infoOf(object))),
          Effect.catchTag("NotFound", () => Effect.succeed(Option.none<AssetBucket.Info>())),
        );

      return AssetBucket.make(
        bucket,
        {
          put: (input) => store(input, {}),
          // `fetch` adds `no-cache` to conditional requests without a cache
          // control, and S3 stores it. Sent and returned as the default, it is
          // the same with every HTTP client.
          create: ({ cacheControl = "no-cache", ...input }) =>
            store({ ...input, cacheControl }, { IfNoneMatch: "*" }).pipe(
              Effect.asSome,
              Effect.catchTags({
                PreconditionFailed: () => Effect.succeedNone,
                ConditionalRequestConflict: () => Effect.fail(conflict),
                OperationAborted: () => Effect.fail(conflict),
                UnknownAwsError: (error) => {
                  if (error.code === "PreconditionFailed") return Effect.succeedNone;

                  return Effect.fail(conflicts.has(error.code) ? conflict : error);
                },
              }),
            ),
          get: (key, range) =>
            send(S3.getObject({ Bucket, Key: key, Range: range && rangeHeader(range) })).pipe(
              Effect.flatMap((object) => Effect.asSome(readObject(object))),
              Effect.catchTags({
                NoSuchKey: () => Effect.succeedNone,
                // The answer to a range the object has no byte of does not tell its size.
                UnknownAwsError: (error) =>
                  error.code === "InvalidRange"
                    ? Effect.flatMap(head(key), (found) =>
                        Effect.transposeOption(
                          Option.map(found, (info) => unsatisfied(range, info)),
                        ),
                      )
                    : Effect.fail(error),
              }),
            ),
          head,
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
 * Where the objects of a bucket are, without a slash at its end, for requests
 * your app makes itself. Throws for an endpoint or a bucket's name that has no
 * such address, as `layer` fails for them.
 */
export const bucketUrl = ({ endpoint, bucket, addressing }: SigningOptions): string =>
  Result.getOrThrow(addressOf(endpoint, bucket, addressing)).objects;

/**
 * Puts the bucket in the host of requests your app makes with the S3 client of
 * `@distilled.cloud/aws` itself, such as those for the CORS or lifecycle rules
 * of a bucket. The client names the bucket in the path under an `Endpoint`, and
 * has no option for the host. `layer` and `signing` do not need this.
 *
 * Provide it to the client beside its `Endpoint`, the same as here. It signs
 * each request with the `Credentials` the client is given. Requests to another
 * address, and those that name no bucket, are signed as they are.
 */
export const virtualHostedSigner = (
  options: Pick<SigningOptions, "endpoint">,
): Layer.Layer<Signer.Signer> => {
  const inHost = Result.getOrThrow(moveToHost(options.endpoint));

  return Layer.succeed(Signer.Signer, {
    sign: ({ url, ...request }) =>
      Effect.gen(function* () {
        // The client reads them before it signs, so its requests have them.
        const credentials = yield* Effect.flatMap(
          Effect.serviceOption(Credentials.Credentials),
          Option.getOrElse(() => Effect.die(new Error("The request to sign has no Credentials"))),
        );

        return yield* LocalSigner.make(credentials).sign({
          ...request,
          url: yield* Effect.fromResult(inHost(url)),
        });
      }),
  });
};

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
