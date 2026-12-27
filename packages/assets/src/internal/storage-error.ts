import * as Data from "effect/Data";
import * as ErrorReporter from "effect/ErrorReporter";
import * as Schema from "effect/Schema";

import { exactly } from "./bytes.ts";
import { describe } from "./describe.ts";
import { mostTelling, Reason } from "./reasons.ts";

/**
 * Storage failed. Neither the error nor a span or log that records it holds
 * the object's key, a URL or a file path, since keys can identify private
 * objects. Code that needs the key has it from the call that failed.
 */
export class AssetBucketError extends Schema.TaggedError<
  AssetBucketError,
  { readonly brand: unique symbol }
>()("AssetBucketError", {
  /**
   * What was asked of the storage: an operation of a bucket or a signer, or one
   * of the S3 module.
   */
  operation: Schema.Literals([
    "put",
    "create",
    "get",
    "head",
    "delete",
    "list",
    "sign",
    "abortUnfinished",
    "request",
  ]),
  /** The bucket's id, or its name in the storage for an operation of the S3 module. */
  bucket: Schema.String,
  /**
   * The name that tells most of what failed, such as `NoSuchBucket`,
   * `RedirectRefused` or `ECONNREFUSED`: the innermost of `names` that is not an
   * error of JavaScript itself. `Unknown` where there are none.
   */
  reason: Reason,
  /**
   * The tags, names and codes of what failed, outermost first, such as
   * `HttpClientError`, `TransportError`, `TypeError` and `ECONNREFUSED`. Only
   * those a library, a platform or a storage documents are kept.
   */
  names: Schema.Array(Reason),
  /** The HTTP status the storage answered with, when the client reports it. */
  status: Schema.optionalKey(Schema.Int),
}) {
  override readonly [ErrorReporter.attributes] = {
    operation: this.operation,
    bucket: this.bucket,
    reason: this.reason,
    ...(this.status !== undefined && { status: this.status }),
  };

  override get message(): string {
    const { operation, bucket, reason, names } = this;
    const status = this.status === undefined ? "" : ` (${this.status})`;
    const told = names.length === 0 ? reason : names.join(": ");

    return `${operation} failed in bucket ${bucket}: ${told}${status}`;
  }
}

export type Operation = AssetBucketError["operation"];

/** The error for what an operation failed with. */
export const failure =
  (bucket: string, operation: Operation) =>
  (cause: unknown): AssetBucketError => {
    const described = describe(cause);

    return new AssetBucketError({
      operation,
      bucket,
      reason: mostTelling(described.names),
      ...described,
    });
  };

/**
 * A body ended before the size it should have, or went on after it: a stored
 * one, the size the storage reported, and one to store, its `contentLength`.
 */
export class UnexpectedBodySize extends Data.TaggedError("UnexpectedBodySize") {}

// What the clients of Node fail a body with whose connection closed before the
// end of it. One that was reset looks the same to `node:http`.
const closedEarly: ReadonlySet<string | undefined> = new Set([
  "ECONNRESET",
  "ERR_STREAM_PREMATURE_CLOSE",
  "UND_ERR_RES_CONTENT_LENGTH_MISMATCH",
  "UND_ERR_SOCKET",
]);

/**
 * The error for what the body of a stored object failed with as it was read.
 * One whose connection closed ended before its size, as one does that a client
 * passes on as whole.
 */
export const bodyFailure =
  (bucket: string) =>
  (cause: unknown): AssetBucketError =>
    failure(
      bucket,
      "get",
    )(closedEarly.has(describe(cause).names.at(-1)) ? new UnexpectedBodySize() : cause);

/** The body of a stored object, which fails unless it has exactly this many bytes. */
export const complete = (bucket: string, size: bigint) =>
  exactly(size, () => failure(bucket, "get")(new UnexpectedBodySize()));
