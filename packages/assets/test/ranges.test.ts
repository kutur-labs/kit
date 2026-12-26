import * as Credentials from "@distilled.cloud/aws/Credentials";
import * as Endpoint from "@distilled.cloud/aws/Endpoint";
import { it } from "@effect/vitest";
import {
  ByteSize,
  Context,
  Duration,
  Effect,
  ErrorReporter,
  Layer,
  Option,
  Redacted,
  Schema,
  Stream,
} from "effect";
import { HttpClient, HttpClientResponse, HttpRouter } from "effect/http";
import { expect, expectTypeOf, it as test } from "vitest";

import * as Asset from "../src/Asset.ts";
import * as AssetBucket from "../src/AssetBucket.ts";
import * as AssetSigning from "../src/AssetSigning.ts";
import * as DeliveryLocal from "../src/delivery/local.ts";
import * as Memory from "../src/memory.ts";
import * as S3Assets from "../src/s3.ts";
import * as SigningLocal from "../src/signing/local.ts";

class Private extends AssetBucket.Service<Private>()("private") {}

const Film = Asset.make("film", { bucket: Private, contentTypes: ["video/mp4"], maxSize: 10 });

const film = Asset.Key.make("film");

const stored = "film/film";

const encode = (text: string) => new TextEncoder().encode(text);

const text = (body: Stream.Stream<Uint8Array, AssetBucket.AssetBucketError>) =>
  Stream.mkString(Stream.decodeText(body));

const range = { offset: ByteSize.bytes(2), length: ByteSize.bytes(3) };

const store = Effect.flatMap(Private, (bucket) =>
  bucket.put({ key: stored, contentType: "video/mp4", body: Stream.make(encode("0123456789")) }),
);

it.effect("gives a part of an asset, and checks the whole object as `get` does", () =>
  Effect.gen(function* () {
    yield* store;

    const part = Option.getOrThrow(yield* Film.get(film, { range }));

    expect(part.info.size).toBe(ByteSize.bytes(10));
    expect(part.range).toEqual(range);
    expect(yield* text(part.body)).toBe("234");

    const outside = yield* Effect.flip(Film.get(film, { range: { offset: ByteSize.bytes(10) } }));

    expect(outside).toEqual(
      new AssetBucket.RangeNotSatisfiable({ bucket: "private", size: ByteSize.bytes(10) }),
    );

    // The part fits in maxSize, and the object does not.
    const Clip = Asset.make("film", { bucket: Private, contentTypes: ["video/mp4"], maxSize: 5 });

    expect(yield* Effect.flip(Clip.get(film, { range }))).toEqual(
      new Asset.UnexpectedSize({ asset: "film", maxSize: ByteSize.bytes(5) }),
    );
  }).pipe(Effect.provide(Memory.layer(Private))),
);

const s3 = (answer: (range: string | undefined) => Response) =>
  S3Assets.layer(Private, { bucket: "films", addressing: "path" }).pipe(
    Layer.provide([
      Endpoint.of("https://storage.test"),
      Credentials.fromCredentials(
        { accessKeyId: Redacted.make("key id"), secretAccessKey: Redacted.make("secret") },
        "eu-central-1",
      ),
      Layer.succeed(
        HttpClient.HttpClient,
        HttpClient.make((request) =>
          Effect.sync(() => HttpClientResponse.fromWeb(request, answer(request.headers["range"]))),
        ),
      ),
    ]),
  );

const partial = (body: string, contentRange: string) =>
  new Response(body, {
    status: 206,
    headers: {
      "content-type": "video/mp4",
      "content-length": String(body.length),
      "content-range": contentRange,
    },
  });

const reading = Effect.flatMap(Private, (bucket) => bucket.get(stored, { range })).pipe(
  Effect.flatMap((object) => text(Option.getOrThrow(object).body)),
);

