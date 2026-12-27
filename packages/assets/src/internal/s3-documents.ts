import type { Requirements } from "./client.ts";

import * as DateTime from "effect/DateTime";
import * as Effect from "effect/Effect";
import * as Xml from "effect/encoding/Xml";
import * as HashSet from "effect/HashSet";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientError from "effect/http/HttpClientError";
import * as HttpClientResponse from "effect/http/HttpClientResponse";
import * as Option from "effect/Option";
import * as Order from "effect/Order";
import * as Predicate from "effect/Predicate";
import * as Ref from "effect/Ref";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import {
  IncompleteListing,
  keyOrder,
  type ListedKeys,
  type ListRequest,
  UnexpectedListing,
  UnorderedListing,
} from "./listing.ts";

// The S3 client gives what it could read of an answer that is not whole, down to
// the text of a document that was cut: it reads any word but `true` as false, and
// takes a missing list for an empty one. A list that lacks keys looks like a
// bucket without them, so listings are read here, from the document itself.

/** More than 1000 of the longest keys take, whose characters can each be an entity such as `&amp;`. */
const longest = "8 MiB";

/** The body of an answer. Fails past the limit, as its beginning alone can say something else. */
const bodyOf = (response: HttpClientResponse.HttpClientResponse) =>
  Stream.limitBytes(response.stream, longest, () =>
    Stream.fail(
      new HttpClientError.HttpClientError({
        reason: new HttpClientError.DecodeError({ request: response.request, response }),
      }),
    ),
  ).pipe(
    Stream.mkUint8Array,
    Effect.catchReason("HttpClientError", "EmptyBodyError", () => Effect.succeed(new Uint8Array())),
  );

/**
 * The document the storage answers a request of the S3 client with. The client
 * signs and sends the request, sends it again and says what a refusal is.
 */
const answeredWith = Effect.fnUntraced(function* <E>(
  request: Effect.Effect<unknown, E, Requirements>,
) {
  const last = yield* Ref.make(new Uint8Array());

  yield* Effect.updateService(request, HttpClient.HttpClient, (client) =>
    HttpClient.transformResponse(
      client,
      Effect.flatMap((response) =>
        Effect.map(
          Effect.tap(bodyOf(response), (body) => Ref.set(last, body)),
          // The body of the first one is read.
          (body) =>
            HttpClientResponse.fromWeb(
              response.request,
              new Response(body.length === 0 ? null : body, response),
            ),
        ),
      ),
    ),
  );

  return yield* Effect.mapError(
    Effect.fromResult(Xml.parse(yield* Ref.get(last), { namespaces: "strict" })),
    () => new IncompleteListing(),
  );
});

/** A field that is there once, with one text and nothing else in it. */
const once = <Text extends Schema.Constraint>(text: Text) => Schema.Tuple([Schema.Tuple([text])]);

/** A field that is left out or empty. */
const nothing = [Schema.Tuple([]), Schema.Tuple([Schema.Tuple([])])] as const;

/** Where the next answer goes on, which one that ends says nothing of. */
const Next = Schema.Union([...nothing, once(Schema.NonEmptyString)]);

const Flag = once(Schema.Literals(["true", "false"]));

/** The elements of a name right in another one, in the namespace of that. */
const named = (parent: Xml.Element, name: string) =>
  Xml.children(parent, `{${parent.namespace ?? ""}}${name}`);

/** What is in each of them: texts and elements. */
const contentsOf = (parent: Xml.Element, name: string) =>
  named(parent, name).map(({ children }) => children);

/**
 * Whether a document has something with elements in it that is not one of its
 * items, or that has another namespace, as either could be an item. Some
 * storages add texts and numbers of their own.
 */
const hasOthers = ({ children, namespace }: Xml.Element, item: string) =>
  children.some((child) =>
    Predicate.isString(child)
      ? child.trim() !== ""
      : child.namespace !== namespace ||
        (child.localName !== item && !child.children.every(Predicate.isString)),
  );

/**
 * Whether a document says of a field what was asked for. S3 repeats the request
 * in its answer, and a storage may leave that out or empty.
 */
const says = (document: Xml.Element, name: string, isAsked: (text: string) => boolean) => {
  const [first = [], ...others] = contentsOf(document, name);

  return others.length === 0 && first.every((text) => Predicate.isString(text) && isAsked(text));
};

const saysNothing = (document: Xml.Element, names: ReadonlyArray<string>) =>
  names.every((name) => says(document, name, () => false));

const isWhole = (whole: boolean) => (whole ? Effect.void : Effect.fail(new IncompleteListing()));

const isAnswer = (answers: boolean) =>
  answers ? Effect.void : Effect.fail(new UnexpectedListing());

