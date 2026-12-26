import type { AccessError, Send } from "./client.ts";

import * as S3 from "@distilled.cloud/aws/s3";
import * as ByteSize from "effect/ByteSize";
import * as Data from "effect/Data";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";

import { inPartsOf } from "./bytes.ts";

// The least S3 takes as a part that is not the last, and the most parts it takes.
// https://docs.aws.amazon.com/AmazonS3/latest/userguide/qfacts.html
const smallestPart = 5 * 1024 * 1024;

const mostParts = 10_000;

/** The storage answered a request for an upload in parts without the upload's id. */
class UploadNotStarted extends Data.TaggedError("UploadNotStarted") {}

/** How many parts are sent at a time, which is what an upload holds in memory. */
const concurrency = 4;

/** How long an upload that ended waits for the storage to drop its parts. */
const abortLimit = Duration.seconds(10);

/** The size of the parts of a body of this length. */
const partSizeOf = (length: ByteSize.ByteSize) =>
  Math.max(smallestPart, Math.ceil(Number(length) / mostParts));

/** Whether a body of this length is sent in parts. One that fits in a part is not. */
export const isInParts = (length: ByteSize.ByteSize | undefined): length is ByteSize.ByteSize =>
  length !== undefined && length > smallestPart;

/**
 * Stores a body as it is read, in parts. One request with the body as a stream
 * would need its length as a header, which S3 requires and Effect's fetch
 * client cannot send, and could not be sent again. A part is sent again by
 * itself, by the S3 client.
 *
 * The object is there once every part is, in one step. An upload that fails or
 * is interrupted before leaves the object as it was, and its parts are
 * dropped. `send` runs each request.
 */
export const putInParts = <E>(
  { Bucket, Key, ContentType, CacheControl }: S3.CreateMultipartUploadRequest,
  body: Stream.Stream<Uint8Array, E>,
  length: ByteSize.ByteSize,
  condition: Pick<S3.CompleteMultipartUploadRequest, "IfNoneMatch">,
  send: Send,
): Effect.Effect<
  ByteSize.ByteSize,
  | E
  | AccessError
  | S3.CompleteMultipartUploadError
  | S3.CreateMultipartUploadError
  | S3.UploadPartError
  | UploadNotStarted
> =>
  Effect.uninterruptibleMask((restore) =>
    Effect.gen(function* () {
      const UploadId = yield* restore(
        send(S3.createMultipartUpload({ Bucket, Key, ContentType, CacheControl })),
      ).pipe(
        // Without its id, a part could be stored as the object.
        Effect.flatMap((created) =>
          created.UploadId === undefined
            ? Effect.fail(new UploadNotStarted())
            : Effect.succeed(created.UploadId),
        ),
      );

      const upload = { Bucket, Key, UploadId };

      const store = Effect.gen(function* () {
        const sent = yield* body.pipe(
          inPartsOf(partSizeOf(length)),
          Stream.zipWithIndex,
          Stream.mapEffect(
            ([part, index]) => {
              const PartNumber = index + 1;

              return Effect.map(
                send(S3.uploadPart({ ...upload, PartNumber, Body: part })),
                ({ ETag }) => ({ size: part.length, part: { PartNumber, ETag } }),
              );
            },
            { concurrency },
          ),
          Stream.runCollect,
        );

        yield* send(
          S3.completeMultipartUpload({
            ...upload,
            ...condition,
            MultipartUpload: { Parts: sent.map(({ part }) => part) },
          }),
        );

        return ByteSize.bytes(sent.reduce((total, { size }) => total + size, 0));
      });

      // Parts that stay cost money, and only a lifecycle rule drops them later.
      const abort = send(S3.abortMultipartUpload(upload)).pipe(
        Effect.timeout(abortLimit),
        Effect.ignoreCause,
      );

      return yield* Effect.onError(restore(store), () => abort);
    }),
  );
