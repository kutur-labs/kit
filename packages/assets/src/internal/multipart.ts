import type { Send, SendError } from "./client.ts";

import * as S3 from "@distilled.cloud/aws/s3";
import * as ByteSize from "effect/ByteSize";
import * as Data from "effect/Data";
import * as Deferred from "effect/Deferred";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as Stream from "effect/Stream";

import { inPartsOf } from "./bytes.ts";

// The least S3 takes as a part that is not the last, and the most parts it takes.
// https://docs.aws.amazon.com/AmazonS3/latest/userguide/qfacts.html
const smallestPart = ByteSize.mebibytes(5);

const mostParts = 10_000n;

// AWS takes 48.8 TiB, in parts of 5 GiB, but few processes have the memory for
// several of them. This makes a part 525 MiB at most. R2 takes 4.995 TiB.
const largestBody = ByteSize.tebibytes(5);

/** A body is declared larger than can be sent, or than the runtime has memory for a part of. */
class UnsupportedBodySize extends Data.TaggedError("UnsupportedBodySize") {}

/** The storage answered a request for an upload in parts without the upload's id. */
class UploadNotStarted extends Data.TaggedError("UploadNotStarted") {}

/** The storage answered a part without its ETag, which the last request needs. */
class PartNotConfirmed extends Data.TaggedError("PartNotConfirmed") {}

/**
 * The storage answered the last request without the ETag of the object, as S3
 * does for each that it stored. It may have stored the object or not.
 */
class CompletionNotConfirmed extends Data.TaggedError("CompletionNotConfirmed") {}

/**
 * What a storage must name in its answer, or `missing`. Its quotes alone are
 * an empty ETag.
 */
const named = <E>(value: string | undefined, missing: () => E): Effect.Effect<string, E> =>
  value === undefined || value.replaceAll('"', "").trim() === ""
    ? Effect.fail(missing())
    : Effect.succeed(value);

/** How many parts are sent at a time. An upload holds these and the one it fills next. */
const concurrency = 4;

/** How long an upload that ended waits for the storage to drop its parts. */
const abortLimit = Duration.seconds(10);

/** Room for a part of a body of this length. */
const roomForPart = (length: ByteSize.ByteSize) => {
  const atMostParts = ByteSize.bytes((length + mostParts - 1n) / mostParts);
  const size = ByteSize.max(smallestPart, atMostParts);

  return length > largestBody
    ? Effect.fail(new UnsupportedBodySize())
    : Effect.try({
        try: () => new Uint8Array(ByteSize.toNumberUnsafe(size)),
        // The runtime has no memory for it.
        catch: () => new UnsupportedBodySize(),
      });
};

/** Whether a body of this length is sent in parts. One that fits in a part is not. */
export const isInParts = (length: ByteSize.ByteSize | undefined): length is ByteSize.ByteSize =>
  length !== undefined && length > smallestPart;

/**
 * Stores a body as it is read, in parts. One request with the body as a stream
 * would need its length as a header, which S3 requires and Effect's fetch
 * client cannot send, and could not be sent again. A part is sent again by
 * itself, by the S3 client.
 *
 * A body that is too large, or whose first part there is no memory for, fails
 * before the storage is asked. No memory for one that follows ends the upload.
 *
 * A body that fails ends the upload at once, with the parts that are on their
 * way, and with what it failed with.
 *
 * The object is there once every part is, in one step. An upload that ends
 * before its last request leaves the object as it was. One that ends during it
 * may have stored the object. In both cases the storage is asked to drop the
 * parts, except where the upload has no id yet. `send` runs each request.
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
  | SendError
  | S3.CompleteMultipartUploadError
  | S3.CreateMultipartUploadError
  | S3.UploadPartError
  | UnsupportedBodySize
  | UploadNotStarted
  | PartNotConfirmed
  | CompletionNotConfirmed
> =>
  Effect.uninterruptibleMask((restore) =>
    Effect.gen(function* () {
      const allocate = roomForPart(length);
      const first = yield* allocate;

      const UploadId = yield* restore(
        send(S3.createMultipartUpload({ Bucket, Key, ContentType, CacheControl })),
      ).pipe(
        // Without its id, a part could be stored as the object.
        Effect.flatMap((created) => named(created.UploadId, () => new UploadNotStarted())),
      );

      const upload = { Bucket, Key, UploadId };

      const store = Effect.gen(function* () {
        const failed = yield* Deferred.make<never, E | UnsupportedBodySize>();

        const parts = body.pipe(
          inPartsOf(first, allocate),
          Stream.tapCause((cause) => Deferred.failCause(failed, cause)),
          Stream.zipWithIndex,
          Stream.mapEffect(
            ([part, index]) => {
              const PartNumber = index + 1;

              return send(S3.uploadPart({ ...upload, PartNumber, Body: part })).pipe(
                Effect.flatMap(({ ETag }) => named(ETag, () => new PartNotConfirmed())),
                Effect.map((ETag) => ({ size: part.length, part: { PartNumber, ETag } })),
              );
            },
            { concurrency },
          ),
          Stream.runCollect,
        );

        // `mapEffect` passes on that the body failed once the parts before that
        // are sent, or what one of them fails with in place of it.
        const sent = yield* Effect.raceFirst(parts, Deferred.await(failed));

        const { ETag } = yield* send(
          S3.completeMultipartUpload({
            ...upload,
            ...condition,
            MultipartUpload: { Parts: sent.map(({ part }) => part) },
          }),
        );

        yield* named(ETag, () => new CompletionNotConfirmed());

        return ByteSize.bytes(sent.reduce((total, { size }) => total + size, 0));
      });

      // Parts that stay cost money, and only a lifecycle rule drops them later.
      // The object is kept where the storage did store it: its upload is over.
      const abort = send(S3.abortMultipartUpload(upload)).pipe(
        Effect.timeout(abortLimit),
        Effect.ignoreCause,
      );

      return yield* Effect.onError(restore(store), () => abort);
    }),
  );