const decodeKeys = Schema.decodeUnknownEffect(
  Schema.Struct({
    name: Schema.Literal("ListBucketResult"),
    hasOthers: Schema.Literal(false),
    IsTruncated: Flag,
    KeyCount: once(Schema.String),
    /** The key of each object. */
    Contents: Schema.Array(once(Schema.NonEmptyString)),
    NextContinuationToken: Next,
    /** What stands for the keys that start with it. Nobody asked for that. */
    CommonPrefixes: Schema.Tuple([]),
  }),
);

const isPositive = (text: string) => /^[1-9]\d*$/u.test(text);

/**
 * The keys in the answer to a `ListObjectsV2` for a bucket. Fails unless the
 * answer is whole, is about what was asked and counts the keys it has.
 *
 * No request has a token, so an answer that names one is of another request. Only
 * with `repeatsStartAfterAsToken` can it name the key that was asked for: where
 * tokens are opaque, the same text can stand for a later place, and the keys before
 * that would look like missing ones.
 */
export const listedKeys = Effect.fnUntraced(function* <E>(
  request: Effect.Effect<unknown, E, Requirements>,
  bucket: string,
  { prefix, after = "" }: ListRequest,
  repeatsStartAfterAsToken: boolean,
) {
  const document = yield* answeredWith(request);

  const {
    IsTruncated: [[isTruncated]],
    KeyCount: [[count]],
    Contents,
    NextContinuationToken,
  } = yield* decodeKeys({
    name: document.localName,
    hasOthers: hasOthers(document, "Contents"),
    IsTruncated: contentsOf(document, "IsTruncated"),
    KeyCount: contentsOf(document, "KeyCount"),
    Contents: named(document, "Contents").map((object) => contentsOf(object, "Key")),
    NextContinuationToken: contentsOf(document, "NextContinuationToken"),
    CommonPrefixes: contentsOf(document, "CommonPrefixes"),
  }).pipe(Effect.mapError(() => new IncompleteListing()));

  const goesOn = isTruncated === "true";
  const saysWhere = NextContinuationToken.flat().length > 0;

  // The count is compared as a text, as a number can be read from many.
  yield* isWhole(count === String(Contents.length) && goesOn === saysWhere);

  const repeats =
    repeatsStartAfterAsToken &&
    contentsOf(document, "StartAfter").some((texts) => texts.length === 1 && texts[0] === after);

  yield* isAnswer(
    says(document, "Name", (text) => text === bucket) &&
      says(document, "Prefix", (text) => text === prefix) &&
      says(document, "StartAfter", (text) => text === after) &&
      // A token is the answer to a request with one, unless the answer also names the key it begins after.
      says(document, "ContinuationToken", (text) => repeats && text === after) &&
      // One that may have no key ends without any, whatever the bucket has.
      says(document, "MaxKeys", (text) => isPositive(text) && Contents.length <= Number(text)) &&
      // Those of requests nobody made, such as for keys in another encoding.
      saysNothing(document, ["Delimiter", "EncodingType", "Marker", "NextMarker"]),
  );

  const listed: ListedKeys = { keys: Contents.map(([[key]]) => key), goesOn };

  return listed;
});

/** What tells an upload in parts from every other one, and where a listing of them goes on. */
interface UploadName {
  readonly key: string;
  readonly uploadId: string;
}

/** An upload in parts that has not ended. */
export interface UnfinishedUpload extends UploadName {
  readonly initiated: DateTime.Utc;
}

/**
 * Where a listing of uploads goes on, and what it had of the key it is at. The keys of a listing
 * never go back, so it can have nothing of those before again.
 */
export interface UploadsPlace extends UploadName {
  /** Each place it was at under this key, this one included. */
  readonly visited: HashSet.HashSet<UploadName>;
  /** The uploads it had under this key. */
  readonly listed: HashSet.HashSet<UploadName>;
}

export interface ListedUploads {
  readonly uploads: ReadonlyArray<UnfinishedUpload>;
  /** None for a listing that ends. */
  readonly next: Option.Option<UploadsPlace>;
}

/** Whether a day and a time are read as they are written, down to the second. */
const isInCalendar = (text: string) =>
  Option.exists(
    DateTime.make(text),
    (read) => DateTime.formatIso(read).slice(0, 19) === text.slice(0, 19),
  );

// A date without a time, or a year alone, would be read too, and make an upload old. So
// would a day that its month does not have, as one of the month after it.
const Timestamp = Schema.String.check(
  Schema.isPattern(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z$/u),
  Schema.makeFilter(isInCalendar),
).pipe(Schema.decodeTo(Schema.DateTimeUtcFromString));

