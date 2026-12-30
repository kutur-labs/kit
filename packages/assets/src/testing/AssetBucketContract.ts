import * as ByteSize from "effect/ByteSize";
import * as Effect from "effect/Effect";
import * as Option from "effect/Option";
import * as Result from "effect/Result";
import * as Schema from "effect/Schema";
import * as Stream from "effect/Stream";

import * as AssetBucket from "../AssetBucket.ts";

/** The bucket the cases use. Back it with the implementation under test. */
export class ContractBucket extends AssetBucket.Service<ContractBucket>()("assets-contract") {}

/**
 * Checks an `AssetBucket.Bucket` implementation against the guarantees it
 * documents. Cases overwrite or delete the keys they use, under `contract/`.
 * Run each case with any test runner.
 */
export interface Case {
  readonly name: string;
  readonly run: Effect.Effect<void, never, ContractBucket>;
}

const text = (value: string) => new TextEncoder().encode(value);

const put = (
  key: string,
  chunks: ReadonlyArray<string>,
  contentType = "text/plain",
  cacheControl?: string,
) =>
  Effect.flatMap(ContractBucket, (bucket) =>
    bucket.put({ key, contentType, cacheControl, body: Stream.fromIterable(chunks.map(text)) }),
  );

// The stored body as text, or null when the object is missing.
const read = (key: string) =>
  Effect.flatMap(ContractBucket, (bucket) => bucket.get(key)).pipe(
    Effect.flatMap(
      Option.match({
        onNone: () => Effect.succeed(null),
        onSome: ({ body }) =>
          Stream.runCollect(body).pipe(
            Effect.map((chunks) => chunks.map((chunk) => new TextDecoder().decode(chunk)).join("")),
          ),
      }),
    ),
  );

/** The info `get` returns with an object, whose body is read to close it. */
const infoFromGet = (key: string) =>
  Effect.flatMap(ContractBucket, (bucket) => bucket.get(key)).pipe(
    Effect.flatMap(
      Option.match({
        onNone: () => Effect.succeed(null),
        onSome: ({ info, body }) => Effect.as(Stream.runDrain(body), info),
      }),
    ),
  );

const head = (key: string) => Effect.flatMap(ContractBucket, (bucket) => bucket.head(key));

const remove = (key: string) => Effect.flatMap(ContractBucket, (bucket) => bucket.delete(key));

// How a create ended: with the object stored, or refused as one existed or as
// another writer came in between.
const create = (key: string, body: Stream.Stream<Uint8Array, "body failed">) =>
  Effect.flatMap(ContractBucket, (bucket) =>
    bucket.create({ key, contentType: "text/plain", cacheControl: "no-cache", body }),
  ).pipe(
    Effect.as("created" as const),
    Effect.catchTags({
      AssetObjectExists: () => Effect.succeed("exists" as const),
      AssetWriteConflict: () => Effect.succeed("conflict" as const),
    }),
  );

const expectEqual = <A>(label: string, expected: A, received: A) => {
  const [want, got] = [expected, received].map((value) => JSON.stringify(value));

  return want === got
    ? Effect.void
    : Effect.die(
        new Error(`AssetBucket contract violated: ${label}\nexpected: ${want}\nreceived: ${got}`),
      );
};

const expectBody = (key: string, expected: string | null) =>
  Effect.flatMap(read(key), (body) => expectEqual(`body of ${key}`, expected, body));

// Encoding checks that sizes are ByteSize values and drops fields stores may add.
const encodeInfo = Schema.encodeEffect(
  Schema.toCodecJson(
    Schema.NullOr(
      Schema.Struct({
        size: Schema.ByteSize,
        contentType: Schema.String,
        cacheControl: Schema.optionalKey(Schema.String),
      }),
    ),
  ),
);

