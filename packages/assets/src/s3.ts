import type * as AssetSigning from "./AssetSigning.ts";

import * as Credentials from "@distilled.cloud/aws/Credentials";
import * as S3 from "@distilled.cloud/aws/s3";
import * as Signer from "@distilled.cloud/aws/Signer";
import * as ByteSize from "effect/ByteSize";
import * as DateTime from "effect/DateTime";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as HttpClient from "effect/http/HttpClient";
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
import { isPartOfKey } from "./internal/listing.ts";
import { isInParts, putInParts } from "./internal/multipart.ts";
import { parseContentRange, rangeHeader, UnexpectedRange, unsatisfied } from "./internal/range.ts";
import * as Redaction from "./internal/redaction.ts";
import { listedKeys, listedUploads, type UploadsPlace } from "./internal/s3-documents.ts";
import * as LocalSigner from "./internal/signer.ts";
import * as SigV4 from "./internal/sigv4.ts";
import { isStoredKey, UnaddressableKey } from "./internal/url.ts";

export type { Addressing } from "./internal/addressing.ts";

export type { Requirements } from "./internal/client.ts";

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

export interface LayerOptions extends Options {
  /**
   * Whether the storage answers a listing that begins after a key (`start-after`)
   * with that key as the `ContinuationToken` too, though none was sent, as Tigris
   * does. Without it, `list` with `after` and every page of `AssetBucket.keys` past
   * the first fail there with the reason `UnexpectedListing`. With it, the token of
   * an answer can be left out, be empty or be that key, in an answer that also
   * names the key as `StartAfter`. Any other is refused. Only `true` turns it on.
   *
   * Leave it out for a storage with opaque tokens: one can have the text of a key and
   * stand for another place, and an answer about that place is taken for the one that
   * was asked for. RustFS names the place after the key `x` with the token `eA==`,
   * which can be a key too. In a bucket of `eA==`, `x` and `y`, asked with that
   * token and with `start-after=eA==` at once, it goes by the token, answers `y`
   * alone and names both. Were that answer given for the keys after `eA==`, such as
   * by a cache, `x` would be missing without an error.
   *
   * @default false
   */
  readonly repeatsStartAfterAsToken?: boolean | undefined;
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
  list: "ListObjectsV2",
};

