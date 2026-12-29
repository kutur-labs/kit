import type { ListRequest } from "./listing.ts";
import type { Objects } from "@alchemy.run/cloudflare/R2";

import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import {
  IncompleteListing,
  isWellFormed,
  largestPage,
  listedFrom,
  UnexpectedListing,
  UnorderedListing,
} from "./listing.ts";

// What a listing of R2 says is checked as R2 wrote it. The HTTP client of alchemy gives
// an object without a key an empty one, and takes a listing that goes on and does not
// say where for one that ends, so its result does not tell a page that lacks keys.

// R2 has its keys in UTF-8, so one with half a pair is not what it stored. A cursor goes back to R2
// in an address, where `URLSearchParams` has U+FFFD in place of the half, and so another cursor.
// https://url.spec.whatwg.org/#dom-urlsearchparams-append
const WholeText = Schema.NonEmptyString.check(Schema.makeFilter(isWellFormed));

const Keys = Schema.Array(Schema.Struct({ key: WholeText }));

/** What stands for the keys that start with it. Nobody asked for that. */
const NoPrefixes = Schema.optional(Schema.NullOr(Schema.Tuple([])));

/** Where a listing goes on, which one that ends says nothing of. */
const nowhere = Schema.optional(Schema.NullOr(Schema.Literal("")));

const Binding = Schema.Union([
  Schema.Struct({
    objects: Keys,
    delimitedPrefixes: NoPrefixes,
    truncated: Schema.Literal(true),
    cursor: WholeText,
  }),
  Schema.Struct({
    objects: Keys,
    delimitedPrefixes: NoPrefixes,
    truncated: Schema.Literal(false),
    cursor: nowhere,
  }),
]);

const decodeBinding = Schema.decodeUnknownEffect(Binding);

/**
 * The most keys an answer can have, which R2 need not say. A request can ask for 1 at least, and an
 * answer that can have none is empty whatever is in the bucket.
 */
const PerPage = Schema.optional(Schema.NullOr(Schema.Int.check(Schema.isGreaterThanOrEqualTo(1))));

// Its schema has the info, and each field in it, as optional.
// https://developers.cloudflare.com/api/resources/r2/subresources/buckets/subresources/objects/methods/list/
const Info = Schema.Union([
  Schema.Struct({
    is_truncated: Schema.Literal(true),
    cursor: WholeText,
    per_page: PerPage,
    delimited: NoPrefixes,
  }),
  Schema.Struct({
    is_truncated: Schema.optional(Schema.Literal(false)),
    cursor: nowhere,
    per_page: PerPage,
    delimited: NoPrefixes,
  }),
]);

const Page = Schema.Struct({
  success: Schema.Literal(true),
  result: Keys,
  result_info: Schema.optional(Schema.NullOr(Info)),
});

// The client says what an error of the API is.
const Answer = Schema.Union([Schema.Struct({ success: Schema.Literal(false) }), Page]);

const decodeAnswer = Schema.decodeUnknownOption(Schema.fromJsonString(Answer));

// `Response.text()` has a mark in place of each byte that is none of UTF-8, and so another key.
const decodeText = Option.liftThrowable((body: Uint8Array) =>
  new TextDecoder("utf-8", { fatal: true }).decode(body),
);

/** The most keys R2 is asked for at once. It can answer with fewer and go on. */
export const largestAnswer = largestPage;

/** Why what the API of R2 answers a listing with is not handed on to a client, if it is not. */
export const refusalOfBody = (body: Uint8Array): IncompleteListing | undefined => {
  const answer = Option.flatMap(decodeText(body), decodeAnswer);

  if (Option.isNone(answer)) return new IncompleteListing();

  if (!answer.value.success) return undefined;

  const { result, result_info: info } = answer.value;

  const most = info?.per_page ?? Infinity;

  // An answer with as many keys as it can have ends a listing only if it says that it is not
  // truncated, or has no `result_info`. On 2026-12-29 the last answer of R2 to a listing had the two
  // keys it was asked for and no `result_info`, and the one before it said that it was truncated and
  // had a cursor. An answer that has `result_info`, and does not say there whether it is truncated,
  // was not seen. With as many keys as it can have it could be cut, so it is refused.
  const isFullAndUnclear =
    info !== undefined &&
    info?.is_truncated === undefined &&
    result.length === Math.min(most, largestAnswer);

  return isFullAndUnclear || result.length > most ? new IncompleteListing() : undefined;
};

