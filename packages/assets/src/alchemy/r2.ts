import type * as AssetSigning from "../AssetSigning.ts";
import type { IncompleteListing } from "../internal/listing.ts";
import type {
  Bucket,
  BucketCorsRule,
  GetOptions,
  PutOptions,
  R2Error,
  R2Object,
} from "@alchemy.run/cloudflare/R2";
import type { WorkerEnvironment } from "@alchemy.run/cloudflare/Workers";

import { ReadWriteBucket, S3Credentials } from "@alchemy.run/cloudflare/R2";
import * as Credentials from "@distilled.cloud/aws/Credentials";
import { RuntimeContext } from "alchemy";
import * as ByteSize from "effect/ByteSize";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";
import * as Stream from "effect/Stream";

import * as AssetBucket from "../AssetBucket.ts";
import * as AssetSigningModule from "../AssetSigning.ts";
import { cancel, concat } from "../internal/bytes.ts";
import { headersOnly } from "../internal/headers-only.ts";
import { listingOf } from "../internal/r2-listing.ts";
import { partOf, UnexpectedRange, unsatisfied } from "../internal/range.ts";
import {
  type Asked,
  type ObjectRefusal,
  type RedirectRefused,
  refusingFetch,
} from "../internal/refusals.ts";
import * as LocalSigner from "../internal/signer.ts";
import * as SigV4 from "../internal/sigv4.ts";

/** An R2 bucket resource, or the Effect that declares it. */
export type R2Bucket<R = never> = Bucket | Effect.Effect<Bucket, never, R>;

// Alchemy marks binding methods as callable only while handling a request.
// `Bucket` methods carry no requirements, so the marker is satisfied here,
// as alchemy does where it implements other interfaces. The methods read
// nothing from it, but they fail if called while a Worker is constructed.
// `ReadWriteBucketHttp` sends requests with a `FetchHttpClient` of its own.
const handling = <A, E, E2 = never>(
  effect: Effect.Effect<A, E, RuntimeContext>,
  asked?: Asked<E2>,
): Effect.Effect<A, E | E2 | RedirectRefused | ObjectRefusal> =>
  refusingFetch(Effect.provide(effect, RuntimeContext.phantom), asked);

/** `create` was called on a client that cannot make a write conditional. */
class ConditionalWriteUnsupported extends Data.TaggedError("ConditionalWriteUnsupported") {}

/** What an operation fails with. */
type Failure =
  | AssetBucket.BodyFailed
  | ConditionalWriteUnsupported
  | IncompleteListing
  | ObjectRefusal
  | R2Error
  | RedirectRefused;

/** The HTTP metadata R2 stores with an object and serves with it. */
type HttpMetadata = Exclude<NonNullable<PutOptions["httpMetadata"]>, Headers>;

const infoOf = (object: R2Object): AssetBucket.Info => ({
  size: ByteSize.bytes(object.size),
  contentType: object.httpMetadata?.contentType ?? "application/octet-stream",
  cacheControl: object.httpMetadata?.cacheControl,
});

/** R2's code for a range the object has no byte of. */
const invalidRange = 10_039;

/** The range R2 is asked for. `AssetBucket.make` passes on none with larger numbers. */
const readOptions = (range: AssetBucket.ByteRange | undefined): GetOptions => {
  if (range === undefined) return {};

  if (range.suffix !== undefined)
    return { range: { suffix: ByteSize.toNumberUnsafe(range.suffix) } };

  const offset = ByteSize.toNumberUnsafe(range.offset);

  return {
    range:
      range.length === undefined
        ? { offset }
        : { offset, length: ByteSize.toNumberUnsafe(range.length) },
  };
};

/** An `R2Range` as Workers return it: with every field, some of them undefined. */
interface AnsweredRange {
  readonly suffix?: number | undefined;
  readonly offset?: number | undefined;
  readonly length?: number | undefined;
}

/** The part of an object of this size that R2 names, written as it was asked for or not. */
const partOfAnswer = ({ suffix, offset = 0, length }: AnsweredRange, size: ByteSize.ByteSize) =>
  Option.gen(function* () {
    const range =
      suffix === undefined
        ? {
            offset: yield* ByteSize.fromInput(offset),
            length: length === undefined ? undefined : yield* ByteSize.fromInput(length),
          }
        : { suffix: yield* ByteSize.fromInput(suffix) };

    return yield* partOf(range, size);
  });

/** Whether R2 names the whole of an object of this size, which can be empty. */
const isWhole = ({ suffix, offset = 0, length }: AnsweredRange, size: number) =>
  suffix === undefined ? offset === 0 && (length ?? size) === size : suffix === size;