it.effect("asks S3 for the part alone", () => {
  const asked: Array<string | undefined> = [];

  const layer = s3((header) => {
    asked.push(header);

    return partial("234", "bytes 2-4/10");
  });

  return Effect.gen(function* () {
    expect(yield* reading).toBe("234");

    const bucket = yield* Private;

    yield* Effect.exit(bucket.get(stored, { range: { offset: ByteSize.bytes(2) } }));
    yield* Effect.exit(bucket.get(stored, { range: { suffix: ByteSize.bytes(3) } }));
    yield* Effect.exit(bucket.get(stored));

    expect(asked).toEqual(["bytes=2-4", "bytes=2-", "bytes=-3", undefined]);
  }).pipe(Effect.provide(layer));
});

it.effect("fails where an object grew after its storage refused the range", () =>
  Effect.gen(function* () {
    let size = "10";

    const answer = (header: string | undefined) =>
      header === undefined
        ? new Response(null, { headers: { "content-type": "video/mp4", "content-length": size } })
        : new Response("<Error><Code>InvalidRange</Code></Error>", { status: 416 });

    const get = Effect.flatMap(Private, (bucket) =>
      bucket.get(stored, { range: { offset: ByteSize.bytes(10) } }),
    ).pipe(Effect.flip, Effect.provide(s3(answer)));

    expect(yield* get).toEqual(
      new AssetBucket.RangeNotSatisfiable({ bucket: "private", size: ByteSize.bytes(10) }),
    );

    size = "20";

    expect(yield* get).toEqual(
      new AssetBucket.AssetBucketError({
        operation: "get",
        bucket: "private",
        reason: "UnexpectedRange",
        names: ["UnexpectedRange"],
      }),
    );
  }),
);

it.effect("cuts the part from the whole where a storage ignores the range", () =>
  Effect.gen(function* () {
    expect(yield* reading).toBe("234");
  }).pipe(
    Effect.provide(
      s3(
        () =>
          new Response("0123456789", {
            headers: { "content-type": "video/mp4", "content-length": "10" },
          }),
      ),
    ),
  ),
);

it.effect("reads a part whose numbers a storage pads with zeros", () => {
  const zeros = "0".repeat(20);

  return Effect.gen(function* () {
    expect(yield* reading).toBe("234");
  }).pipe(Effect.provide(s3(() => partial("234", `bytes ${zeros}2-${zeros}4/${zeros}10`))));
});

const unnamed = (status: number, headers: Record<string, string> = {}) =>
  new Response("234", {
    status,
    headers: { "content-type": "video/mp4", "content-length": "3", ...headers },
  });

for (const { answer, response, reason } of [
  {
    answer: "a part it does not name",
    response: () => unnamed(206),
    reason: "UnexpectedRange",
  },
  {
    answer: "a part of an object it names no size of, as several parts are",
    response: () => unnamed(206, { "content-type": "multipart/byteranges; boundary=a" }),
    reason: "UnexpectedRange",
  },
  {
    answer: "a whole object that it names a part of",
    response: () => unnamed(200, { "content-range": "bytes 2-4/10" }),
    reason: "UnexpectedRange",
  },
  {
    answer: "a part past the end of the object",
    response: () => partial("234", "bytes 2-4/4"),
    reason: "UnexpectedRange",
  },
  {
    answer: "a part that ends before it starts",
    response: () => partial("", "bytes 2-1/10"),
    reason: "UnexpectedRange",
  },
  {
    answer: "another part",
    response: () => partial("345", "bytes 3-5/10"),
    reason: "UnexpectedRange",
  },
  {
    answer: "a part of an object of unknown size",
    response: () => partial("234", "bytes 2-4/*"),
    reason: "UnexpectedRange",
  },
  {
    answer: "less of the part than it says",
    response: () => partial("23", "bytes 2-4/10"),
    reason: "UnexpectedBodySize",
  },
] as const)
  it.effect(`fails where a storage answers with ${answer}`, () =>
    Effect.gen(function* () {
      expect(yield* Effect.flip(reading)).toEqual(
        new AssetBucket.AssetBucketError({
          operation: "get",
          bucket: "private",
          reason,
          names: [reason],
        }),
      );
    }).pipe(Effect.provide(s3(response))),
  );

