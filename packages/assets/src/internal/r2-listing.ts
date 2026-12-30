import type { ListedKeys } from "./listing.ts";
import type { Objects } from "@alchemy.run/cloudflare/R2";

import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Schema from "effect/Schema";

import { IncompleteListing, isWellFormed } from "./listing.ts";

const WholeText = Schema.NonEmptyString.check(Schema.makeFilter(isWellFormed));

const Keys = Schema.Array(Schema.Struct({ key: WholeText }));

const NoPrefixes = Schema.optional(Schema.NullOr(Schema.Tuple([])));

const Nowhere = Schema.optional(Schema.NullOr(Schema.Literal("")));

const PerPage = Schema.optional(Schema.NullOr(Schema.Int.check(Schema.isGreaterThanOrEqualTo(1))));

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
    cursor: Nowhere,
  }),
]);

const decodeBinding = Schema.decodeUnknownEffect(Binding);

const Info = Schema.Union([
  Schema.Struct({
    is_truncated: Schema.Literal(true),
    cursor: WholeText,
    per_page: PerPage,
    delimited: NoPrefixes,
  }),
  Schema.Struct({
    is_truncated: Schema.optional(Schema.Literal(false)),
    cursor: Nowhere,
    per_page: PerPage,
    delimited: NoPrefixes,
  }),
]);

const Answer = Schema.Union([
  Schema.Struct({ success: Schema.Literal(false) }),
  Schema.Struct({
    success: Schema.Literal(true),
    result: Keys,
    result_info: Schema.optional(Schema.NullOr(Info)),
  }),
]);

const decodeAnswer = Schema.decodeUnknownOption(Schema.fromJsonString(Answer));

const decodeText = Option.liftThrowable((body: Uint8Array) =>
  new TextDecoder("utf-8", { fatal: true }).decode(body),
);

/** Refuses malformed or truncated-without-cursor R2 REST listing envelopes. */
export const refusalOfBody = (body: Uint8Array): IncompleteListing | undefined => {
  const answer = Option.flatMap(decodeText(body), decodeAnswer);

  if (Option.isNone(answer)) return new IncompleteListing();

  if (!answer.value.success) return undefined;

  const { result, result_info: info } = answer.value;
  const most = info?.per_page ?? Infinity;

  return result.length > most ? new IncompleteListing() : undefined;
};

/** Validates one R2 `list` response and returns its keys plus opaque cursor. */
export const pageFromR2 = (objects: Objects): Effect.Effect<ListedKeys, IncompleteListing> =>
  Effect.mapBoth(decodeBinding(objects), {
    onFailure: () => new IncompleteListing(),
    onSuccess: ({ objects: items, truncated, cursor }) => ({
      keys: items.map(({ key }) => key),
      next: truncated ? cursor : undefined,
    }),
  });