/**
 * An object R2 answered a read with. `ReadWriteBucketHttp` names no range and
 * answers with the whole, and the binding names the whole without being asked.
 */
const readObject = <E>(
  object: R2Object & { readonly body: Stream.Stream<Uint8Array, E> },
  asked: AssetBucket.ByteRange | undefined,
): Effect.Effect<AssetBucket.ReadObject<E>, UnexpectedRange> => {
  const { body, range } = object;
  const info = infoOf(object);

  const whole = Effect.succeed({ info, body });
  const refused = Effect.andThen(cancel(body), Effect.fail(new UnexpectedRange()));

  if (range === undefined) return whole;

  if (asked === undefined) return isWhole(range, object.size) ? whole : refused;

  // `make` uses the size alone of an object that has no byte of the range.
  if (Option.isNone(partOf(asked, info.size))) return whole;

  return Option.match(partOfAnswer(range, info.size), {
    onNone: () => refused,
    onSome: (part) => Effect.succeed({ info, range: part, body }),
  });
};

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

      const metadata = <E>({ contentType, cacheControl }: AssetBucket.PutInput<E>): HttpMetadata =>
        cacheControl === undefined ? { contentType } : { contentType, cacheControl };

      const stored = <E>(
        object: R2Object,
        { contentType, cacheControl }: AssetBucket.PutInput<E>,
      ): AssetBucket.Info => ({ ...infoOf(object), contentType, cacheControl });

      const collected = <E>({ body }: AssetBucket.PutInput<E>) =>
        Effect.map(Stream.runCollect(body), concat);

      // `ReadWriteBucketHttp` asks for the object, and hands on no body to close.
      const head = (key: string) =>
        Effect.map(handling(headersOnly(client.head(key))), (object) =>
          object === null ? Option.none() : Option.some(infoOf(object)),
        );

      const list = ({ prefix, after, limit }: AssetBucket.ListRequest) =>
        Effect.suspend(() => {
          const { refusalOfBody, keysOf } = listingOf(limit);

          const options = {
            limit,
            ...(prefix !== "" && { prefix }),
            ...(after !== undefined && { startAfter: after }),
          };

          return Effect.flatMap(
            handling(client.list(options), { isOfObject: false, refusalOfBody }),
            keysOf,
          );
        });

      return AssetBucket.make<Self, Id, Failure>(
        bucket,
        {
          put: (input) =>
            Effect.gen(function* () {
              const bytes = yield* collected(input);
              const options = { httpMetadata: metadata(input) };

              return stored(yield* handling(client.put(input.key, bytes, options)), input);
            }),
          create: (input) =>
            Effect.gen(function* () {
              // `ReadWriteBucketHttp` ignores conditions and would replace the
              // object. Only the binding has a native bucket, so requiring it
              // fails there before anything is written.
              yield* Effect.catchDefect(handling(client.raw), () =>
                Effect.fail(new ConditionalWriteUnsupported()),
              );

              const bytes = yield* collected(input);

              const options = {
                httpMetadata: metadata(input),
                onlyIf: { etagDoesNotMatch: "*" },
              };

              const object = yield* handling(client.put(input.key, bytes, options));

              return object === null ? Option.none() : Option.some(stored(object, input));
            }),
          get: (key, range) =>
            handling(client.get(key, readOptions(range))).pipe(
              Effect.flatMap((object) =>
                object === null ? Effect.succeedNone : Effect.asSome(readObject(object, range)),
              ),
              // The error for a range the object has no byte of does not tell its size.
              Effect.catchTag("R2Error", (error) =>
                error.code === invalidRange
                  ? Effect.flatMap(head(key), (found) =>
                      Effect.transposeOption(Option.map(found, (info) => unsatisfied(range, info))),
                    )
                  : Effect.fail(error),
              ),
            ),
          head,
          delete: (key) => handling(client.delete(key)),
          list,
        },
        { kind: "client" },
      );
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

      const target = Effect.map(
        bound,
        ({ endpoint, bucketName, accessKeyId, secretAccessKey, region }) => {
          const credentials = Credentials.fromAwsCredentialIdentity(
            { accessKeyId, secretAccessKey: Redacted.make(secretAccessKey) },
            region,
          );

          return {
            endpoint,
            bucket: bucketName,
            addressing: "path" as const,
            credentials,
            region,
            signer: LocalSigner.make(credentials),
          };
        },
      );

      return AssetSigningModule.make(bucket, SigV4.make(target));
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
