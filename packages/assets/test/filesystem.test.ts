import * as NodeFileSystem from "@effect/platform-node/NodeFileSystem";
import * as NodePath from "@effect/platform-node/NodePath";
import { it } from "@effect/vitest";
import { ByteSize, Effect, Exit, FileSystem, Layer, Option, Ref, Stream } from "effect";
import { expect } from "vitest";

import * as AssetBucket from "../src/AssetBucket.ts";
import * as Filesystem from "../src/filesystem.ts";
import { AssetBucketContract } from "../src/testing/index.ts";
import { printed } from "./observe.ts";

const { ContractBucket } = AssetBucketContract;

// Imported by module rather than from the package index, which also loads
// modules needing optional peers such as redis.
const Node = Layer.merge(NodeFileSystem.layer, NodePath.layer);

/** A fresh directory for the test, removed after it. */
const directory = Effect.flatMap(FileSystem.FileSystem, (fs) => fs.makeTempDirectoryScoped());

const bucketIn = (path: string) => Filesystem.layer(ContractBucket, { directory: path });

for (const { name, run } of AssetBucketContract.cases)
  it.effect(`filesystem bucket ${name}`, () =>
    Effect.gen(function* () {
      yield* run.pipe(Effect.provide(bucketIn(yield* directory)));
    }).pipe(Effect.scoped, Effect.provide(Node)),
  );

const text = (value: string) => Stream.make(new TextEncoder().encode(value));

const put = (key: string, value: string, contentType = "text/plain") =>
  Effect.flatMap(ContractBucket, (bucket) => bucket.put({ key, contentType, body: text(value) }));

const read = (key: string) =>
  Effect.flatMap(ContractBucket, (bucket) => bucket.get(key)).pipe(
    Effect.flatMap(
      Option.match({
        onNone: () => Effect.succeed(null),
        onSome: ({ body }) =>
          Effect.map(Stream.runCollect(body), (chunks) =>
            chunks.map((chunk) => new TextDecoder().decode(chunk)).join(""),
          ),
      }),
    ),
  );

/** Every file under the directory, so tests can see what writes leave behind. */
const files = (path: string) =>
  Effect.flatMap(FileSystem.FileSystem, (fs) =>
    Effect.flatMap(fs.readDirectory(path, { recursive: true }), (entries) =>
      Effect.filter(entries, (entry) =>
        Effect.map(fs.stat(`${path}/${entry}`), (info) => info.type === "File"),
      ),
    ),
  );

it.effect("lists no object that is being written, and nothing of an unfinished write", () =>
  Effect.gen(function* () {
    const path = yield* directory;

    yield* Effect.gen(function* () {
      const bucket = yield* ContractBucket;
      const listed = Effect.map(bucket.list(), ({ keys }) => keys);

      expect(yield* listed).toEqual([]);

      yield* put("a", "first");

      const during = yield* Ref.make<ReadonlyArray<string>>([]);

      yield* bucket.put({
        key: "b",
        contentType: "text/plain",
        body: text("second").pipe(
          Stream.tap(() => Effect.flatMap(listed, (keys) => Ref.set(during, keys))),
        ),
      });

      expect(yield* Ref.get(during)).toEqual(["a"]);

      // What a process leaves that ended between the record and its name.
      const fs = yield* FileSystem.FileSystem;
      const [record = ""] = (yield* files(path)).filter((file) => file.endsWith(".json"));

      yield* fs.copyFile(`${path}/${record}`, `${path}/${record}.0`);

      expect(yield* listed).toEqual(["a", "b"]);
    }).pipe(Effect.provide(bucketIn(path)));
  }).pipe(Effect.scoped, Effect.provide(Node)),
);

it.effect("keeps objects in the directory across layers, as a restart would", () =>
  Effect.gen(function* () {
    const path = yield* directory;

    yield* put("avatar/ada.png", "png!", "image/png").pipe(Effect.provide(bucketIn(path)));

    const info = yield* Effect.flatMap(ContractBucket, (bucket) =>
      bucket.head("avatar/ada.png"),
    ).pipe(Effect.provide(bucketIn(path)));

    expect(Option.getOrNull(info)).toEqual({ size: ByteSize.bytes(4), contentType: "image/png" });
    expect(yield* read("avatar/ada.png").pipe(Effect.provide(bucketIn(path)))).toBe("png!");
  }).pipe(Effect.scoped, Effect.provide(Node)),
);

it.effect("keeps keys apart that differ only in case or are as long as keys get", () =>
  Effect.gen(function* () {
    const longest = "a".repeat(1024);

    yield* put("Avatar.png", "upper");
    yield* put("avatar.png", "lower");
    yield* put(longest, "long");

    expect(yield* read("Avatar.png")).toBe("upper");
    expect(yield* read("avatar.png")).toBe("lower");
    expect(yield* read(longest)).toBe("long");
  }).pipe(
    Effect.provide(Layer.unwrap(Effect.map(directory, bucketIn))),
    Effect.scoped,
    Effect.provide(Node),
  ),
);