for (const [answer, contentRange] of [
  ["that it names", "bytes 0-2/10"],
  ["that it does not name", undefined],
  ["that is the whole", "bytes 0-2/3"],
] as const)
  it.effect(`refuses a part ${answer} from a storage asked for the whole, and closes it`, () =>
    Effect.gen(function* () {
      const closed: Array<string> = [];

      const body = new ReadableStream<Uint8Array>(
        {
          pull: () => {
            closed.push("pulled");
          },
          cancel: () => {
            closed.push("cancelled");
          },
        },
        { highWaterMark: 0 },
      );

      const answered = new Response(body, {
        status: 206,
        headers: {
          "content-type": "video/mp4",
          "content-length": "3",
          ...(contentRange !== undefined && { "content-range": contentRange }),
        },
      });

      const get = Effect.flatMap(Private, (bucket) => bucket.get(stored));

      expect(
        yield* Effect.flip(
          Effect.provide(
            get,
            s3(() => answered),
          ),
        ),
      ).toEqual(
        new AssetBucket.AssetBucketError({
          operation: "get",
          bucket: "private",
          reason: "UnexpectedRange",
          names: ["UnexpectedRange"],
        }),
      );
      expect(closed).toEqual(["cancelled"]);
    }),
  );

it.effect("reads no more of a body than the part it cuts from it", () =>
  Effect.gen(function* () {
    let closed = 0;

    const bucket = AssetBucket.make(Private, {
      put: () => Effect.die("unused"),
      create: () => Effect.die("unused"),
      // Knows nothing of ranges.
      get: () =>
        Effect.succeedSome({
          info: { size: ByteSize.bytes(10), contentType: "video/mp4" },
          body: Stream.make(encode("0"), encode("123"), encode("4567")).pipe(
            Stream.concat(Stream.fromEffect(Effect.die("read past the part"))),
            Stream.ensuring(
              Effect.sync(() => {
                closed += 1;
              }),
            ),
          ),
        }),
      head: () => Effect.succeedNone,
      delete: () => Effect.void,
      list: () => Effect.die("unused"),
    });

    expect(yield* Effect.provideService(reading, Private, bucket)).toBe("234");
    expect(closed).toBe(1);
  }),
);

const unused = {
  put: () => Effect.die("unused"),
  create: () => Effect.die("unused"),
  head: () => Effect.die("unused"),
  delete: () => Effect.die("unused"),
  list: () => Effect.die("unused"),
};

const part = (offset: number, length: number) => ({
  offset: ByteSize.bytes(offset),
  length: ByteSize.bytes(length),
});

const digits = "0123456789";

/** A read of the film, what its bucket answers with, and what the read gives or fails with. */
interface Read {
  readonly answer: string;
  readonly asked?: AssetBucket.ByteRange;
  readonly held?: AssetBucket.Part;
  readonly body: string;
  readonly gives?: string;
  readonly fails?: string;
}

const unexpected = "UnexpectedRange";

const reads: ReadonlyArray<Read> = [
  { answer: "the whole", body: digits, gives: digits },
  { answer: "a part, unasked", held: part(2, 3), body: "234", fails: unexpected },
  {
    answer: "more than the object has, unasked",
    held: part(0, 20),
    body: digits.repeat(2),
    fails: unexpected,
  },
  { answer: "the part", asked: part(2, 3), held: part(2, 3), body: "234", gives: "234" },
  { answer: "the whole for a part", asked: part(2, 3), body: digits, gives: "234" },
  { answer: "another part", asked: part(1, 1), held: part(3, 1), body: "3", fails: unexpected },
  {
    answer: "a longer part",
    asked: part(1, 1),
    held: part(0, 20),
    body: digits.repeat(2),
    fails: unexpected,
  },
  {
    answer: "more bytes than the part has",
    asked: part(1, 1),
    held: part(1, 1),
    body: digits,
    fails: "UnexpectedBodySize",
  },
  {
    answer: "a part for a range past its end",
    asked: { offset: ByteSize.bytes(10) },
    held: part(10, 1),
    body: "0",
    fails: "AssetRangeNotSatisfiable",
  },
];

const gets = (object: AssetBucket.StoredObject) => ({
  ...unused,
  get: () => Effect.succeedSome(object),
});

