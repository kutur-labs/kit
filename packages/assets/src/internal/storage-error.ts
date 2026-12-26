import * as Data from "effect/Data";
import * as Schema from "effect/Schema";

import { exactly } from "./bytes.ts";
import { describe } from "./describe.ts";

/**
 * Storage failed. Neither the error nor a span or log that records it holds
 * the object's key, a URL or a file path, since keys can identify private
 * objects. Code that needs the key has it from the call that failed.
 */
export class AssetBucketError extends Schema.TaggedError<
  AssetBucketError,
  { readonly brand: unique symbol }
>()("AssetBucketError", {
  operation: Schema.Literals(["put", "create", "get", "head", "delete", "sign"]),
  bucket: Schema.String,
  /**
   * The tags and codes of what failed, outermost first, such as
   * `NoSuchBucket` or `HttpClientError: TransportError: TypeError: ECONNREFUSED`.
   * Only names a library, a platform or a storage documents are kept. The
   * reason is `Unknown` where there are none.
   */
  reason: Schema.String,
  /** The HTTP status the storage answered with, when the client reports it. */
  status: Schema.optionalKey(Schema.Int),
}) {
  override get message(): string {
    const status = this.status === undefined ? "" : ` (${this.status})`;

    return `${this.operation} failed in bucket ${this.bucket}: ${this.reason}${status}`;
  }
}

export type Operation = AssetBucketError["operation"];

/** The error for what an operation failed with. */
export const failure =
  (bucket: string, operation: Operation) =>
  (cause: unknown): AssetBucketError =>
    new AssetBucketError({ operation, bucket, ...describe(cause) });

/**
 * A body ended before the size it should have, or went on after it: a stored
 * one, the size the storage reported, and one to store, its `contentLength`.
 */
export class UnexpectedBodySize extends Data.TaggedError("UnexpectedBodySize") {}

/** The body of a stored object, which fails unless it has exactly this many bytes. */
export const complete = (bucket: string, size: bigint) =>
  exactly(size, () => failure(bucket, "get")(new UnexpectedBodySize()));
