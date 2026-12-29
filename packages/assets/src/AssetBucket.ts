import type * as ByteSize from "effect/ByteSize";
import type * as Tracer from "effect/Tracer";

import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as ErrorReporter from "effect/ErrorReporter";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import { exactly } from "./internal/bytes.ts";
import {
  isPartOfKey,
  keyOrder,
  type KeyPage,
  largestPage,
  type ListedKeys,
  type ListingRefusal,
  type ListRequest,
  pageOf,
} from "./internal/listing.ts";
import {
  askableRange,
  type ByteRange,
  type Part,
  parseRange,
  select,
  type UnexpectedRange,
} from "./internal/range.ts";
import { Reason } from "./internal/reasons.ts";
import * as Redaction from "./internal/redaction.ts";
import { AssetBucketError, complete, UnexpectedBodySize } from "./internal/storage-error.ts";
import { UnaddressableKey } from "./internal/url.ts";

export { AssetBucketError, keyOrder, parseRange, Reason };

export type { ByteRange, KeyPage, ListedKeys, ListRequest, Part };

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
   * The bytes the body has, for an object that was read with a range. The size
   * in `info` is that of the whole object.
   */
  readonly range?: Part | undefined;
  /**
   * Fails with the reason `UnexpectedBodySize` if it ends before the size in
   * `info`, or the length of its `range`, or goes on after it, so a part never
   * passes as the whole. Implementations may stream from storage, so read it
   * at most once.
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
   * length to send a body as it is read, such as S3, collect it otherwise. A
   * body of another length fails with the reason `UnexpectedBodySize`, and
   * leaves the object as it was.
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
 * Another request changed the key while `create` stored its object, and the
 * storage took neither side: S3 answers so where the key was deleted meanwhile.
 * Nothing is stored, and the key holds an object or none. Create it again to
 * find out, with a body that can be read again: this one has been read.
 */
export class WriteConflict extends Schema.TaggedError<
  WriteConflict,
  { readonly brand: unique symbol }
>()("AssetWriteConflict", { bucket: Schema.String }, { httpApiStatus: 409 }) {
  override readonly [ErrorReporter.ignore] = true;
}

/** An object has no byte of the range it was to be read with, such as one that starts at its end. */
export class RangeNotSatisfiable extends Schema.TaggedError<
  RangeNotSatisfiable,
  { readonly brand: unique symbol }
>()(
  "AssetRangeNotSatisfiable",
  {
    bucket: Schema.String,
    /** The size of the object, for the `Content-Range` of an answer: `bytes *\/<size>`. */
    size: Schema.ByteSize,
  },
  { httpApiStatus: 416 },
) {
  override readonly [ErrorReporter.ignore] = true;
}

export interface GetOptions {
  /** The part of the object to read. The whole object without one. */
  readonly range?: ByteRange | undefined;
}

