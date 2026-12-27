import type * as PlatformError from "effect/PlatformError";

import * as Arr from "effect/Array";
import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import * as AssetBucket from "./AssetBucket.ts";
import { listedFrom } from "./internal/listing.ts";
import { readablePart } from "./internal/range.ts";

export interface Options {
  /** The directory holding the bucket's files. It is created when needed. Not empty. */
  readonly directory: string;
}

// What a stored object's record holds. `file` names the body's file, a new
// one for each write, so a replacement is visible only once its record is.
const Entry = Schema.Struct({
  key: Schema.String,
  contentType: Schema.String,
  cacheControl: Schema.optional(Schema.String),
  size: Schema.ByteSize,
  file: Schema.String,
});

const EntryJson = Schema.fromJsonString(Schema.toCodecJson(Entry));

const infoOf = (entry: typeof Entry.Type): AssetBucket.Info => ({
  size: entry.size,
  contentType: entry.contentType,
  cacheControl: entry.cacheControl,
});

// Not one that is being written, whose name goes on.
const isRecord = /[\da-f]{64}\.json$/u;

/** Another object is under the key a `create` was to publish. */
class Taken extends Data.TaggedError("Taken") {}

// Web Crypto exists on every runtime Effect supports; apps that provide
// SecureRandom replace it.
const webRandom = SecureRandom.make(SecureRandom.randomBytesUnsafe);

const hex = (bytes: ArrayBuffer) =>
  Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");

/**
 * Backs a bucket with files under a directory, for development and tests
 * without object storage. Keys are stored by their SHA-256, so any key fits
 * any file system: case-insensitive ones and Windows included. Writes are
 * atomic for one process; concurrent writers to one key may leave unused
 * files behind. `create` is atomic between processes too, and needs a file
 * system with hard links.
 */
export const layer = <Self, Id extends string>(
  bucket: AssetBucket.Tag<Self, Id>,
  options: Options,
): Layer.Layer<Self, never, FileSystem.FileSystem | Path.Path> => {
  // Files under an empty path would go to the working directory.
  if (options.directory === "") throw new Error("The directory of a filesystem bucket is empty");

  return Layer.effect(
    bucket,
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;

      const random = Option.getOrElse(
        yield* Effect.serviceOption(SecureRandom.SecureRandom),
        () => webRandom,
      );

      // Two hex characters of the hash shard the directory, as Git does.
      const locate = (key: string) =>
        Effect.promise(() => crypto.subtle.digest("SHA-256", new TextEncoder().encode(key))).pipe(
          Effect.map((digest) => {
            const hash = hex(digest);
            const directory = path.join(options.directory, hash.slice(0, 2));

            return { directory, hash, record: path.join(directory, `${hash}.json`) };
          }),
        );

      const ifFound = <A>(effect: Effect.Effect<A, PlatformError.PlatformError>) =>
        effect.pipe(
          Effect.asSome,
          Effect.catchReason("PlatformError", "NotFound", () => Effect.succeedNone),
        );

      const readRecord = Effect.fnUntraced(function* (record: string) {
        const json = yield* ifFound(fs.readFileString(record));

        return yield* Effect.transposeOption(
          Option.map(json, (text) => Schema.decodeEffect(EntryJson)(text)),
        );
      });

      const read = (key: string) =>
        Effect.gen(function* () {
          const { directory, record } = yield* locate(key);

          return Option.map(yield* readRecord(record), (entry) => ({
            entry,
            file: path.join(directory, entry.file),
          }));
        });

      /** The key of every object. Names are hashes, so only the records tell them. */
      const storedKeys = Effect.gen(function* () {
        const files = yield* ifFound(fs.readDirectory(options.directory, { recursive: true }));
        const records = Option.getOrElse(files, () => []).filter((file) => isRecord.test(file));

        const entries = yield* Effect.forEach(
          records,
          (record) => readRecord(path.join(options.directory, record)),
          { concurrency: 16 },
        );

        return Arr.getSomes(entries).map(({ key }) => key);
      });

      // Writes the body and its record under names of their own, then makes
      // the object visible with `publish`. A failure leaves neither behind.
      const write = <E, E2>(
        { key, contentType, cacheControl, body }: AssetBucket.PutInput<E>,
        publish: (staged: string, record: string) => Effect.Effect<void, E2>,
      ) =>
        Effect.gen(function* () {
          const { directory, hash, record } = yield* locate(key);

          yield* fs.makeDirectory(directory, { recursive: true });

          const version = yield* random.uuidV4();
          const file = `${hash}.${version}`;
          const target = path.join(directory, file);
          const staged = `${record}.${version}`;

          const stage = Effect.gen(function* () {
            yield* Stream.run(body, fs.sink(target));

            const { size } = yield* fs.stat(target);

            const json = yield* Schema.encodeEffect(EntryJson)({
              key,
              contentType,
              cacheControl,
              size,
              file,
            });

            yield* fs.writeFileString(staged, json);

            return { size, contentType, cacheControl };
          });

          // Only staging can be interrupted: once the object is visible,
          // removing its files would leave a record without a body.
          return yield* Effect.uninterruptibleMask((restore) =>
            Effect.tap(restore(stage), publish(staged, record)).pipe(
              Effect.onError(() =>
                Effect.ignore(
                  Effect.all([
                    fs.remove(staged, { force: true }),
                    fs.remove(target, { force: true }),
                  ]),
                ),
              ),
            ),
          );
        });

      return AssetBucket.make(bucket, {
        put: (input) =>
          Effect.gen(function* () {
            const previous = yield* read(input.key);
            const info = yield* write(input, fs.rename);

            // The replaced body is no longer referenced. Leaving it on failure
            // costs only disk space.
            yield* Option.match(previous, {
              onNone: () => Effect.void,
              onSome: ({ file }) => Effect.ignore(fs.remove(file, { force: true })),
            });

            return info;
          }),
        create: (input) =>
          write(input, (staged, record) =>
            // A link fails where its name is taken, which a rename replaces.
            fs.link(staged, record).pipe(
              Effect.catchReason("PlatformError", "AlreadyExists", () => Effect.fail(new Taken())),
              // The object is stored, so a staged record left behind costs
              // only disk space.
              Effect.andThen(Effect.ignore(fs.remove(staged, { force: true }))),
            ),
          ).pipe(
            Effect.asSome,
            Effect.catchTag("Taken", () => Effect.succeedNone),
          ),
        get: (key, range) =>
          Effect.map(
            read(key),
            Option.map(({ entry, file }) => {
              const part = readablePart(range, entry.size);

              return {
                info: infoOf(entry),
                range: part,
                body: fs.stream(file, { offset: part?.offset, bytesToRead: part?.length }),
              };
            }),
          ),
        head: (key) =>
          Effect.map(
            read(key),
            Option.map(({ entry }) => infoOf(entry)),
          ),
        delete: (key) =>
          Effect.gen(function* () {
            const stored = yield* read(key);

            if (Option.isNone(stored)) return;

            const { record } = yield* locate(key);

            yield* fs.remove(record, { force: true });
            yield* fs.remove(stored.value.file, { force: true });
          }),
        list: (request) => Effect.map(storedKeys, (keys) => listedFrom(keys, request)),
      });
    }),
  );
};
