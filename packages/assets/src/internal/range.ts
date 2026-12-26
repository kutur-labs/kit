import * as ByteSize from "effect/ByteSize";
import * as Data from "effect/Data";
import * as Option from "effect/Option";

/**
 * A part to read of an object: `length` bytes from `offset`, all from there
 * without a length, or its last `suffix` bytes. A part that goes past the end
 * of the object ends there.
 */
export type ByteRange =
  | {
      readonly offset: ByteSize.ByteSize;
      readonly length?: ByteSize.ByteSize | undefined;
    }
  | { readonly suffix: ByteSize.ByteSize };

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

  const offset = "suffix" in range ? rest(range.suffix) : range.offset;

  const length =
    "suffix" in range || range.length === undefined
      ? rest(offset)
      : ByteSize.min(range.length, rest(offset));

  return length === ByteSize.zero ? Option.none() : Option.some({ offset, length });
};

/**
 * The part a store that knows the size reads. Undefined for the whole object,
 * and for a range the object has no byte of, which `make` refuses.
 */
export const readablePart = (range: ByteRange | undefined, size: ByteSize.ByteSize) =>
  range === undefined ? undefined : Option.getOrUndefined(partOf(range, size));

/** Whether a range has no byte of any object. HTTP cannot ask for one. */
export const isEmptyRange = (range: ByteRange) =>
  ("suffix" in range ? range.suffix : range.length) === ByteSize.zero;

/** A `Range` header for a range that is not empty. */
export const rangeHeader = (range: ByteRange) => {
  if ("suffix" in range) return `bytes=-${range.suffix}`;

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
  const [, first, last, total] = /^bytes (\d+)-(\d+)\/(\d+)$/iu.exec(header ?? "") ?? [];

  if (first === undefined || last === undefined || total === undefined) return Option.none();

  const offset = ByteSize.bytes(BigInt(first));
  const end = ByteSize.bytes(BigInt(last) + 1n);
  const size = ByteSize.bytes(BigInt(total));

  return offset < end && end <= size
    ? Option.some({ part: { offset, length: ByteSize.subtractUnsafe(end, offset) }, size })
    : Option.none();
};

/**
 * Reads a `Range` header, for a server that answers with the part of an object
 * a client asks for. Undefined without one, and for one that a server ignores
 * and answers with the whole: one that is malformed, in another unit or for
 * several ranges.
 *
 * https://www.rfc-editor.org/rfc/rfc9110#section-14.2
 */
export const parseRange = (header: string | undefined): ByteRange | undefined => {
  const [, first = "", last = ""] = /^\s*bytes=\s*(\d*)-(\d*)\s*$/iu.exec(header ?? "") ?? [];

  if (first === "") return last === "" ? undefined : { suffix: ByteSize.bytes(BigInt(last)) };

  const offset = ByteSize.bytes(BigInt(first));

  if (last === "") return { offset };

  return BigInt(last) < offset
    ? undefined
    : { offset, length: ByteSize.bytes(BigInt(last) - offset + 1n) };
};
