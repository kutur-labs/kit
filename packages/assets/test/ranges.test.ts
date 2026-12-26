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
])
  it.effect(`fails where a storage answers with ${answer}`, () =>
    Effect.gen(function* () {
      expect(yield* Effect.flip(reading)).toEqual(
        new AssetBucket.AssetBucketError({ operation: "get", bucket: "private", reason }),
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
    });

    expect(yield* Effect.provideService(reading, Private, bucket)).toBe("234");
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

  for (const ignored of [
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