export interface ListOptions {
  /** Only keys that start with it. It need not end at a slash. */
  readonly prefix?: string | undefined;
  /**
   * Only keys that come after this one, such as `next` of the page before. It
   * need not be the key of an object.
   */
  readonly after?: string | undefined;
  /**
   * How many keys a page has at most, from 1 to 1000. It can have fewer, also
   * where more follow.
   *
   * @default 1000
   */
  readonly limit?: number | undefined;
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
   * others leave nothing behind. They fail with `ObjectExists`, or with
   * `WriteConflict` where the storage does not say that the key holds an object.
   */
  readonly create: <E>(
    input: PutInput<E>,
  ) => Effect.Effect<Info, AssetBucketError | ObjectExists | WriteConflict | E>;
  readonly get: {
    (
      key: string,
      options?: { readonly range?: undefined },
    ): Effect.Effect<Option.Option<StoredObject>, AssetBucketError>;
    (
      key: string,
      options: GetOptions,
    ): Effect.Effect<Option.Option<StoredObject>, AssetBucketError | RangeNotSatisfiable>;
  };
  readonly head: (key: string) => Effect.Effect<Option.Option<Info>, AssetBucketError>;
  readonly delete: (key: string) => Effect.Effect<void, AssetBucketError>;
  /**
   * A page of the keys the bucket has, in the order of `keyOrder`, also of
   * objects that other code stored under a key this package does not take. An
   * answer that does not show that it is whole fails with the reason
   * `IncompleteListing`, one about something else with `UnexpectedListing` and
   * one in another order with `UnorderedListing`. So a page has every key past
   * `after` and up to its last one, or to the end without a `next`, whose object
   * was there for all of the call. It tells nothing of keys past its last one, or
   * of objects stored or deleted since the call began. `keys` goes through all pages.
   * Over the API of R2, an answer that says nothing of more keys is taken for the last
   * if it has fewer than it can have, so one that R2 cut there would end the listing early.
   * With as many as it can have, R2 is asked once more, for the keys after its last one.
   * If one of them is not in that answer, the page fails with `IncompleteListing`.
   * If R2 left a key out of that answer without saying so and the second request
   * misses it too, the listing ends early.
   */
  readonly list: (options?: ListOptions) => Effect.Effect<KeyPage, AssetBucketError>;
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

/** An object as a `Store` reads it. Its body can fail with anything, as the store can. */
export interface ReadObject<E> {
  readonly info: Info;
  /**
   * The bytes the body has, where they are not the whole object. Only for a
   * read that was given a range.
   */
  readonly range?: Part | undefined;
  readonly body: Stream.Stream<Uint8Array, E>;
}

/**
 * What an implementation of a `Bucket` does itself. It can fail with
 * anything: `make` turns that into an `AssetBucketError`, except where noted.
 */
export interface Store<E> {
  readonly put: (input: PutInput<BodyFailed>) => Effect.Effect<Info, E>;
  /**
   * None when the key holds an object already. Fails with `WriteConflict` where
   * the storage did not find out, and the caller should try again.
   */
  readonly create: (
    input: PutInput<BodyFailed>,
  ) => Effect.Effect<Option.Option<Info>, E | WriteConflict>;
  /**
   * Given a range, answers with that part and says so with `range`. A store
   * that cannot read a part answers with the whole and no `range`, and `make`
   * cuts the part from it. An answer with another part, or with one where no
   * range was given, fails with the reason `UnexpectedRange`. Of an object that
   * has no byte of the range, only the info is used. The range is never one
   * without bytes, and its numbers are at most `Number.MAX_SAFE_INTEGER`.
   */
  readonly get: (key: string, range?: ByteRange) => Effect.Effect<Option.Option<ReadObject<E>>, E>;
  readonly head: (key: string) => Effect.Effect<Option.Option<Info>, E>;
  readonly delete: (key: string) => Effect.Effect<void, E>;
  /**
   * The first keys of those that are asked for, in the order of `keyOrder`, and
   * whether there are more. `make` checks both, and that no other key is there.
   */
  readonly list: (request: ListRequest) => Effect.Effect<ListedKeys, E>;
}

/**
 * What a `Store` sees of a caller's body that failed, or has another length
 * than was declared. The caller gets the body's own error.
 */
export type BodyFailed = Redaction.BodyFailed | UnexpectedBodySize;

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
 * operation. A body it returns fails unless it has the size it should, and so
 * does one it is given with a `contentLength`. Bodies run in the context of the
 * caller that gave them. A key that is not one fails with the reason
 * `UnaddressableKey` before the store is called.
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

  /** Runs a store with a body that ends only at the length declared for it. */
  const storing = <A, E2, E3>(
    operation: "put" | "create",
    { body, ...input }: PutInput<E2>,
    ask: (input: PutInput<BodyFailed>) => Effect.Effect<A, E3>,
  ) =>
    Redaction.withBody(body, (given) =>
      run(operation, input.key, () =>
        ask({
          ...input,
          body:
            input.contentLength === undefined
              ? given
              : exactly(input.contentLength, () => new UnexpectedBodySize())(given),
        }),
      ),
    );

  /** Why a store created nothing, as a value: its failures are replaced. */
  const created = (
    creating: Effect.Effect<Option.Option<Info>, E | WriteConflict>,
  ): Effect.Effect<Result.Result<Info, ObjectExists | WriteConflict>, E | WriteConflict> =>
    creating.pipe(
      Effect.map(
        Option.match({
          onNone: () => Result.fail(new ObjectExists({ bucket: bucket.id })),
          onSome: (info) => Result.succeed(info),
        }),
      ),
      Effect.catchIf(
        (error) => error instanceof WriteConflict,
        () => Effect.succeed(Result.fail(new WriteConflict({ bucket: bucket.id }))),
      ),
    );