/** What a span of a request for a bucket has. */
const recordedOf = (bucket: string, method?: string): Redaction.Recorded => ({
  kind: "client",
  attributes: {
    "rpc.system.name": "aws-api",
    ...(method !== undefined && { "rpc.method": `S3/${method}` }),
    "aws.s3.bucket": bucket,
  },
});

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
  options: LayerOptions,
): Layer.Layer<Self, never, Requirements> =>
  Layer.effect(
    bucket,
    Effect.gen(function* () {
      const { object: send, other: ask } = yield* client(options);
      const Bucket = options.bucket;
      // Only the value itself: a text from the environment, such as `"false"`, turns nothing on.
      const repeatsStartAfterAsToken = options.repeatsStartAfterAsToken === true;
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
          list: (request) =>
            S3.listObjectsV2({
              Bucket,
              // Left out where they ask for nothing, as an empty one is another request.
              Prefix: request.prefix === "" ? undefined : request.prefix,
              StartAfter: request.after,
              MaxKeys: request.limit,
            }).pipe(
              (listing) => listedKeys(listing, Bucket, request, repeatsStartAfterAsToken),
              ask,
            ),
        },
        {
          kind: "client",
          attributes: (operation) => recordedOf(Bucket, methods[operation]).attributes ?? {},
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

/** How old an upload in parts is that `abortUnfinished` drops, and where. */
export interface UnfinishedOptions extends Options {
  /**
   * How long ago an upload began that is dropped. It has to be longer than any
   * upload of the bucket takes, as one that is still on its way fails then.
   * Compared with the clock of the process.
   */
  readonly olderThan: Duration.Input;
  /** Only uploads to keys that start with it. */
  readonly prefix?: string | undefined;
}

/**
 * Drops the parts of uploads that never ended, and answers with how many uploads
 * it dropped. A large body leaves them where its process or the storage was gone
 * before the last request. No key names them, and they cost money until they are
 * dropped.
 *
 * Run it from time to time for storage without a lifecycle rule for that, such as
 * Tigris, with the same services as `layer`:
 *
 * ```ts
 * S3Assets.abortUnfinished({ bucket: "avatars", addressing: "virtual-hosted", olderThan: "1 day" })
 * ```
 *
 * It drops up to four uploads at a time, and ends at the first that the storage does
 * not drop. The others on their way then are interrupted, so each can be dropped or
 * not. It ends too at the first page of the list that is not whole, not about what was
 * asked, goes back or has an upload again, and drops nothing of that page. An upload
 * that ended meanwhile is none.
 *
 * Throws for an `olderThan` that is not longer than zero, and for one without an end,
 * which no upload is older than.
 */
export const abortUnfinished = ({
  olderThan,
  prefix = "",
  ...options
}: UnfinishedOptions): Effect.Effect<number, AssetBucket.AssetBucketError, Requirements> => {
  const age = Duration.fromInputUnsafe(olderThan);
  const { bucket: Bucket } = options;

  if (!Duration.isPositive(age) || !Duration.isFinite(age))
    throw new Error("olderThan must be longer than zero and finite");

  return Effect.gen(function* () {
    yield* isPartOfKey(prefix) ? Effect.void : Effect.fail(new UnaddressableKey());

    const { other: ask } = yield* client(options);
    const newest = DateTime.subtractDuration(yield* DateTime.now, age);

    const list = (after: Option.Option<UploadsPlace>) => {
      const { key, uploadId } = Option.getOrElse(after, () => ({
        key: undefined,
        uploadId: undefined,
      }));

      return S3.listMultipartUploads({
        Bucket,
        Prefix: prefix === "" ? undefined : prefix,
        KeyMarker: key,
        UploadIdMarker: uploadId,
      }).pipe((listing) => listedUploads(listing, Bucket, { prefix, after }), ask);
    };

    const pages = Stream.paginate(Option.none<UploadsPlace>(), (after) =>
      Effect.map(list(after), ({ uploads, next }) => [
        // An upload to a key that this package does not take is of other code.
        uploads.filter(
          ({ key, initiated }) => isStoredKey(key) && DateTime.isLessThan(initiated, newest),
        ),
        Option.map(next, Option.some),
      ]),
    );

    return yield* pages.pipe(
      Stream.mapEffect(
        ({ key, uploadId }) =>
          ask(S3.abortMultipartUpload({ Bucket, Key: key, UploadId: uploadId })).pipe(
            Effect.as(1),
            Effect.catchTag("NoSuchUpload", () => Effect.succeed(0)),
          ),
        { concurrency: 4 },
      ),
      Stream.runFold(
        () => 0,
        (total, dropped) => total + dropped,
      ),
    );
  }).pipe(Redaction.recorded(Bucket, "abortUnfinished", recordedOf(Bucket)));
};

/**
 * Asks the storage for something about a bucket that this package has no
 * operation for, such as its CORS or lifecycle rules, with a request of the S3
 * client:
 *
 * ```ts
 * const ask = S3Assets.request({ bucket: "avatars", addressing: "virtual-hosted" });
 *
 * ask(S3.getBucketCors({ Bucket: "avatars" }).pipe(
 *   Effect.catchTag("NoSuchCORSConfiguration", () => Effect.succeedNone),
 * ))
 * ```
 *
 * The request goes where those of `layer` go and needs the same services. It
 * follows no redirect. It fails with an `AssetBucketError` alone, and one span,
 * `AssetBucket.request`, is all that is recorded of it, so neither has a key. A
 * body in its answer can be read later, and fails without one too: with an
 * `HttpClientError` that has no address and an `AssetBucketError` as its cause.
 * Handle the errors of the S3 client in what you pass, as above, as nothing else
 * sees them. Log outside of it: what it logs is not recorded.
 * It can be several requests, all for this bucket: one for another fails with
 * `UnexpectedUrl`.
 */
export const request =
  (options: Options) =>
  <A, E>(
    asked: Effect.Effect<A, E, Requirements>,
  ): Effect.Effect<A, AssetBucket.AssetBucketError, Requirements> =>
    Effect.flatMap(client(options), ({ other: ask }) =>
      ask(
        Effect.updateService(asked, HttpClient.HttpClient, (http) =>
          Redaction.unnamed(options.bucket, "request", http),
        ),
      ),
    ).pipe(Redaction.recorded(options.bucket, "request", recordedOf(options.bucket)));

/**
 * Where the objects of a bucket are, without a slash at its end, for requests
 * your app makes itself. Throws for an endpoint or a bucket's name that has no
 * such address, as `layer` fails for them.
 */
export const bucketUrl = ({ endpoint, bucket, addressing }: SigningOptions): string =>
  Result.getOrThrow(addressOf(endpoint, bucket, addressing)).objects;

/**
 * Puts the bucket in the host of requests that other code makes with the S3
 * client of `@distilled.cloud/aws`, such as a library that runs them itself and
 * takes a `Signer`. The client names the bucket in the path under an `Endpoint`,
 * and has no option for the host. Use `request` for requests of your app: a
 * signer sees no answer, so it can neither refuse a redirect nor keep a key out of
 * an error.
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
