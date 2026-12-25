import type * as Asset from "./Asset.ts";
import type * as AssetBucket from "./AssetBucket.ts";

import * as ByteSize from "effect/ByteSize";
import * as Context from "effect/Context";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as ErrorReporter from "effect/ErrorReporter";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";
import * as SchemaGetter from "effect/SchemaGetter";

import * as Redaction from "./internal/redaction.ts";

/**
 * A request a client sends to storage itself, such as a browser uploading a
 * file without passing it through the app. A schema, so APIs can return it.
 */
export const SignedRequest = Schema.Struct({
  method: Schema.Literals(["PUT", "GET"]),
  url: Schema.String,
  /**
   * Headers the client must send as given: they are part of the signature.
   * Uploads use only `uploadHeaders`.
   */
  headers: Schema.Record(Schema.String, Schema.String),
  expiresAt: Schema.DateTimeUtc,
});

export type SignedRequest = typeof SignedRequest.Type;

/**
 * The headers a signed upload may carry. Browsers send a CORS preflight
 * before uploading with them to storage on another origin, so the bucket's
 * CORS rules must allow them, not only `content-type`:
 *
 * ```ts
 * { allowedOrigins: [appOrigin], allowedMethods: ["PUT"], allowedHeaders: [...AssetSigning.uploadHeaders] }
 * ```
 */
export const uploadHeaders = ["content-type", "if-none-match", "cache-control"] as const;

export interface SignPutInput {
  readonly key: string;
  readonly contentType: string;
  /** The exact length the upload must have. */
  readonly contentLength: ByteSize.ByteSize;
  /** Stored with the object; the client must send it as given. */
  readonly cacheControl: string;
  readonly expiresIn: Duration.Duration;
}

export interface SignGetInput {
  readonly key: string;
  readonly expiresIn: Duration.Duration;
}

/**
 * Signs requests that clients send to a bucket's storage directly. Storage
 * must refuse a signed request that differs from what was signed: another
 * method, key, content type, length or cache control, or one sent after it
 * expires. Signed uploads create an object and never replace one, so a URL
 * replayed after its upload is refused.
 */
export interface Signing {
  readonly signPut: (
    input: SignPutInput,
  ) => Effect.Effect<SignedRequest, AssetBucket.AssetBucketError>;
  readonly signGet: (
    input: SignGetInput,
  ) => Effect.Effect<SignedRequest, AssetBucket.AssetBucketError>;
}

/**
 * What an implementation of a `Signing` does itself. It can fail with
 * anything: `make` turns that into an `AssetBucketError`.
 */
export interface Signer<E> {
  readonly signPut: (input: SignPutInput) => Effect.Effect<SignedRequest, E>;
  readonly signGet: (input: SignGetInput) => Effect.Effect<SignedRequest, E>;
}

/**
 * Makes a `Signing` from a signer, for implementations of it. As with
 * `AssetBucket.make`, each signature is one span, `AssetBucket.sign`, and
 * nothing else a signer records or fails with is passed on.
 */
export const make = <Self, Id extends string, E>(
  bucket: AssetBucket.Tag<Self, Id>,
  signer: Signer<E>,
): Signing => {
  const run = Redaction.operation(bucket.id, "sign");

  return {
    signPut: (input) => run(input.key, () => signer.signPut(input)),
    signGet: (input) => run(input.key, () => signer.signGet(input)),
  };
};

/** The service a bucket's `Signing` is provided as. */
export interface SigningOf<Self> {
  readonly "~@kutur-kit/assets/AssetSigning": Self;
}

/** The key a bucket's `Signing` is provided and required by. */
export const of = <Self, Id extends string>(
  bucket: AssetBucket.Tag<Self, Id>,
): Context.Service<SigningOf<Self>, Signing> =>
  Context.Service<SigningOf<Self>, Signing>(`@kutur-kit/assets/AssetSigning/${bucket.id}`);

/**
 * The stored object does not match the upload it should hold: it is missing,
 * or its size or content type differs from what the client declared or is
 * not one the asset accepts.
 */
export class UploadNotConfirmed extends Schema.TaggedError<
  UploadNotConfirmed,
  { readonly brand: unique symbol }
>()(
  "AssetUploadNotConfirmed",
  { asset: Schema.String, reason: Schema.Literals(["missing", "size", "contentType"]) },
  { httpApiStatus: 409 },
) {
  override readonly [ErrorReporter.ignore] = true;
}

