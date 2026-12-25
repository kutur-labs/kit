import * as SecureRandom from "effect/crypto/SecureRandom";
import * as Effect from "effect/Effect";
import * as FileSystem from "effect/FileSystem";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Path from "effect/Path";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import * as AssetBucket from "./AssetBucket.ts";

export interface Options {
  /** The directory holding the bucket's files. It is created when needed. */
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

class BodyFailure<E> {
  constructor(readonly error: E) {}
}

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
): Layer.Layer<Self, never, FileSystem.FileSystem | Path.Path> =>
  Layer.effect(
    bucket,
    Effect.gen(function* () {
      const fs = yield* FileSystem.FileSystem;
      const path = yield* Path.Path;

      const random = Option.getOrElse(
        yield* Effect.serviceOption(SecureRandom.SecureRandom),
        () => webRandom,
      );

      const failure = (operation: AssetBucket.AssetBucketError["operation"]) =>
        AssetBucket.failure(bucket.id, operation);

      // Two hex characters of the hash shard the directory, as Git does.
      const locate = (key: string) =>
        Effect.promise(() => crypto.subtle.digest("SHA-256", new TextEncoder().encode(key))).pipe(
          Effect.map((digest) => {
            const hash = hex(digest);
            const directory = path.join(options.directory, hash.slice(0, 2));

            return { directory, hash, record: path.join(directory, `${hash}.json`) };
          }),
        );

      const read = (key: string, operation: AssetBucket.AssetBucketError["operation"]) =>
        Effect.gen(function* () {
          const { directory, record } = yield* locate(key);

          const json = yield* fs.readFileString(record).pipe(
            Effect.asSome,
            Effect.catchReason("PlatformError", "NotFound", () => Effect.succeedNone),
          );

          if (Option.isNone(json)) return Option.none();

          const entry = yield* Schema.decodeEffect(EntryJson)(json.value);

          return Option.some({ entry, file: path.join(directory, entry.file) });
        }).pipe(Effect.mapError(failure(operation)));

      // Writes the body and its record under names of their own, then makes
      // the object visible with `publish`. A failure leaves neither behind.
      const write = <E, E2>(
        operation: "put" | "create",
        { key, contentType, cacheControl, body }: AssetBucket.PutInput<E>,
        publish: (staged: string, record: string) => Effect.Effect<void, E2>,
      ) =>
        Effect.gen(function* () {
          const { directory, hash, record } = yield* locate(key).pipe(
            Effect.tap(({ directory }) => fs.makeDirectory(directory, { recursive: true })),
            Effect.mapError(failure(operation)),
          );

          const version = yield* random.uuidV4();
          const file = `${hash}.${version}`;
          const target = path.join(directory, file);
          const staged = `${record}.${version}`;

          const stage = Effect.gen(function* () {
            // Body errors pass through the sink, so they are wrapped to keep
            // them apart from the file system's.
            const { size } = yield* Stream.run(
              Stream.mapError(body, (error) => new BodyFailure(error)),
              fs.sink(target),
            ).pipe(
              Effect.andThen(fs.stat(target)),
              Effect.mapError((error) =>
                error instanceof BodyFailure ? error.error : failure(operation)(error),
              ),
            );

            yield* Schema.encodeEffect(EntryJson)({
              key,
              contentType,
              cacheControl,
              size,
              file,
            }).pipe(
              Effect.flatMap((json) => fs.writeFileString(staged, json)),
              Effect.mapError(failure(operation)),
            );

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

      return bucket.of({
        put: (input) =>
          Effect.gen(function* () {
            const previous = yield* read(input.key, "put");

            const info = yield* write("put", input, (staged, record) =>
              Effect.mapError(fs.rename(staged, record), failure("put")),
            );

            // The replaced body is no longer referenced. Leaving it on failure
            // costs only disk space.
            yield* Option.match(previous, {
              onNone: () => Effect.void,
              onSome: ({ file }) => Effect.ignore(fs.remove(file, { force: true })),
            });

            return info;
          }),
        create: (input) =>
          write("create", input, (staged, record) =>
            // A link fails where its name is taken, which a rename replaces.
            fs.link(staged, record).pipe(
              Effect.catchReason("PlatformError", "AlreadyExists", () =>
                Effect.fail(new AssetBucket.ObjectExists({ bucket: bucket.id })),
              ),
              Effect.mapError((error) =>
                error instanceof AssetBucket.ObjectExists ? error : failure("create")(error),
              ),
              // The object is stored, so a staged record left behind costs
              // only disk space.
              Effect.andThen(Effect.ignore(fs.remove(staged, { force: true }))),
            ),
          ),
        get: (key) =>
          Effect.map(
            read(key, "get"),
            Option.map(({ entry, file }) => ({
              info: infoOf(entry),
              body: Stream.mapError(fs.stream(file), failure("get")),
            })),
          ),
        head: (key) =>
          Effect.map(
            read(key, "head"),
            Option.map(({ entry }) => infoOf(entry)),
          ),
        delete: (key) =>
          Effect.gen(function* () {
            const stored = yield* read(key, "delete");

            if (Option.isNone(stored)) return;

            const { record } = yield* locate(key);

            yield* fs
              .remove(record, { force: true })
              .pipe(
                Effect.andThen(fs.remove(stored.value.file, { force: true })),
                Effect.mapError(failure("delete")),
              );
          }),
      });
    }),
  );
