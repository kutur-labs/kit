import * as ByteSize from "effect/ByteSize";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Stream from "effect/Stream";

import { cancel, slice } from "./bytes.ts";

/**
 * A part to read of an object: `length` bytes from `offset`, all from there
 * without a length, or its last `suffix` bytes. A part that goes past the end
 * of the object ends there.
 */
export type ByteRange =
  | {
      readonly offset: ByteSize.ByteSize;
      readonly length?: ByteSize.ByteSize | undefined;
      readonly suffix?: undefined;
    }
  | {
      readonly suffix: ByteSize.ByteSize;
      readonly offset?: undefined;
      readonly length?: undefined;
    };

/** The bytes a range has of an object. */
export interface Part {
  readonly offset: ByteSize.ByteSize;
  readonly length: ByteSize.ByteSize;
}

/** The storage answered with another part than it was asked for, or did not say which. */
export class UnexpectedRange extends Data.TaggedError("UnexpectedRange") {}

/** What a range has of an object of this size. None where it has no byte of it. */
export const partOf = (range: ByteRange, size: ByteSize.ByteSize): Option.Option<Part> => {
  const rest = (offset: ByteSize.ByteSize) =>
    Option.getOrElse(ByteSize.subtract(size, offset), () => ByteSize.zero);

  const offset = range.suffix === undefined ? range.offset : rest(range.suffix);

  const length =
    range.length === undefined ? rest(offset) : ByteSize.min(range.length, rest(offset));

  return length === ByteSize.zero ? Option.none() : Option.some({ offset, length });
};

/** An object as a store or a bucket answers with it. */
interface Answered<E> {
  readonly info: { readonly size: ByteSize.ByteSize };
  readonly range?: Part | undefined;
  readonly body: Stream.Stream<Uint8Array, E>;
}

/** What a read asked for of an object: its bytes, and how many there must be. */
interface Selected<E> {
  readonly range: Part | undefined;
  readonly length: ByteSize.ByteSize;
  readonly body: Stream.Stream<Uint8Array, E>;
}

/**
 * What was asked for, of the object that a read was answered with. It follows
 * from the range that was asked for and the size of the object, and not from
 * the range of the answer, which must be the same. A part is cut from an
 * object that was answered with as a whole. None where the object has no byte
 * of the range. The body is closed where it is not returned.
 */
export const select = <E>(
  { info, range: held, body }: Answered<E>,
  asked: ByteRange | undefined,
): Effect.Effect<Option.Option<Selected<E>>, UnexpectedRange> => {
  const refuse = Effect.andThen(cancel(body), Effect.fail(new UnexpectedRange()));

  if (asked === undefined)
    return held === undefined
      ? Effect.succeedSome({ range: undefined, length: info.size, body })
      : refuse;

  return Option.match(partOf(asked, info.size), {
    onNone: () => Effect.as(cancel(body), Option.none()),
    onSome: (range) => {
      const { offset, length } = range;

      if (held === undefined)
        return Effect.succeedSome({ range, length, body: slice(offset, length)(body) });

      return held.offset === offset && held.length === length
        ? Effect.succeedSome({ range, length, body })
        : refuse;
    },
  });
};

/**
 * The part a store that knows the size reads. Undefined for the whole object,
 * and for a range the object has no byte of, which `make` refuses.
 */
export const readablePart = (range: ByteRange | undefined, size: ByteSize.ByteSize) =>
  range === undefined ? undefined : Option.getOrUndefined(partOf(range, size));

/**
 * No object is larger than this, by a factor of more than a hundred. Clients
 * that take the numbers of a range as JavaScript numbers can take these.
 */
const largest = ByteSize.bytes(Number.MAX_SAFE_INTEGER);

/**
 * The range to ask a store for, whose numbers and end are at most `largest`.
 * Undefined for one that has no byte of any object: it is empty, which HTTP
 * cannot ask for, or starts past the largest object.
 */