/** An upload a client declares before sending it: its content type and size. */
export interface Upload<Type extends Asset.MediaType> {
  readonly contentType: Type;
  readonly size: ByteSize.ByteSize;
}

// A size in a JSON body: a whole number of bytes.
const Size = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)).pipe(
  Schema.decodeTo(Schema.ByteSize, {
    decode: SchemaGetter.transform((size: number) => ByteSize.bytes(size)),
    encode: SchemaGetter.transform((size: ByteSize.ByteSize) => Number(size)),
  }),
);

/** The schema of an upload declaration, a struct apps can extend with its `fields`. */
export type UploadSchema<Type extends Asset.MediaType> = Schema.Struct<{
  readonly contentType: Schema.Codec<Type, string>;
  readonly size: typeof Size;
}>;

/**
 * Decodes an upload a client declares, such as a request body, with a content
 * type the asset accepts. Sizes over its `maxSize` are refused by
 * `presignPut`, as `Asset.TooLarge`. Extend it for requests that carry more:
 *
 * ```ts
 * Schema.Struct({ ...AssetSigning.Upload(ProjectFile).fields, name: Schema.String })
 * ```
 */
export const Upload = <Type extends Asset.MediaType, K, B>(
  asset: Asset.Asset<string, Type, K, B>,
): UploadSchema<Type> => Schema.Struct({ contentType: asset.ContentType, size: Size });

export interface SignOptions {
  /** How long the URL stays valid. 15 minutes by default. */
  readonly expiresIn?: Duration.Input | undefined;
}

const expiry = (options: SignOptions | undefined) =>
  Duration.fromInputUnsafe(options?.expiresIn ?? "15 minutes");

/**
 * Signs a URL the client uploads the object to, bound to its content type,
 * size and the asset's cache control.
 */
export const presignPut = <Type extends Asset.MediaType, K, B>(
  asset: Asset.Asset<string, Type, K, B>,
  key: K,
  upload: Upload<Type>,
  options?: SignOptions,
): Effect.Effect<
  SignedRequest,
  Asset.InvalidKey | Asset.UnsupportedContentType | Asset.TooLarge | AssetBucket.AssetBucketError,
  SigningOf<B>
> =>
  Effect.gen(function* () {
    const stored = yield* asset.storedKey(key);

    yield* asset.check({ contentType: upload.contentType, contentLength: upload.size });

    const signing = yield* of(asset.bucket);

    return yield* signing.signPut({
      key: stored,
      contentType: upload.contentType,
      contentLength: upload.size,
      cacheControl: asset.cacheControl,
      expiresIn: expiry(options),
    });
  });

/** Signs a URL the client downloads the object from. */
export const presignGet = <Type extends Asset.MediaType, K, B>(
  asset: Asset.Asset<string, Type, K, B>,
  key: K,
  options?: SignOptions,
): Effect.Effect<SignedRequest, Asset.InvalidKey | AssetBucket.AssetBucketError, SigningOf<B>> =>
  Effect.gen(function* () {
    const stored = yield* asset.storedKey(key);
    const signing = yield* of(asset.bucket);

    return yield* signing.signGet({ key: stored, expiresIn: expiry(options) });
  });

/**
 * Checks that a client's upload arrived as declared, before the app records
 * it: the object exists with the declared size and content type, and the
 * asset accepts both, so reading it does not fail later.
 */
export const confirm = <Type extends Asset.MediaType, K, B>(
  asset: Asset.Asset<string, Type, K, B>,
  key: K,
  upload: Upload<Type>,
): Effect.Effect<
  Asset.Info<Type>,
  Asset.InvalidKey | UploadNotConfirmed | AssetBucket.AssetBucketError,
  B
> =>
  Effect.gen(function* () {
    const stored = yield* asset.storedKey(key);
    const bucket = yield* asset.bucket;
    const info = yield* bucket.head(stored);

    const refuse = (reason: UploadNotConfirmed["reason"]) =>
      Effect.fail(new UploadNotConfirmed({ asset: asset.id, reason }));

    return yield* Option.match(info, {
      onNone: () => refuse("missing"),
      onSome: (object) => {
        const { size, contentType } = object;

        if (size !== upload.size || size > asset.maxSize) return refuse("size");

        return contentType === upload.contentType && asset.contentTypes.includes(upload.contentType)
          ? Effect.succeed({ ...object, contentType: upload.contentType })
          : refuse("contentType");
      },
    });
  });
