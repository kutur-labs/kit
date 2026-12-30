import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Order from "effect/Order";

import { maxKeyBytes } from "./url.ts";

/** The most keys a page can have, as in S3 and R2. */
export const largestPage = 1000;

/** Which keys of a bucket a store is asked for. */
export interface ListRequest {
  /** What each key starts with. Empty for every key. */
  readonly prefix: string;
  /** Opaque cursor returned as `next` by the previous page. */
  readonly cursor?: string | undefined;
  /** How many keys to answer with at most: 1 to 1000. */
  readonly limit: number;
}

/** Keys a store has in its native listing order. */
export interface ListedKeys {
  readonly keys: ReadonlyArray<string>;
  /** Opaque cursor for the next page, if more keys follow. */
  readonly next?: string | undefined;
}

/** Keys of a bucket. */
export interface KeyPage {
  readonly keys: ReadonlyArray<string>;
  /** Opaque cursor for the next page. None where there are no more keys. */
  readonly next: Option.Option<string>;
}

/**
 * The storage did not say all that a listing has to: its answer was cut, has an
 * object without a key, has no count or another than of the keys in it, or does
 * not say whether and where it goes on.
 */
export class IncompleteListing extends Data.TaggedError("IncompleteListing") {}

/** The storage listed something else than it was asked for, such as another bucket or prefix. */
export class UnexpectedListing extends Data.TaggedError("UnexpectedListing") {}

/**
 * The storage listed keys in no order, or one of them twice, so the page after them could leave
 * some out.
 */
export class UnorderedListing extends Data.TaggedError("UnorderedListing") {}

export type ListingRefusal = IncompleteListing | UnexpectedListing | UnorderedListing;

/**
 * Where a unit of UTF-16 is in the order of code points: the halves of the pairs
 * for those past `U+FFFF` come after all others.
 */
const rank = (unit: number) => {
  if (unit >= 0xe0_00) return unit - 0x8_00;

  return unit >= 0xd8_00 ? unit + 0x20_00 : unit;
};

/**
 * The order in which memory and filesystem buckets list keys: that of their bytes
 * in UTF-8, which is that of code points. `<` compares units of UTF-16, which has
 * an emoji before some characters that UTF-8 has after it.
 */
export const keyOrder: Order.Order<string> = Order.make((one, other) => {
  const shared = Math.min(one.length, other.length);
  let index = 0;

  while (index < shared && one.charCodeAt(index) === other.charCodeAt(index)) index += 1;

  return index === shared
    ? Order.Number(one.length, other.length)
    : Order.Number(rank(one.charCodeAt(index)), rank(other.charCodeAt(index)));
});

const isAfter = Order.isGreaterThan(keyOrder);

/** Whether a text has only whole characters, and no half of a pair, which UTF-8 has no bytes for. */
export const isWellFormed = (text: string) => !/\p{Surrogate}/u.test(text);

/** Whether a listing can be asked for the text: the bytes a key can have, and all of them characters. */
export const isPartOfKey = (text: string) =>
  isWellFormed(text) && new TextEncoder().encode(text).length <= maxKeyBytes;

/** The answer of a store that has all its keys at hand, such as one in memory. */
export const listedFrom = (
  keys: Iterable<string>,
  { prefix, cursor, limit }: ListRequest,
): ListedKeys => {
  const found = [...keys]
    .filter((key) => key.startsWith(prefix) && (cursor === undefined || isAfter(key, cursor)))
    .sort(keyOrder);

  const page = found.slice(0, limit);

  return { keys: page, next: found.length > limit ? page.at(-1) : undefined };
};

/**
 * The page a store answered with. Whoever lists keys can take one that is not
 * there for missing, so an answer that leaves room for doubt is refused.
 */
export const pageOf = (
  { keys, next }: ListedKeys,
  { prefix, limit }: ListRequest,
): Effect.Effect<KeyPage, ListingRefusal> => {
  if (keys.includes("") || next === "") return Effect.fail(new IncompleteListing());

  if (keys.length > limit || !keys.every((key) => key.startsWith(prefix)))
    return Effect.fail(new UnexpectedListing());

  return Effect.succeed({ keys, next: Option.fromUndefinedOr(next) });
};