  /** What was asked for, of what a store answered with. */
  const readable = (
    object: ReadObject<E>,
    asked: ByteRange | undefined,
  ): Effect.Effect<Result.Result<StoredObject, RangeNotSatisfiable>, UnexpectedRange> =>
    Effect.map(
      select(object, asked),
      Option.match({
        onNone: () =>
          Result.fail(new RangeNotSatisfiable({ bucket: bucket.id, size: object.info.size })),
        onSome: ({ range, length, body }) =>
          Result.succeed({
            info: object.info,
            range,
            body: complete(bucket.id, length)(Redaction.body(bucket.id)(body)),
          }),
      }),
    );

  /** Asks a store for a range that has a byte of an object it could hold, or else for the info. */
  const read = (key: string, range: ByteRange | undefined) => {
    if (range === undefined) return store.get(key);

    const askable = askableRange(range);

    return askable === undefined
      ? Effect.map(
          store.head(key),
          Option.map((info) => ({ info, body: Stream.empty })),
        )
      : store.get(key, askable);
  };

  function get(key: string): Effect.Effect<Option.Option<StoredObject>, AssetBucketError>;

  function get(
    key: string,
    options?: GetOptions,
  ): Effect.Effect<Option.Option<StoredObject>, AssetBucketError | RangeNotSatisfiable>;

  function get(
    key: string,
    { range }: GetOptions = {},
  ): Effect.Effect<Option.Option<StoredObject>, AssetBucketError | RangeNotSatisfiable> {
    return run("get", key, () =>
      Effect.flatMap(read(key, range), (found) =>
        Effect.transposeOption(Option.map(found, (object) => readable(object, range))),
      ),
    ).pipe(
      Effect.flatMap((found) =>
        Effect.transposeOption(Option.map(found, (result) => Effect.fromResult(result))),
      ),
    );
  }

  const list = ({ prefix = "", after, limit = largestPage }: ListOptions = {}) => {
    if (!Number.isInteger(limit) || limit < 1 || limit > largestPage)
      return Effect.die(
        new Error(`limit must be an integer from 1 to ${largestPage}, not ${limit}`),
      );

    const request: ListRequest = { prefix, after: after === "" ? undefined : after, limit };

    return Effect.suspend((): Effect.Effect<KeyPage, E | ListingRefusal | UnaddressableKey> =>
      isPartOfKey(prefix) && isPartOfKey(after ?? "")
        ? Effect.flatMap(store.list(request), (listed) => pageOf(listed, request))
        : Effect.fail(new UnaddressableKey()),
    ).pipe(Redaction.recorded(bucket.id, "list", { kind, attributes: attributes?.("list") }));
  };

  return bucket.of({
    put: (input) => storing("put", input, (given) => store.put(given)),
    create: (input) =>
      storing("create", input, (given) => created(store.create(given))).pipe(
        Effect.flatMap((result) => Effect.fromResult(result)),
      ),
    get,
    head: (key) => run("head", key, () => store.head(key)),
    delete: (key) => run("delete", key, () => store.delete(key)),
    list,
  });
};

/**
 * The keys of a bucket in the order of `keyOrder`, a page of `list` at a time.
 * They are not of one moment: the key of an object that is stored or deleted
 * meanwhile is there or not.
 *
 * ```ts
 * AssetBucket.keys(Uploads, { prefix: "invoices/" }).pipe(Stream.runForEach(check))
 * ```
 */
export const keys = <Self, Id extends string>(
  bucket: Tag<Self, Id>,
  { after, ...options }: ListOptions = {},
): Stream.Stream<string, AssetBucketError, Self> =>
  Stream.unwrap(
    Effect.map(bucket, ({ list }) =>
      Stream.paginate(after, (from) =>
        Effect.map(list({ ...options, after: from }), (page) => [page.keys, page.next] as const),
      ),
    ),
  );
