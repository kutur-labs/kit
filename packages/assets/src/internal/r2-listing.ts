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
} from "./listing.ts";

// What a listing of R2 says is checked as R2 wrote it. The HTTP client of alchemy gives
// an object without a key an empty one, and takes a listing that goes on and does not
// say where for one that ends, so its result does not tell a page that lacks keys.

// R2 has its keys in UTF-8, so one with half a pair is not what it stored.
const Key = Schema.NonEmptyString.check(Schema.makeFilter(isWellFormed));

const Keys = Schema.Array(Schema.Struct({ key: Key }));

/** What stands for the keys that start with it. Nobody asked for that. */
const NoPrefixes = Schema.optional(Schema.NullOr(Schema.Tuple([])));

/** Where a listing goes on, which one that ends says nothing of. */
const nowhere = Schema.optional(Schema.NullOr(Schema.Literal("")));

const Binding = Schema.Union([
  Schema.Struct({
    objects: Keys,
    delimitedPrefixes: NoPrefixes,
    truncated: Schema.Literal(true),
    cursor: Schema.NonEmptyString,
  }),
  Schema.Struct({
    objects: Keys,
    delimitedPrefixes: NoPrefixes,
    truncated: Schema.Literal(false),
    cursor: nowhere,
  }),
]);

const decodeBinding = Schema.decodeUnknownEffect(Binding);

// Its schema has the info, and each field in it, as optional.
// https://developers.cloudflare.com/api/resources/r2/subresources/buckets/subresources/objects/methods/list/
const Info = Schema.Union([
  Schema.Struct({
    is_truncated: Schema.Literal(true),
    cursor: Schema.NonEmptyString,
    delimited: NoPrefixes,
  }),
  Schema.Struct({
    is_truncated: Schema.optional(Schema.Literal(false)),
    cursor: nowhere,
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

  // The clients of Cloudflare take one without a cursor for the last page. A full one that says
  // no more can as well be cut, and nothing says where to go on.
  return info?.is_truncated === undefined && result.length >= largestAnswer
    ? new IncompleteListing()
    : undefined;
};

/** One answer of R2 to a listing. It has more where there is a cursor for the next. */
interface Answered {
  readonly keys: ReadonlyArray<string>;
  readonly next: string | undefined;
}

/**
 * The keys in one answer, and where R2 goes on after it. Fails unless the answer says that, and
 * for one that comes back to a place it was at, which would never end.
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

      if (!keys.every((key) => key.startsWith(prefix))) return Effect.fail(new UnexpectedListing());

      return next !== undefined && past.has(next)
        ? Effect.fail(new IncompleteListing())
        : Effect.succeed({ keys, next });
    }),
  );

/**
 * The keys that a listing asks for, from all that R2 has under its prefix.
 *
 * R2 does not say in which order it lists. Its documentation has "ordered
 * lexicographically" and no more, and what buckets answer with differs: some sort by the
 * bytes of a key, and some have `a/1` after `a/10`, as if each key ended in `:7e`. So no key
 * tells which others have been listed: after `a/10`, a page that ends says nothing of `a/1`, and
 * one that starts after a key can lack others that belong there. What R2 documents is that a
 * cursor goes on where an answer ended, so all answers are read, and the first keys in the order
 * of a listing are kept.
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

    // One more than the page has tells whether others follow.
    kept = listedFrom([...kept, ...keys], { ...request, limit: request.limit + 1 }).keys;
    cursor = next;

    if (next !== undefined) past.add(next);
  } while (cursor !== undefined);

  return listedFrom(kept, request);
});
