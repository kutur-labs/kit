import type { ListedKeys } from "./listing.ts";
import type { Objects } from "@alchemy.run/cloudflare/R2";

import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import { IncompleteListing, isWellFormed } from "./listing.ts";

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

/** What the answers of R2 to one listing say, over its API or through its binding. */
export const listingOf = (limit: number) => {
  let isFullAndSilent = false;

  return {
    /** Why what the API of R2 answers with is not handed on to a client, if it is not. */
    refusalOfBody: (body: Uint8Array): IncompleteListing | undefined => {
      const answer = Option.flatMap(decodeText(body), decodeAnswer);

      if (Option.isNone(answer)) return new IncompleteListing();

      // The clients of Cloudflare take one without a cursor for the last page. A full one that says
      // no more can as well be cut, and to ask for the next costs a request at most, as that
      // begins after the last key and not at a cursor.
      isFullAndSilent =
        answer.value.success &&
        answer.value.result_info?.is_truncated === undefined &&
        answer.value.result.length === limit;

      return undefined;
    },
    /** The keys in what a client of R2 answers with. Fails unless it says whether and where it goes on. */
    keysOf: (answer: Objects): Effect.Effect<ListedKeys, IncompleteListing> =>
      decodeBinding(answer).pipe(
        Effect.map(({ objects, truncated }) => ({
          keys: objects.map(({ key }) => key),
          goesOn: truncated || isFullAndSilent,
        })),
        Effect.mapError(() => new IncompleteListing()),
      ),
  };
};