export const askableRange = (range: ByteRange): ByteRange | undefined => {
  const { offset, length, suffix } = range;

  if ((suffix ?? length) === ByteSize.zero) return undefined;

  if (suffix !== undefined) return { suffix: ByteSize.min(suffix, largest) };

  if (offset >= largest) return undefined;

  return length === undefined
    ? { offset }
    : { offset, length: ByteSize.min(length, ByteSize.subtractUnsafe(largest, offset)) };
};

/**
 * What a store answers where the storage refused a range, as the refusal does
 * not tell the size of the object. `info` is what the storage says of it
 * afterwards. Fails where the object has bytes of the range by then, as it was
 * replaced in between.
 */
export const unsatisfied = <Info extends Answered<never>["info"]>(
  range: ByteRange | undefined,
  info: Info,
): Effect.Effect<{ readonly info: Info; readonly body: Stream.Stream<never> }, UnexpectedRange> =>
  range !== undefined && Option.isNone(partOf(range, info.size))
    ? Effect.succeed({ info, body: Stream.empty })
    : Effect.fail(new UnexpectedRange());

/** A `Range` header for a range that is not empty. */
export const rangeHeader = (range: ByteRange) => {
  if (range.suffix !== undefined) return `bytes=-${range.suffix}`;

  const { offset, length } = range;

  return `bytes=${offset}-${length === undefined ? "" : offset + length - 1n}`;
};

/** A `Content-Range` header for a part of an object of this size. */
export const contentRange = ({ offset, length }: Part, size: ByteSize.ByteSize) =>
  `bytes ${offset}-${offset + length - 1n}/${size}`;

/**
 * The part a `Content-Range` header names, and the size of the object. None for
 * one that names neither, or a part the object cannot have.
 */
export const parseContentRange = (
  header: string | undefined,
): Option.Option<{ readonly part: Part; readonly size: ByteSize.ByteSize }> => {
  const [, first, last, total] =
    /^bytes 0*(\d{1,16})-0*(\d{1,16})\/0*(\d{1,16})$/iu.exec(header ?? "") ?? [];

  if (first === undefined || last === undefined || total === undefined) return Option.none();

  const offset = ByteSize.bytes(BigInt(first));
  const end = ByteSize.bytes(BigInt(last) + 1n);
  const size = ByteSize.bytes(BigInt(total));

  return offset < end && end <= size
    ? Option.some({ part: { offset, length: ByteSize.subtractUnsafe(end, offset) }, size })
    : Option.none();
};

/**
 * A position in a `Range` header, or `largest` for one past it. A client can
 * send thousands of digits, which are not worth making a number of.
 */
const positionOf = (digits: string) =>
  digits.length > String(largest).length
    ? largest
    : ByteSize.min(ByteSize.bytes(BigInt(digits)), largest);

/** Compares numbers of any length as they are written. */
const isBefore = (digits: string, other: string) =>
  digits.length === other.length ? digits < other : digits.length < other.length;

/**
 * Reads a `Range` header, for a server that answers with the part of an object
 * a client asks for. Undefined without one, and for one that a server ignores
 * and answers with the whole: one that is malformed, in another unit or for
 * several ranges. Numbers over `Number.MAX_SAFE_INTEGER`, which no object
 * reaches, are read as that.
 *
 * https://www.rfc-editor.org/rfc/rfc9110#section-14.2
 */
export const parseRange = (header: string | undefined): ByteRange | undefined => {
  const [, first = "", last = ""] = (/^\s*bytes=\s*(\d*)-(\d*)\s*$/iu.exec(header ?? "") ?? []).map(
    (digits) => digits.replace(/^0+(?=\d)/u, ""),
  );

  if (first === "") return last === "" ? undefined : { suffix: positionOf(last) };

  const offset = positionOf(first);

  if (last === "") return { offset };

  return isBefore(last, first)
    ? undefined
    : {
        offset,
        length: ByteSize.min(ByteSize.bytes(positionOf(last) - offset + 1n), largest),
      };
};
