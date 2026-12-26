import type { ListedKeys } from "./listing.ts";
import type { Objects } from "@alchemy.run/cloudflare/R2";

import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import { IncompleteListing } from "./listing.ts";

// What a listing of R2 says is checked as R2 wrote it. The HTTP client of alchemy gives
// an object without a key an empty one, and takes a listing that goes on and does not
// say where for one that ends, so its result does not tell a page that lacks keys.

const Keys = Schema.Array(Schema.Struct({ key: Schema.NonEmptyString }));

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

/** The keys in what a client of R2 answers with. Fails unless it says whether and where it goes on. */
export const listedObjects = (answer: Objects): Effect.Effect<ListedKeys, IncompleteListing> =>
  decodeBinding(answer).pipe(
    Effect.map(({ objects, truncated }) => ({
      keys: objects.map(({ key }) => key),
      goesOn: truncated,
    })),
    Effect.mapError(() => new IncompleteListing()),
  );

// https://developers.cloudflare.com/api/resources/r2/subresources/buckets/subresources/objects/methods/list/
const Answer = Schema.Union([
  // The client says what an error of the API is.
  Schema.Struct({ success: Schema.Literal(false) }),
  Schema.Struct({
    result: Keys,
    result_info: Schema.Union([
      Schema.Struct({
        is_truncated: Schema.Literal(true),
        cursor: Schema.NonEmptyString,
        delimited: NoPrefixes,
      }),
      Schema.Struct({
        is_truncated: Schema.Literal(false),
        cursor: nowhere,
        delimited: NoPrefixes,
      }),
    ]),
  }),
]);

const decodeAnswer = Schema.decodeUnknownOption(Schema.fromJsonString(Answer));

/** Why the text the API of R2 answers a listing with is not handed on to a client, if it is not. */
export const listingRefusal = (text: string): IncompleteListing | undefined =>
  Option.isSome(decodeAnswer(text)) ? undefined : new IncompleteListing();