it.effect("leaves only the current object's files after replacing, failing and deleting", () =>
  Effect.gen(function* () {
    const path = yield* directory;

    const bucket = yield* Effect.provide(ContractBucket.use(Effect.succeed), bucketIn(path));

    yield* bucket.put({ key: "a", contentType: "text/plain", body: text("first") });
    yield* bucket.put({ key: "a", contentType: "text/plain", body: text("second") });

    const failing = Stream.concat(text("partial"), Stream.fail("body failed"));

    yield* Effect.flip(bucket.put({ key: "a", contentType: "text/plain", body: failing }));

    // One record and one body.
    expect(yield* files(path)).toHaveLength(2);

    yield* bucket.delete("a");

    expect(yield* files(path)).toEqual([]);
  }).pipe(Effect.scoped, Effect.provide(Node)),
);

it.effect("fails reads of a record it cannot decode rather than guessing", () =>
  Effect.gen(function* () {
    const path = yield* directory;
    const fs = yield* FileSystem.FileSystem;
    const bucket = yield* Effect.provide(ContractBucket.use(Effect.succeed), bucketIn(path));

    yield* bucket.put({ key: "a", contentType: "text/plain", body: text("a") });

    const [record] = (yield* files(path)).filter((file) => file.endsWith(".json"));

    yield* fs.writeFileString(`${path}/${record}`, "{}");

    const error = yield* Effect.flip(bucket.head("a"));

    expect(error).toBeInstanceOf(AssetBucket.AssetBucketError);
    expect(error).toMatchObject({
      operation: "head",
      bucket: "assets-contract",
      reason: "SchemaError",
    });
  }).pipe(Effect.scoped, Effect.provide(Node)),
);

it.effect("leaves only the winner's files when writers race to create an object", () =>
  Effect.gen(function* () {
    const path = yield* directory;

    // Two layers on one directory, as two processes would have.
    const buckets = yield* Effect.all([
      Effect.provide(ContractBucket.use(Effect.succeed), bucketIn(path)),
      Effect.provide(ContractBucket.use(Effect.succeed), bucketIn(path)),
    ]);

    const writers = ["one", "two", "six", "ten"];

    const outcomes = yield* Effect.forEach(
      writers,
      (value, index) =>
        Effect.exit(
          (buckets[index % 2] ?? buckets[0]).create({
            key: "a",
            contentType: "text/plain",
            body: text(value),
          }),
        ),
      { concurrency: writers.length },
    );

    expect(outcomes.filter(Exit.isSuccess)).toHaveLength(1);
    expect(writers.filter((_, index) => outcomes.map(Exit.isSuccess)[index])).toEqual([
      yield* read("a").pipe(Effect.provide(bucketIn(path))),
    ]);
    // One record and one body.
    expect(yield* files(path)).toHaveLength(2);
  }).pipe(Effect.scoped, Effect.provide(Node)),
);

it.effect("reports storage failures without the key or a file path", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* directory;

    // A file where the bucket expects its directory fails every operation.
    yield* fs.writeFileString(`${path}/bucket`, "");

    const bucket = yield* Effect.provide(
      ContractBucket.use(Effect.succeed),
      bucketIn(`${path}/bucket`),
    );

    const input = { key: "avatar/ada", contentType: "text/plain", body: text("a") };

    const errors = yield* Effect.all([
      Effect.flip(bucket.put(input)),
      Effect.flip(bucket.create(input)),
      Effect.flip(bucket.get(input.key)),
      Effect.flip(bucket.head(input.key)),
      Effect.flip(bucket.delete(input.key)),
    ]);

    expect(errors).toMatchObject(
      ["put", "create", "get", "head", "delete"].map((operation) => ({
        operation,
        bucket: "assets-contract",
        reason: "ENOTDIR",
      })),
    );

    for (const error of errors) {
      expect(printed(error)).not.toContain("ada");
      expect(printed(error)).not.toContain(path);
    }
  }).pipe(Effect.scoped, Effect.provide(Node)),
);

it.effect("reports a body lost while it is read without the key or a file path", () =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* directory;
    const bucket = yield* Effect.provide(ContractBucket.use(Effect.succeed), bucketIn(path));

    yield* bucket.put({ key: "avatar/ada", contentType: "text/plain", body: text("a") });

    const object = Option.getOrThrow(yield* bucket.get("avatar/ada"));

    yield* Effect.forEach(yield* files(path), (file) => fs.remove(`${path}/${file}`));

    const error = yield* Effect.flip(Stream.runDrain(object.body));

    expect(error).toMatchObject({ operation: "get", reason: "ENOENT" });
    expect(printed(error)).not.toContain("ada");
    expect(printed(error)).not.toContain(path);
  }).pipe(Effect.scoped, Effect.provide(Node)),
);
