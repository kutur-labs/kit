import type * as ByteSize from "effect/ByteSize";
import type * as Stream from "effect/Stream";
import type * as Tracer from "effect/Tracer";

import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as ErrorReporter from "effect/ErrorReporter";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import * as Redaction from "./internal/redaction.ts";
import { AssetBucketError, complete } from "./internal/storage-error.ts";

export { AssetBucketError };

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
  /**
   * Fails with the reason `UnexpectedBodySize` if it ends before the size in
   * `info` or goes on after it, so a part never passes as the whole.
   * Implementations may stream from storage, so read it at most once.
   */
  readonly body: Stream.Stream<Uint8Array, AssetBucketError>;
}

export interface PutInput<E> {
  /**
   * The key the object is stored under, prefixes included. Buckets, signers
   * and public URLs take the same keys: segments separated by `/` that are not
   * empty, `.` or `..`, without half surrogate pairs, of at most 1024 bytes in
   * UTF-8. The keys of assets are narrower.
   */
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
   * length to send a body as it is read, such as S3, collect it otherwise.
   */
  readonly contentLength?: ByteSize.ByteSize | undefined;
}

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

/**
 * What an implementation of a `Bucket` does itself. It can fail with
 * anything: `make` turns that into an `AssetBucketError`.
 */
export interface Store<E> {
  readonly put: (input: PutInput<BodyFailed>) => Effect.Effect<Info, E>;
  /** None when the key holds an object already. */
  readonly create: (input: PutInput<BodyFailed>) => Effect.Effect<Option.Option<Info>, E>;
  readonly get: (key: string) => Effect.Effect<
    Option.Option<{
      readonly info: Info;
      readonly body: Stream.Stream<Uint8Array, E>;
    }>,
    E
  >;
  readonly head: (key: string) => Effect.Effect<Option.Option<Info>, E>;
  readonly delete: (key: string) => Effect.Effect<void, E>;
}

/** What a `Store` sees of a caller's body that failed. The caller gets the body's own error. */
export type BodyFailed = Redaction.BodyFailed;

/** The span of each operation, besides its name and the bucket's id. */
export interface Recorded {
  /** `internal` by default. */
  readonly kind?: Tracer.SpanKind | undefined;
  readonly attributes?: ((operation: keyof Bucket) => Readonly<Record<string, string>>) | undefined;
}

/**
 * Makes a bucket from a store, for implementations of `Bucket`:
 *
 * ```ts
 * Layer.effect(bucket, Effect.map(connect, (client) => AssetBucket.make(bucket, storeOf(client))))
 * ```
 *
 * Each operation is one span, `AssetBucket.<operation>`. Nothing else a store
 * does is traced, logged or reported, and its failures and defects are
 * replaced by an `AssetBucketError` that keeps their known tags, their codes
 * and the HTTP status, also when they come from a finalizer or an interrupted
 * operation. A body it returns fails unless it has the size in its info. Bodies
 * run in the context of the caller that gave them. A key that
 * is not one fails with the reason `UnaddressableKey` before the store is
 * called.
 */
export const make = <Self, Id extends string, E>(
  bucket: Tag<Self, Id>,
  store: Store<E>,
  { kind, attributes }: Recorded = {},
): Bucket => {
  const run = <A, E2>(operation: keyof Bucket, key: string, ask: () => Effect.Effect<A, E2>) =>
    Redaction.operation(bucket.id, operation, { kind, attributes: attributes?.(operation) })(
      key,
      ask,
    );

  return bucket.of({
    put: ({ body, ...input }) =>
      Redaction.withBody(body, (given) =>
        run("put", input.key, () => store.put({ ...input, body: given })),
      ),
    create: ({ body, ...input }) =>
      Redaction.withBody(body, (given) =>
        run("create", input.key, () => store.create({ ...input, body: given })),
      ).pipe(
        Effect.flatMap(
          Option.match({
            onNone: () => Effect.fail(new ObjectExists({ bucket: bucket.id })),
            onSome: Effect.succeed,
          }),
        ),
      ),
    get: (key) =>
      Effect.map(
        run("get", key, () => store.get(key)),
        Option.map(({ info, body }) => ({
          info,
          body: complete(bucket.id, info.size)(Redaction.body(bucket.id)(body)),
        })),
      ),
    head: (key) => run("head", key, () => store.head(key)),
    delete: (key) => run("delete", key, () => store.delete(key)),
  });
};