// No cache control compares equal whether a store omits it or sets it to undefined.
const comparable = (info: AssetBucket.Info | null) => {
  if (info === null) return null;

  const { size, contentType, cacheControl } = info;

  return cacheControl === undefined ? { size, contentType } : { size, contentType, cacheControl };
};

const expectInfo = (
  label: string,
  expected: AssetBucket.Info | null,
  received: AssetBucket.Info | null,
) =>
  Effect.flatMap(
    Effect.all([encodeInfo(comparable(expected)), encodeInfo(comparable(received))]),
    ([want, got]) => expectEqual(label, want, got),
  ).pipe(Effect.orDie);

const expectHead = (key: string, expected: AssetBucket.Info | null) =>
  Effect.flatMap(head(key), (info) =>
    expectInfo(`head of ${key}`, expected, Option.getOrNull(info)),
  );

const stored = "contract/stored.txt";

// More than the 5 MiB S3 takes as one part of an upload, which a store of S3
// sends in several. No two parts of it are the same.
const large = Array.from({ length: 6 }, (_, mebibyte) =>
  new Uint8Array(1024 * 1024).fill(mebibyte + 1),
);

const putLarge = <E>(body: Stream.Stream<Uint8Array, E>) =>
  Effect.flatMap(ContractBucket, (bucket) =>
    bucket.put({
      key: stored,
      contentType: "text/plain",
      body,
      contentLength: ByteSize.mebibytes(large.length),
    }),
  );

// In the order of a listing. A store that sorts by path segments, by the units of
// UTF-16 or without regard to case has another, and one that writes a key into a
// document or a URL can change some of them.
const listed = [
  "A",
  "a",
  "a b",
  "a%2Fb+c",
  "a&b<c>",
  "a-b",
  "a.b",
  "a/b",
  "\u00fc",
  "\ue000",
  "\u{10000}",
].map((name) => `contract/list/${name}`);

const others = ["contract/lisp", "contract/list", "contract/listed"];

/** The bytes of the stored object as runs of one value, such as `1x1048576`. */
const readRuns = Effect.flatMap(ContractBucket, (bucket) => bucket.get(stored)).pipe(
  Effect.flatMap((object) =>
    Stream.runFold(
      Option.match(object, { onNone: () => Stream.empty, onSome: ({ body }) => body }),
      (): Array<{ readonly value: number; count: number }> => [],
      (runs, chunk) => {
        for (const value of chunk) {
          const last = runs.at(-1);

          if (last?.value === value) last.count += 1;
          else runs.push({ value, count: 1 });
        }

        return runs;
      },
    ),
  ),
  Effect.map((runs) => runs.map(({ value, count }) => `${value}x${count}`).join()),
);

const digits = "0123456789";

const huge = ByteSize.bytes(10n ** 310n);

const from = (offset: number, length?: number): AssetBucket.ByteRange => ({
  offset: ByteSize.bytes(offset),
  length: length === undefined ? undefined : ByteSize.bytes(length),
});

const last = (suffix: number): AssetBucket.ByteRange => ({ suffix: ByteSize.bytes(suffix) });

/** What a read of a part answers: `<bytes> <offset>+<length>/<size>`, or how it failed. */
const readPart = (range: AssetBucket.ByteRange) =>
  Effect.flatMap(ContractBucket, (bucket) => bucket.get(stored, { range })).pipe(
    Effect.flatMap(
      Option.match({
        onNone: () => Effect.succeed("missing"),
        onSome: ({ info, body, range: part }) =>
          Effect.map(
            Stream.mkString(Stream.decodeText(body)),
            (bytes) => `${bytes} ${part?.offset}+${part?.length}/${info.size}`,
          ),
      }),
    ),
    Effect.catchTag("AssetRangeNotSatisfiable", ({ size }) => Effect.succeed(`none of ${size}`)),
  );

const nested = "contract/nested";

const child = "contract/nested/child";