for (const { answer, asked, held, body, gives, fails } of reads)
  for (const [origin, bucketOf] of [
    [
      "made with `make`",
      (object: AssetBucket.StoredObject) => AssetBucket.make(Private, gets(object)),
    ],
    ["of the app", (object: AssetBucket.StoredObject) => Private.of(gets(object))],
  ] as const)
    it.effect(
      `an asset ${fails === undefined ? "reads" : "refuses"} ${answer} from a bucket ${origin}`,
      () =>
        Effect.gen(function* () {
          let closed = 0;

          const bucket = bucketOf({
            info: { size: ByteSize.bytes(10), contentType: "video/mp4" },
            range: held,
            body: Stream.make(encode(body)).pipe(
              Stream.ensuring(
                Effect.sync(() => {
                  closed += 1;
                }),
              ),
            ),
          });

          const read = Film.get(film, { range: asked }).pipe(
            Effect.map(Option.getOrThrow),
            Effect.flatMap((found) =>
              Effect.map(text(found.body), (bytes) => ({ bytes, range: found.range })),
            ),
            Effect.provideService(Private, bucket),
          );

          const outcome = yield* Effect.match(read, {
            onFailure: (error) => ("reason" in error ? error.reason : error._tag),
            onSuccess: (part) => part,
          });

          expect(outcome).toEqual(fails ?? { bytes: gives, range: asked });
          expect(closed).toBe(1);
        }),
    );

const secret = Redacted.make("development secret");

const signed = AssetSigning.presignGet(Film, film, { expiresIn: Duration.minutes(5) }).pipe(
  Effect.map(({ url }) => url),
  Effect.provide(SigningLocal.layer(Private, { baseUrl: "/files", secret })),
);

for (const [name, routes, url] of [
  [
    "delivery",
    DeliveryLocal.routes(Private, { baseUrl: "/files" }),
    Effect.succeed("/files/film/film"),
  ],
  ["signing", SigningLocal.routes(Private, { baseUrl: "/files", secret }), signed],
] as const)
  it.live(`serves a part of an object to a Range request through the routes of ${name}`, () =>
    Effect.gen(function* () {
      yield* store;

      const { handler, dispose } = HttpRouter.toWebHandler(routes, { disableLogger: true });

      yield* Effect.addFinalizer(() => Effect.promise(dispose));

      const context = yield* Effect.context<Private>();
      const path = yield* url;

      const ask = (headers: Record<string, string>) =>
        Effect.promise(async () => {
          const response = await handler(
            new Request(`http://localhost${path}`, { headers }),
            Context.pick(Private)(context),
          );

          return [
            response.status,
            response.headers.get("content-range"),
            response.headers.get("content-length"),
            await response.text(),
          ];
        });

      const whole = [200, null, "10", "0123456789"];

      expect(yield* ask({})).toEqual(whole);
      expect(yield* ask({ range: "bytes=2-4" })).toEqual([206, "bytes 2-4/10", "3", "234"]);
      expect(yield* ask({ range: "bytes=8-" })).toEqual([206, "bytes 8-9/10", "2", "89"]);
      expect(yield* ask({ range: "bytes=-1" })).toEqual([206, "bytes 9-9/10", "1", "9"]);
      expect(yield* ask({ range: "bytes=10-" })).toEqual([416, "bytes */10", null, ""]);
      // Numbers past what a client could take, and past what any object has.
      const huge = "9".repeat(310);

      expect(yield* ask({ range: `bytes=2-${huge}` })).toEqual([
        206,
        "bytes 2-9/10",
        "8",
        "23456789",
      ]);
      expect(yield* ask({ range: `bytes=-${huge}` })).toEqual([
        206,
        "bytes 0-9/10",
        "10",
        "0123456789",
      ]);
      expect(yield* ask({ range: `bytes=${huge}-` })).toEqual([416, "bytes */10", null, ""]);
      // A server may ignore these, and has nothing to compare an `If-Range` with.
      expect(yield* ask({ range: "bytes=0-1,4-5" })).toEqual(whole);
      expect(yield* ask({ range: "bytes=2-4", "if-range": '"etag"' })).toEqual(whole);
    }).pipe(Effect.scoped, Effect.provide(Memory.layer(Private))),
  );

