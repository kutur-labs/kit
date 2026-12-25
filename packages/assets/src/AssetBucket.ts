import type * as ByteSize from "effect/ByteSize";
import type * as Effect from "effect/Effect";
import type * as Option from "effect/Option";
import type * as Stream from "effect/Stream";

import * as Context from "effect/Context";
import * as ErrorReporter from "effect/ErrorReporter";
import * as Schema from "effect/Schema";

import { describe } from "./internal/describe.ts";

export interface Info {
  readonly size: ByteSize.ByteSize;
  readonly contentType: string;
  /**
   * The `Cache-Control` the object is served with, such as by a CDN in front
   * of a public bucket. Absent when the object has none.
   */
  readonly cacheControl?: string | undefined;
}

export interface StoredObject {
  readonly info: Info;
  /** Implementations may stream from storage, so read it at most once. */
  readonly body: Stream.Stream<Uint8Array, AssetBucketError>;
}

export interface PutInput<E> {
  readonly key: string;
  readonly contentType: string;
  /**
   * Stored with the object, to be served with it. Without one, `create` may
   * store `no-cache`, which HTTP clients add to conditional requests.
   */
  readonly cacheControl?: string | undefined;
  readonly body: Stream.Stream<Uint8Array, E>;
  /**
   * The body's exact length, when the caller knows it. Stores that need a
   * length to stream, such as R2, would otherwise buffer the body.
   */
  readonly contentLength?: ByteSize.ByteSize | undefined;
}

/**
 * Storage failed. Neither the error nor a span or log that records it holds
 * the object's key, a URL or a file path, since keys can identify private
 * objects. Code that needs the key has it from the call that failed.
 */
export class AssetBucketError extends Schema.TaggedError<
  AssetBucketError,
  { readonly brand: unique symbol }
>()("AssetBucketError", {
  operation: Schema.Literals(["put", "create", "get", "head", "delete", "sign"]),
  bucket: Schema.String,
  /**
   * The tags and codes of what failed, outermost first, such as
   * `AccessDenied` or `HttpClientError: TransportError: TypeError: ECONNREFUSED`.
   */
  reason: Schema.String,
  /** The HTTP status the storage answered with, when the client reports it. */
  status: Schema.optionalKey(Schema.Int),
}) {
  override get message(): string {
    const status = this.status === undefined ? "" : ` (${this.status})`;

    return `${this.operation} failed in bucket ${this.bucket}: ${this.reason}${status}`;
  }
}

/**
 * Makes an `AssetBucketError` from what a store failed with, for
 * implementations of `Bucket` and `Signing`. Only its tags, codes and HTTP
 * status are kept: messages, fields and causes can hold keys, URLs and paths.
 */
export const failure =
  (bucket: string, operation: AssetBucketError["operation"]) =>
  (cause: unknown): AssetBucketError =>
    new AssetBucketError({ operation, bucket, ...describe(cause) });

/** `create` found an object under the key, which it left as it was. */
export class ObjectExists extends Schema.TaggedError<
  ObjectExists,
  { readonly brand: unique symbol }
>()("AssetObjectExists", { bucket: Schema.String }, { httpApiStatus: 412 }) {
  override readonly [ErrorReporter.ignore] = true;
}

/**
 * Object storage for one bucket. Implementations must keep keys apart,
 * including a key and the keys nested under it, replace an object on `put`,
 * keep its content type and cache control,
 * leave the previous object in place when a body fails and treat deleting a
 * missing object as success.
 */
export interface Bucket {
  readonly put: <E>(input: PutInput<E>) => Effect.Effect<Info, AssetBucketError | E>;
  /**
   * Stores an object only when its key holds none. The check and the write
   * are one step: of several writers racing to a key one succeeds, and the
   * others fail with `ObjectExists` and leave nothing behind.
   */
  readonly create: <E>(
    input: PutInput<E>,
  ) => Effect.Effect<Info, AssetBucketError | ObjectExists | E>;
  readonly get: (key: string) => Effect.Effect<Option.Option<StoredObject>, AssetBucketError>;
  readonly head: (key: string) => Effect.Effect<Option.Option<Info>, AssetBucketError>;
  readonly delete: (key: string) => Effect.Effect<void, AssetBucketError>;
}

/** A logical bucket: assets name it, and a layer per environment backs it. */
export interface Tag<Self, Id extends string = string> extends Context.Service<Self, Bucket> {
  // The key in the instance type keeps bucket classes apart: without it,
  // classes from `Service` are structurally equal, and providing one bucket
  // would satisfy the requirement for every other.
  new (_: never): { readonly key: `@kutur-kit/assets/AssetBucket/${Id}` };
  readonly id: Id;
}

/** What asset definitions need of a bucket. Its `Tag` adds the service type. */
export interface Any {
  readonly id: string;
}

/**
 * Declares a logical bucket as a service:
 *
 * ```ts
 * export class Public extends AssetBucket.Service<Public>()("public") {}
 * ```
 *
 * The id names the bucket in errors and adapters; it is not a physical bucket name.
 */
export const Service =
  <Self>() =>
  <const Id extends string>(id: Id): Tag<Self, Id> =>
    Object.assign(Context.Service<Self, Bucket>()(`@kutur-kit/assets/AssetBucket/${id}`), { id });