const inNfc = (text: string) => text.normalize("NFC");

/**
 * Whether R2 may have a key under a prefix. It has two keys that are one in NFC for one object, and
 * lists a key as it was uploaded, so the prefix can be there in another spelling than in the key.
 * A bucket can also be set to keep keys as bytes, where only the same spelling counts.
 *
 * What a page has is decided by `listedFrom`, which goes by the spelling of the prefix alone.
 *
 * https://developers.cloudflare.com/r2/reference/unicode-interoperability/
 */
const isUnder = (key: string, prefix: string) =>
  key.startsWith(prefix) || inNfc(key).startsWith(inNfc(prefix));

/** One answer of R2 to a listing. It has more where there is a cursor for the next. */
interface Answered {
  readonly keys: ReadonlyArray<string>;
  readonly next: string | undefined;
}

/**
 * The keys in one answer, and where R2 goes on after it. Fails unless the answer says that, for
 * one that comes back to a place it was at, which would never end, and for one with more keys than
 * R2 was asked for.
 */
const readAnswer = (
  answer: Objects,
  prefix: string,
  past: ReadonlySet<string>,
): Effect.Effect<Answered, IncompleteListing | UnexpectedListing> =>
  decodeBinding(answer).pipe(
    Effect.mapError(() => new IncompleteListing()),
    Effect.flatMap(({ objects, truncated, cursor }): ReturnType<typeof readAnswer> => {
      const keys = objects.map(({ key }) => key);
      const next = truncated ? cursor : undefined;

      if (keys.length > largestAnswer || !keys.every((key) => isUnder(key, prefix)))
        return Effect.fail(new UnexpectedListing());

      return next !== undefined && past.has(next)
        ? Effect.fail(new IncompleteListing())
        : Effect.succeed({ keys, next });
    }),
  );

/**
 * The keys that a listing asks for, from all that R2 has under its prefix.
 *
 * R2 does not say in which order it lists. Its documentation has "ordered lexicographically" and
 * no more. One bucket that was measured had `IMG_0000000.jpg` after `IMG_0000000.jpg.orig`, and the
 * rule fitted to its listings sorts each key as if it ended in `:7e`, so `a/1` after `a/10`. In such
 * an order no key tells which others have been listed: after `a/10`, an answer that ends says
 * nothing of `a/1`, and one that starts after a key can lack others that belong there. What R2
 * documents is that a cursor goes on where an answer ended, so all answers are read, and the first
 * keys in the order of a listing are kept.
 *
 * Only those and the cursors are remembered, so a key that R2 has twice is seen where it belongs
 * to the page, and not where it is before or past it.
 *
 * https://developers.cloudflare.com/r2/api/workers/workers-api-reference/#r2listoptions
 * https://github.com/varveio/swath/pull/703
 */
export const listedBy = Effect.fnUntraced(function* <E>(
  ask: (cursor: string | undefined) => Effect.Effect<Objects, E>,
  request: ListRequest,
) {
  const past = new Set<string>();
  let kept: ReadonlyArray<string> = [];
  let cursor: string | undefined;

  do {
    const { keys, next } = yield* Effect.flatMap(ask(cursor), (answer) =>
      readAnswer(answer, request.prefix, past),
    );

    // One more than the page has tells whether others follow, or the last one is there twice.
    kept = listedFrom([...kept, ...keys], { ...request, limit: request.limit + 1 }).keys;
    cursor = next;

    if (next !== undefined) past.add(next);
  } while (cursor !== undefined);

  // To go on after a key that is there twice would tell of a page that need not be there.
  return kept.some((key, index) => key === kept[index - 1])
    ? yield* new UnorderedListing()
    : listedFrom(kept, request);
});