const decodeUploads = Schema.decodeUnknownEffect(
  Schema.Struct({
    name: Schema.Literal("ListMultipartUploadsResult"),
    hasOthers: Schema.Literal(false),
    IsTruncated: Flag,
    Upload: Schema.Array(
      Schema.Struct({
        Key: once(Schema.NonEmptyString),
        UploadId: once(Schema.NonEmptyString),
        Initiated: once(Timestamp),
      }),
    ),
    NextKeyMarker: Next,
    NextUploadIdMarker: Next,
  }),
);

/** Which uploads of a bucket to list. */
export interface UploadsRequest {
  /** What the key of each starts with. Empty for every upload. */
  readonly prefix: string;
  readonly after: Option.Option<UploadsPlace>;
}

const isNotBefore = Order.isGreaterThanOrEqualTo(keyOrder);

/**
 * The uploads in the answer to a `ListMultipartUploads` for a bucket. Fails
 * unless the answer is whole, is about what was asked, goes on from there and has
 * no upload that was listed before: whoever gets it drops what is in it, by its
 * date, and one that is listed twice can have two.
 */
export const listedUploads = Effect.fnUntraced(function* <E>(
  request: Effect.Effect<unknown, E, Requirements>,
  bucket: string,
  { prefix, after }: UploadsRequest,
) {
  const document = yield* answeredWith(request);

  const { IsTruncated, Upload, NextKeyMarker, NextUploadIdMarker } = yield* decodeUploads({
    name: document.localName,
    hasOthers: hasOthers(document, "Upload"),
    IsTruncated: contentsOf(document, "IsTruncated"),
    Upload: named(document, "Upload").map((upload) => ({
      Key: contentsOf(upload, "Key"),
      UploadId: contentsOf(upload, "UploadId"),
      Initiated: contentsOf(upload, "Initiated"),
    })),
    NextKeyMarker: contentsOf(document, "NextKeyMarker"),
    NextUploadIdMarker: contentsOf(document, "NextUploadIdMarker"),
  }).pipe(Effect.mapError(() => new IncompleteListing()));

  const uploads = Upload.map(
    ({ Key: [[key]], UploadId: [[uploadId]], Initiated: [[initiated]] }): UnfinishedUpload => ({
      key,
      uploadId,
      initiated,
    }),
  );

  const nowhere = HashSet.empty<UploadName>();

  const asked = Option.getOrElse(after, (): UploadsPlace => ({
    key: "",
    uploadId: "",
    visited: nowhere,
    listed: nowhere,
  }));

  yield* isAnswer(
    says(document, "Bucket", (text) => text === bucket) &&
      says(document, "Prefix", (text) => text === prefix) &&
      says(document, "KeyMarker", (text) => text === asked.key) &&
      says(document, "UploadIdMarker", (text) => text === asked.uploadId) &&
      saysNothing(document, ["Delimiter", "EncodingType"]) &&
      uploads.every(({ key }) => key.startsWith(prefix)),
  );

  // One that has more uploads than it says it may have contradicts itself.
  yield* isWhole(
    says(document, "MaxUploads", (text) => isPositive(text) && uploads.length <= Number(text)),
  );

  const [[goesOn]] = IsTruncated;

  const markers =
    goesOn === "true"
      ? Option.all({
          key: Option.fromUndefinedOr(NextKeyMarker.flat()[0]),
          uploadId: Option.fromUndefinedOr(NextUploadIdMarker.flat()[0]),
        })
      : Option.none();

  const keys = [
    asked.key,
    ...uploads.map(({ key }) => key),
    ...Option.toArray(Option.map(markers, ({ key }) => key)),
  ];

  yield* keys.every((key, index) => isNotBefore(key, keys[index - 1] ?? ""))
    ? Effect.void
    : Effect.fail(new UnorderedListing());

  const listed = HashSet.union(
    asked.listed,
    HashSet.fromIterable(uploads.map(({ key, uploadId }): UploadName => ({ key, uploadId }))),
  );

  const isListedOnce = HashSet.size(listed) === HashSet.size(asked.listed) + uploads.length;

  // An upload id says nothing of its place, as each storage makes them in its own way. A listing
  // that goes on from a place it was at, or after no upload, could do so for ever.
  const next = Option.map(
    Option.filter(markers, (place) => uploads.length > 0 && !HashSet.has(asked.visited, place)),
    (place): UploadsPlace => {
      const isOfKey = ({ key }: UploadName) => key === place.key;

      return {
        ...place,
        visited: HashSet.add(HashSet.filter(asked.visited, isOfKey), place),
        listed: HashSet.filter(listed, isOfKey),
      };
    },
  );

  yield* isWhole(isListedOnce && (goesOn === "false" || Option.isSome(next)));

  const answer: ListedUploads = { uploads, next };

  return answer;
});