export const cases: ReadonlyArray<Case> = [
  {
    name: "returns the stored bytes and info",
    run: Effect.gen(function* () {
      const info = yield* put(stored, ["hello, ", "", "wörld"], "text/plain; charset=utf-8");
      const expected = { size: ByteSize.bytes(13), contentType: "text/plain; charset=utf-8" };
      yield* expectInfo("put info", expected, info);
      yield* expectHead(stored, expected);
      yield* expectBody(stored, "hello, wörld");

      yield* expectInfo(`get info of ${stored}`, expected, yield* infoFromGet(stored));
    }).pipe(Effect.orDie),
  },
  {
    name: "stores empty objects",
    run: Effect.gen(function* () {
      yield* put(stored, [], "application/octet-stream");
      yield* expectHead(stored, { size: ByteSize.zero, contentType: "application/octet-stream" });
      yield* expectBody(stored, "");
    }).pipe(Effect.orDie),
  },
  {
    name: "answers a byte range with that part and the size of the whole",
    run: Effect.gen(function* () {
      yield* put(stored, ["0123", "4567", "89"]);

      const parts: ReadonlyArray<readonly [AssetBucket.ByteRange, string]> = [
        [from(0, 1), "0 0+1/10"],
        [from(2, 4), "2345 2+4/10"],
        [from(7), "789 7+3/10"],
        [from(8, 100), "89 8+2/10"],
        [from(0), `${digits} 0+10/10`],
        [last(3), "789 7+3/10"],
        [last(100), `${digits} 0+10/10`],
        [from(10), "none of 10"],
        [from(99, 1), "none of 10"],
        [from(2, 0), "none of 10"],
        [last(0), "none of 10"],
        // More than a JavaScript number holds.
        [{ offset: ByteSize.bytes(7), length: huge }, "789 7+3/10"],
        [{ suffix: huge }, `${digits} 0+10/10`],
        [{ offset: huge }, "none of 10"],
      ];

      for (const [range, expected] of parts)
        yield* expectEqual(
          `the part ${range.offset === undefined ? `-${range.suffix}` : `${range.offset}+${range.length}`}`,
          expected,
          yield* readPart(range),
        );

      yield* put(stored, []);
      yield* expectEqual("a part of an empty object", "none of 0", yield* readPart(from(0)));
      yield* remove(stored);
      yield* expectEqual("a part of a missing object", "missing", yield* readPart(from(0, 1)));
      yield* expectEqual("no part of a missing object", "missing", yield* readPart(from(0, 0)));
    }).pipe(Effect.orDie),
  },
  {
    name: "replaces an object on put",
    run: Effect.gen(function* () {
      yield* put(stored, ["first version"]);
      yield* put(stored, ["second"], "text/markdown");
      yield* expectHead(stored, { size: ByteSize.bytes(6), contentType: "text/markdown" });
      yield* expectBody(stored, "second");
    }).pipe(Effect.orDie),
  },
  {
    name: "stores the cache control an object is served with, and replaces it on put",
    run: Effect.gen(function* () {
      const immutable = "public, max-age=31536000, immutable";
      const info = yield* put(stored, ["cached"], "text/plain", immutable);

      const expected = {
        size: ByteSize.bytes(6),
        contentType: "text/plain",
        cacheControl: immutable,
      };

      yield* expectInfo("put info", expected, info);
      yield* expectHead(stored, expected);

      yield* expectInfo(`get info of ${stored}`, expected, yield* infoFromGet(stored));

      yield* put(stored, ["uncached"]);
      yield* expectHead(stored, { size: ByteSize.bytes(8), contentType: "text/plain" });
    }).pipe(Effect.orDie),
  },
  {
    name: "keeps a key and the keys nested under it apart",
    run: Effect.gen(function* () {
      yield* put(nested, ["parent"]);
      yield* put(child, ["child"]);
      yield* remove(child);
      yield* expectBody(nested, "parent");
      yield* expectBody(child, null);
      yield* put(child, ["child"]);
      yield* remove(nested);
      yield* expectBody(child, "child");
    }).pipe(Effect.orDie),
  },
  {
    name: "reports missing objects and deletes them more than once",
    run: Effect.gen(function* () {
      yield* put(stored, ["to delete"]);
      yield* remove(stored);
      yield* expectHead(stored, null);
      yield* expectBody(stored, null);
      yield* remove(stored);
    }).pipe(Effect.orDie),
  },
  {
    name: "lists its keys a page at a time",
    run: Effect.gen(function* () {
      const bucket = yield* ContractBucket;
      const all = { prefix: "contract/list/" };

      const sorted = (keys: ReadonlyArray<string>) => [...keys].sort(AssetBucket.keyOrder);

      const expectKeys = (
        label: string,
        options: AssetBucket.ListOptions,
        expected: ReadonlyArray<string>,
      ) =>
        Effect.flatMap(bucket.list(options), ({ keys, next }) =>
          expectEqual<unknown>(
            label,
            [sorted(expected), null],
            [sorted(keys), Option.getOrNull(next)],
          ),
        );

      yield* Effect.forEach([...listed, ...others].reverse(), (key) => put(key, ["a"]));
      yield* expectKeys("keys under a prefix", all, listed);
      yield* expectKeys(
        "keys under a prefix that ends inside a name",
        { prefix: "contract/list/a" },
        listed.slice(1, 8),
      );
      yield* expectKeys("keys under a prefix of none", { prefix: "contract/list/b/" }, []);

      yield* expectKeys("as many keys as there are", { ...all, limit: listed.length }, listed);
      yield* expectKeys("keys under the longest prefix", { prefix: "a".repeat(1024) }, []);

      const pages = yield* Stream.runCollect(
        Stream.paginate(undefined as string | undefined, (cursor) =>
          Effect.map(bucket.list({ ...all, cursor, limit: 4 }), ({ keys, next }) => [[keys], next]),
        ),
      );

      yield* expectEqual("keys of all pages", sorted(listed), sorted(pages.flat()));
      yield* expectEqual("duplicate keys across pages", listed.length, new Set(pages.flat()).size);
      yield* expectEqual(
        "pages of more than 4 keys",
        [],
        pages.filter((keys) => keys.length > 4),
      );
      yield* expectEqual(
        "keys as a stream",
        sorted(listed),
        sorted(yield* Stream.runCollect(AssetBucket.keys(ContractBucket, { ...all, limit: 3 }))),
      );

      yield* Effect.forEach([...listed, ...others], remove);
      yield* expectKeys("keys once their objects are deleted", all, []);
    }).pipe(Effect.orDie),
  },
  {
    name: "refuses to list what no key starts with or a malformed cursor",
    run: Effect.gen(function* () {
      const bucket = yield* ContractBucket;

      for (const options of [
        { prefix: "\ud800" },
        { prefix: "a".repeat(1025) },
        { cursor: "\ud800" },
      ])
        yield* expectEqual(
          `result for ${JSON.stringify(options).slice(0, 40)}`,
          "UnaddressableKey",
          yield* Effect.match(bucket.list(options), {
            onFailure: ({ reason }) => reason,
            onSuccess: () => "success",
          }),
        );
    }).pipe(Effect.orDie),
  },
  {
    name: "refuses a key that no address could hold",
    run: Effect.gen(function* () {
      const bucket = yield* ContractBucket;

      for (const key of [
        "",
        "/contract/a",
        "contract//a",
        "contract/",
        "contract/../a",
        "\ud800",
      ]) {
        const input = { key, contentType: "text/plain", body: Stream.make(text("a")) };

        for (const run of [
          bucket.put(input),
          bucket.create(input),
          bucket.get(key),
          bucket.head(key),
          bucket.delete(key),
        ])
          yield* expectEqual(
            `result for the key ${JSON.stringify(key)}`,
            "UnaddressableKey",
            yield* Effect.match(run, {
              onFailure: (error) => ("reason" in error ? error.reason : error._tag),
              onSuccess: () => "success",
            }),
          );
      }
    }).pipe(Effect.orDie),
  },
  {
    name: "keeps the previous object when a body fails",
    run: Effect.gen(function* () {
      yield* put(stored, ["previous"]);

      const failing = Stream.concat(
        Stream.make(text("partial")),
        Stream.fail("body failed" as const),
      );

      const bucket = yield* ContractBucket;

      const result = yield* Effect.result(
        bucket.put({ key: stored, contentType: "text/plain", body: failing }),
      );

      yield* expectEqual(
        "error of a put whose body failed",
        "body failed",
        Result.isFailure(result) ? result.failure : "success",
      );
      yield* expectHead(stored, { size: ByteSize.bytes(8), contentType: "text/plain" });
      yield* expectBody(stored, "previous");
    }).pipe(Effect.orDie),
  },
  {
    name: "stores a body whose length is known, and keeps the object when such a body fails",
    run: Effect.gen(function* () {
      const info = yield* putLarge(Stream.fromIterable(large));
      const expected = { size: ByteSize.mebibytes(large.length), contentType: "text/plain" };
      const runs = large.map((_, mebibyte) => `${mebibyte + 1}x${1024 * 1024}`).join();

      yield* expectInfo("put info", expected, info);
      yield* expectHead(stored, expected);
      yield* expectEqual("the bytes of a large object", runs, yield* readRuns);

      const failing = Stream.concat(
        Stream.fromIterable(large.slice(1)),
        Stream.fail("body failed" as const),
      );

      yield* expectEqual<unknown>(
        "error of a large put whose body failed",
        "body failed",
        yield* Effect.flip(putLarge(failing)),
      );
      yield* expectEqual("the bytes after a put that failed", runs, yield* readRuns);
      yield* remove(stored);
    }).pipe(Effect.orDie),
  },
  {
    name: "creates an object only where there is none",
    run: Effect.gen(function* () {
      yield* remove(stored);
      yield* expectEqual(
        "first create",
        "created",
        yield* create(stored, Stream.make(text("one"))),
      );
      yield* expectHead(stored, {
        size: ByteSize.bytes(3),
        contentType: "text/plain",
        cacheControl: "no-cache",
      });
      yield* expectEqual(
        "second create",
        "exists",
        yield* create(stored, Stream.make(text("two"))),
      );
      yield* expectBody(stored, "one");
      yield* remove(stored);
      yield* expectEqual(
        "create after a deletion",
        "created",
        yield* create(stored, Stream.make(text("three"))),
      );
      yield* expectBody(stored, "three");
    }).pipe(Effect.orDie),
  },
  {
    name: "stores nothing when the body of a create fails",
    run: Effect.gen(function* () {
      yield* remove(stored);

      const failing = Stream.concat(
        Stream.make(text("partial")),
        Stream.fail("body failed" as const),
      );

      yield* expectEqual<unknown>(
        "error of a create whose body failed",
        "body failed",
        yield* Effect.flip(create(stored, failing)),
      );
      yield* expectHead(stored, null);
    }).pipe(Effect.orDie),
  },
  {
    name: "lets one of the writers racing to create an object succeed",
    run: Effect.gen(function* () {
      yield* remove(stored);

      const writers = ["a", "b", "c", "d", "e", "f"];

      const outcomes = yield* Effect.forEach(
        writers,
        // Yields before its bytes, so a store that checks for the object
        // before it reads the body lets every writer through.
        (writer) => create(stored, Stream.fromEffect(Effect.as(Effect.yieldNow, text(writer)))),
        { concurrency: writers.length },
      );

      const winners = writers.filter((_, index) => outcomes[index] === "created");

      yield* expectEqual("writers that created the object", 1, winners.length);
      yield* expectBody(stored, winners.join());
    }).pipe(Effect.orDie),
  },
];