test("reads a Range header, and none from one that a server ignores", () => {
  const bytes = ByteSize.bytes;

  expect(
    ["bytes=0-0", "bytes=2-4", "BYTES= 2-4 ", "bytes=7-", "bytes=-3", "bytes=-0"].map(
      AssetBucket.parseRange,
    ),
  ).toEqual([
    { offset: bytes(0), length: bytes(1) },
    range,
    range,
    { offset: bytes(7) },
    { suffix: bytes(3) },
    { suffix: bytes(0) },
  ]);

  // No object is this large, and a client could not take the number.
  const largest = bytes(Number.MAX_SAFE_INTEGER);
  const huge = "9".repeat(310);

  expect(
    [`bytes=0-${huge}`, `bytes=7-${huge}`, `bytes=-${huge}`, `bytes=${huge}-`].map(
      AssetBucket.parseRange,
    ),
  ).toEqual([
    { offset: bytes(0), length: largest },
    { offset: bytes(7), length: bytes(largest - 6n) },
    { suffix: largest },
    { offset: largest },
  ]);
  expect(AssetBucket.parseRange(`bytes=${"0".repeat(310)}2-04`)).toEqual(range);

  for (const ignored of [
    `bytes=${huge}-${huge.slice(1)}`,
    `bytes=${huge}-5`,
    undefined,
    "",
    "bytes",
    "bytes=",
    "bytes=-",
    "bytes=4-2",
    "bytes=0-1,4-5",
    "bytes=a-b",
    "bytes=0x1-2",
    "bytes=1.5-2",
    "items=0-1",
  ])
    expect(AssetBucket.parseRange(ignored)).toBeUndefined();
});

test("answers a range that cannot be satisfied with 416, and does not report it", () => {
  const error = new AssetBucket.RangeNotSatisfiable({ bucket: "a", size: ByteSize.bytes(10) });

  const encoded = Schema.encodeSync(Schema.toCodecJson(AssetBucket.RangeNotSatisfiable))(error);

  expect(encoded).toHaveProperty("_tag", "AssetRangeNotSatisfiable");
  expect(encoded).toMatchObject({ bucket: "a", size: "10" });
  expect(Schema.resolveAnnotations(AssetBucket.RangeNotSatisfiable)?.["httpApiStatus"]).toBe(416);
  expect(error[ErrorReporter.ignore]).toBe(true);
});

test("fails with `RangeNotSatisfiable` only where a range is given", () => {
  expectTypeOf(Film.get(film)).toEqualTypeOf<
    Effect.Effect<Option.Option<Asset.StoredObject<"video/mp4">>, Asset.ReadError, Private>
  >();

  const header: string | undefined = "bytes=0-1";

  expectTypeOf(Film.get(film, { range: AssetBucket.parseRange(header) })).toEqualTypeOf<
    Effect.Effect<
      Option.Option<Asset.StoredObject<"video/mp4">>,
      Asset.ReadError | AssetBucket.RangeNotSatisfiable,
      Private
    >
  >();
});

test("takes a range with an offset or with a suffix, and not with both", () => {
  const two = ByteSize.bytes(2);

  // Values, so nothing but the types of the fields is checked.
  const both = { offset: two, suffix: two };
  const lengthOfSuffix = { length: two, suffix: two };

  expectTypeOf({ offset: two, length: two }).toExtend<AssetBucket.ByteRange>();
  expectTypeOf({ suffix: two }).toExtend<AssetBucket.ByteRange>();
  expectTypeOf({
    offset: two,
    length: undefined,
    suffix: undefined,
  }).toExtend<AssetBucket.ByteRange>();

  // @ts-expect-error -- a range has an offset or a suffix
  Film.get(film, { range: both });
  // @ts-expect-error -- a suffix has no length
  Film.get(film, { range: lengthOfSuffix });
});

it.effect("reads from an offset where a suffix is given as undefined", () =>
  Effect.gen(function* () {
    yield* store;

    const found = yield* Film.get(film, { range: { ...range, suffix: undefined } });

    expect(yield* text(Option.getOrThrow(found).body)).toBe("234");
  }).pipe(Effect.provide(Memory.layer(Private))),
);
