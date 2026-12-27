import { readFileSync } from "node:fs";

import * as Credentials from "@distilled.cloud/aws/Credentials";
import * as Endpoint from "@distilled.cloud/aws/Endpoint";
import * as S3 from "@distilled.cloud/aws/s3";
import { it } from "@effect/vitest";
import * as RustfsContainer from "@kutur-kit/testcontainers/RustfsContainer";
import { rustfs } from "@kutur-kit/testcontainers/vitest";
import { DateTime, Duration, Effect, HashSet, Layer, Option, Redacted, Stream } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";
import { TestClock } from "effect/testing";
import { describe, expect, it as test } from "vitest";

import * as AssetBucket from "../src/AssetBucket.ts";
import { listedUploads, type UploadsRequest } from "../src/internal/s3-documents.ts";
import * as S3Assets from "../src/s3.ts";

class Files extends AssetBucket.Service<Files>()("files") {}

const location = { bucket: "files", addressing: "virtual-hosted" } as const;

const credentials = Credentials.fromCredentials(
  { accessKeyId: Redacted.make("key id"), secretAccessKey: Redacted.make("secret") },
  "auto",
);

type Document = string | Uint8Array<ArrayBuffer> | ReadableStream<Uint8Array<ArrayBuffer>>;

/** A storage that answers each request with status 200 and what `answer` gives, and keeps the requests. */
const storage = (answer: (url: URL, method: string) => Document | Response) => {
  const asked: Array<string> = [];

  const services = Layer.mergeAll(
    credentials,
    Endpoint.of("https://storage.test"),
    Layer.succeed(
      HttpClient.HttpClient,
      HttpClient.make((request, url) =>
        Effect.sync(() => {
          asked.push(`${request.method} ${url.href}`);

          const answered = answer(url, request.method);

          return HttpClientResponse.fromWeb(
            request,
            answered instanceof Response ? answered : new Response(answered),
          );
        }),
      ),
    ),
  );

  return { asked, services };
};

const contents = (...keys: ReadonlyArray<string>) =>
  keys.map((key) => `<Contents><Key>${key}</Key></Contents>`).join("");

const xmlns = ' xmlns="http://s3.amazonaws.com/doc/2006-03-01/"';

const listing = (...fields: ReadonlyArray<string>) =>
  `<?xml version="1.0"?><ListBucketResult>${fields.join("")}</ListBucketResult>`;

const count = (keys: number) => `<KeyCount>${keys}</KeyCount>`;
const flag = (word: string) => `<IsTruncated>${word}</IsTruncated>`;
const ends = flag("false");
const next = "<NextContinuationToken>YXVkaW8vYw==</NextContinuationToken>";
const goesOn = `${flag("true")}${next}`;

const parametersOf = (request: string) =>
  Object.fromEntries(new URL(request.split(" ")[1] ?? "").searchParams);

/** Lists what comes after `audio/b` under `audio/` from a storage that answers with the document. */
const list = (
  document: Document | Response,
  options: AssetBucket.ListOptions = page,
  from: S3Assets.LayerOptions = location,
) =>
  Effect.flatMap(Files, (files) => files.list(options)).pipe(
    Effect.provide(
      S3Assets.layer(Files, from).pipe(Layer.provide(storage(() => document).services)),
    ),
  );

const page: AssetBucket.ListOptions = { prefix: "audio/", after: "audio/b", limit: 2 };

const refusal = (
  document: Document | Response,
  options?: AssetBucket.ListOptions,
  from?: S3Assets.LayerOptions,
) => Effect.map(Effect.flip(list(document, options, from)), ({ reason }) => reason);

const repeating = { ...location, repeatsStartAfterAsToken: true } as const;

describe("a listing of S3", () => {
  it.effect.each([
    ["is empty", ""],
    ["is no document", "Welcome"],
    ["is another document", "<html><body>Welcome</body></html>"],
    ["is of something else", `<ListVersionsResult>${count(0)}${ends}</ListVersionsResult>`],
    ["is inside another document", `<Result><ListBucketResult/></Result>`],
    ["says nothing", listing()],
    ["does not say whether it goes on", listing(count(0))],
    ["does not count", listing(ends)],
    ["counts more than it has", listing(count(1), ends)],
    ["counts less than it has", listing(count(0), ends, contents("audio/c"))],
    ["counts twice", listing(count(0), count(0), ends)],
    ["says twice whether it goes on", listing(count(0), ends, ends)],
    ["goes on after nothing", listing(count(0), goesOn)],
    ["does not say where it goes on", listing(count(1), flag("true"), contents("audio/c"))],
    [
      "has nothing for where it goes on",
      listing(count(1), flag("true"), "<NextContinuationToken/>", contents("audio/c")),
    ],
    ["ends and says where it goes on", listing(count(1), ends, next, contents("audio/c"))],
    ["has an object without a key", listing(count(1), ends, "<Contents><Size>1</Size></Contents>")],
    ["has an object with an empty key", listing(count(1), ends, contents(""))],
    [
      "has an object with two keys",
      listing(count(1), ends, "<Contents><Key>audio/c</Key><Key>audio/d</Key></Contents>"),
    ],
    // Each has objects that a reader of known names alone does not see.
    ["has objects under another name", listing(count(0), ends, "<Object><Key>a</Key></Object>")],
    ["has objects in another list", listing(count(0), ends, `<Files>${contents("a")}</Files>`)],
    [
      "has objects of another namespace",
      listing(count(0), ends, '<x:Contents xmlns:x="urn:x"><x:Key>a</x:Key></x:Contents>'),
    ],
    [
      "has a key of another namespace",
      listing(count(1), ends, '<Contents><Key xmlns="urn:x">audio/c</Key></Contents>'),
    ],
    ["has a text among its fields", listing(count(0), ends, "audio/c")],
    [
      "has the start of some keys in place of the keys",
      listing(count(0), ends, "<CommonPrefixes><Prefix>audio/c/</Prefix></CommonPrefixes>"),
    ],
    // The S3 client takes any word but `true` for a list that ends, and spaces for the number 0.
    ...["", "1", "True", "FALSE", "yes", " true", "false\n"].map(
      (word) =>
        [
          `has ${JSON.stringify(word)} for whether it goes on`,
          listing(count(0), flag(word)),
        ] as const,
    ),
    ...["", " ", "all", "0x0", "0.0", "-0", "00", " 0", "0e0"].map(
      (number) =>
        [
          `counts ${JSON.stringify(number)}`,
          listing(`<KeyCount>${number}</KeyCount>`, ends),
        ] as const,
    ),
  ] as const)("proves nothing if it %s", ([, document]) =>
    Effect.gen(function* () {
      expect(yield* refusal(document)).toBe("IncompleteListing");
    }),
  );

  it.effect("proves nothing wherever it was cut, or if a byte of it is no text", () =>
    Effect.gen(function* () {
      const whole = listing(count(1), ends, contents("audio/c"));

      expect(yield* list(whole)).toEqual({ keys: ["audio/c"], next: Option.none() });

      for (let length = 0; length < whole.length; length += 1)
        expect(yield* refusal(whole.slice(0, length))).toBe("IncompleteListing");

      const broken = new TextEncoder().encode(listing(count(1), ends, contents("audio/*")));

      broken[broken.indexOf(42)] = 255;
      expect(yield* refusal(broken)).toBe("IncompleteListing");
    }),
  );

  it.effect.each([
    ["is of another bucket", "<Name>others</Name>"],
    ["names two buckets", "<Name>files</Name><Name>files</Name>"],
    ["is of another prefix", "<Prefix>video/</Prefix>"],
    ["begins after another key", "<StartAfter>audio/</StartAfter>"],
    ["goes on with another one", "<ContinuationToken>YQ==</ContinuationToken>"],
    [
      "goes on with the key it begins after",
      "<ContinuationToken>audio/b</ContinuationToken><StartAfter>audio/b</StartAfter>",
    ],
    ["leaves out what has a delimiter", "<Delimiter>/</Delimiter>"],
    ["has its keys in another form", "<EncodingType>url</EncodingType>"],
    ["is of the older kind", "<Marker>audio/b</Marker>"],
    ["may have no key", "<MaxKeys>0</MaxKeys>"],
    ["may have fewer keys than it has", "<MaxKeys>1</MaxKeys>"],
    ["may have a number of keys that is none", "<MaxKeys>all</MaxKeys>"],
    ["may have a number of keys and more", "<MaxKeys>2 or 3</MaxKeys>"],
    ["may have a number of keys after a word", "<MaxKeys>about 2</MaxKeys>"],
  ] as const)("is no answer if it %s", ([, field]) =>
    Effect.gen(function* () {
      const document = listing(field, count(2), ends, contents("audio/c", "audio/d"));

      expect(yield* refusal(document)).toBe("UnexpectedListing");
    }),
  );

  it.effect.each(["StartAfter", "ContinuationToken"])(
    "is no first page if it begins after the key in %s",
    (field) =>
      Effect.gen(function* () {
        const document = listing(`<${field}>audio/b</${field}>`, count(0), ends);

        expect(yield* refusal(document, { prefix: "audio/" })).toBe("UnexpectedListing");
      }),
  );

  it.effect.each([
    ["none", ""],
    ["an empty one", "<ContinuationToken/>"],
    [
      "the key it begins after",
      "<ContinuationToken>audio/b</ContinuationToken><StartAfter>audio/b</StartAfter>",
    ],
  ] as const)("can have %s for its token where the storage repeats that key", ([, field]) =>
    Effect.gen(function* () {
      const document = listing(field, count(1), ends, contents("audio/c"));

      expect(yield* list(document, page, repeating)).toEqual({
        keys: ["audio/c"],
        next: Option.none(),
      });
    }),
  );

  it.effect.each([
    ["another token", "<ContinuationToken>YQ==</ContinuationToken>", page],
    [
      "another token beside the key it begins after",
      "<ContinuationToken>YQ==</ContinuationToken><StartAfter>audio/b</StartAfter>",
      page,
    ],
    [
      "that key twice",
      "<ContinuationToken>audio/b</ContinuationToken><ContinuationToken>audio/b</ContinuationToken><StartAfter>audio/b</StartAfter>",
      page,
    ],
    [
      "that key and begins after another",
      "<ContinuationToken>audio/b</ContinuationToken><StartAfter>audio/</StartAfter>",
      page,
    ],
    [
      "that key and does not say what it begins after",
      "<ContinuationToken>audio/b</ContinuationToken>",
      page,
    ],
    [
      "a key and none was asked for",
      "<ContinuationToken>audio/b</ContinuationToken>",
      { prefix: "audio/" },
    ],
  ] as const)(
    "is no answer if it has %s where the storage repeats the key it begins after",
    ([, field, options]) =>
      Effect.gen(function* () {
        const document = listing(field, count(1), ends, contents("audio/c"));

        expect(yield* refusal(document, options, repeating)).toBe("UnexpectedListing");
      }),
  );

  it.effect("takes the key for a token only where the option is true itself", () =>
    Effect.gen(function* () {
      const field =
        "<ContinuationToken>audio/b</ContinuationToken><StartAfter>audio/b</StartAfter>";

      const document = listing(field, count(1), ends, contents("audio/c"));

      // What a configuration read from the environment can hold, which the types allow through `Options`.
      const read = { ...location, repeatsStartAfterAsToken: "false" } as const;
      const fromText: S3Assets.Options = read;

      expect(yield* refusal(document, page, fromText)).toBe("UnexpectedListing");
    }),
  );

  it.effect("goes by options that are getters of a class", () =>
    Effect.gen(function* () {
      class Config implements S3Assets.LayerOptions {
        get bucket() {
          return location.bucket;
        }

        get addressing() {
          return location.addressing;
        }

        get repeatsStartAfterAsToken() {
          return true;
        }
      }

      const field =
        "<ContinuationToken>audio/b</ContinuationToken><StartAfter>audio/b</StartAfter>";

      const document = listing(field, count(1), ends, contents("audio/c"));

      expect(yield* list(document, page, new Config())).toEqual({
        keys: ["audio/c"],
        next: Option.none(),
      });
    }),
  );

  it.effect("fails with what the storage refused it for, also without a body", () =>
    Effect.gen(function* () {
      const missing = new Response("<Error><Code>NoSuchBucket</Code></Error>", { status: 404 });
      const denied = new Response(null, { status: 403 });

      expect(yield* refusal(missing)).toBe("NoSuchBucket");
      expect(yield* refusal(denied)).toBe("AccessDeniedException");
    }),
  );

  it.effect("is the one that was asked for if it says so, or says nothing of it", () =>
    Effect.gen(function* () {
      const empties =
        "<Name/><Prefix/><StartAfter/><ContinuationToken/><Delimiter/><EncodingType/><MaxKeys/>";

      const echo =
        "<Name>files</Name><Prefix>audio/</Prefix><StartAfter>audio/b</StartAfter><MaxKeys>2</MaxKeys>";

      for (const fields of ["", empties, echo, "<Region>fra</Region>", "\n  "]) {
        const document = listing(fields, count(2), goesOn, contents("audio/c", "audio/d&amp;e"));

        expect(
          yield* list(document.replace("<ListBucketResult>", `<ListBucketResult${xmlns}>`)),
        ).toEqual({
          keys: ["audio/c", "audio/d&e"],
          next: Option.some("audio/d&e"),
        });
      }
    }),
  );

  // It decodes a listing of about 6 MB, a third of a second's work alone. In `pnpm check` on a
  // CI runner, which tests the other packages at the same time, it took 2.9 to 5.2 seconds in six
  // runs from 52077174635 to 52106529059, and the last went past Vitest's default of five.
  it.effect(
    "is as long as 1000 of the longest keys, and is not read to the end if it has none",
    () =>
      Effect.gen(function* () {
        const long = Array.from({ length: 1000 }, (_, index) =>
          `${index + 1000}`.padEnd(1024, '"'),
        );

        const { keys } = yield* list(
          listing(count(1000), ends, contents(...long.map((key) => key.replaceAll('"', "&quot;")))),
          {},
        );

        expect(keys).toEqual(long);

        let read = 0;

        const endless = new ReadableStream<Uint8Array<ArrayBuffer>>({
          pull: (controller) => {
            read += 1;
            controller.enqueue(new Uint8Array(1024 * 1024).fill(32));
          },
        });

        expect(yield* refusal(endless)).toBe("DecodeError");
        expect(read).toBeLessThan(20);
      }),
    15_000,
  );

  it.effect("is asked for with the bucket in the host and the key it goes on after", () =>
    Effect.gen(function* () {
      const { asked, services } = storage((url) =>
        url.searchParams.has("start-after")
          ? listing(count(1), ends, contents("audio/c+d"))
          : listing(count(2), goesOn, contents("audio/a", "audio/b c")),
      );

      const keys = yield* Stream.runCollect(
        AssetBucket.keys(Files, { prefix: "audio/", limit: 2 }),
      ).pipe(Effect.provide(S3Assets.layer(Files, location).pipe(Layer.provide(services))));

      expect(keys).toEqual(["audio/a", "audio/b c", "audio/c+d"]);
      expect(asked.map(parametersOf)).toEqual([
        { "list-type": "2", "max-keys": "2", prefix: "audio/" },
        { "list-type": "2", "max-keys": "2", prefix: "audio/", "start-after": "audio/b c" },
      ]);
      expect(asked[0]).toMatch(/^GET https:\/\/files\.storage\.test\/\?/u);
    }),
  );
});

const upload = (key: string, uploadId: string, initiated: string) =>
  `<Upload><Key>${key}</Key><UploadId>${uploadId}</UploadId><Initiated>${initiated}</Initiated><Owner><ID>1</ID></Owner></Upload>`;

const uploads = (...fields: ReadonlyArray<string>) =>
  `<ListMultipartUploadsResult${xmlns}>${fields.join("")}</ListMultipartUploadsResult>`;

const now = Date.parse("2026-12-26T12:00:00Z");

const abort = S3Assets.abortUnfinished({ ...location, olderThan: "1 day" });

it.effect("drops the uploads that began before the limit, on every page, and no others", () =>
  Effect.gen(function* () {
    yield* TestClock.setTime(now);

    const { asked, services } = storage((url, method) => {
      // It ended by itself meanwhile.
      if (method === "DELETE" && url.searchParams.get("uploadId") === "6")
        return new Response("<Error><Code>NoSuchUpload</Code></Error>", { status: 404 });

      if (method === "DELETE") return new Response(null, { status: 204 });

      return url.searchParams.has("key-marker")
        ? uploads(
            ends,
            // Some storages say so on the last page too.
            "<NextKeyMarker>c</NextKeyMarker><NextUploadIdMarker>6</NextUploadIdMarker>",
            "<KeyMarker>a b</KeyMarker><UploadIdMarker>2</UploadIdMarker><MaxUploads>3</MaxUploads>",
            upload("a b", "4", "2026-12-25T11:59:59.999Z"),
            upload("b", "5", "2026-12-26T11:00:00Z"),
            upload("c", "6", "2026-12-24T11:00:00Z"),
          )
        : uploads(
            flag("true"),
            "<KeyMarker/><UploadIdMarker/><MaxUploads/>",
            "<NextKeyMarker>a b</NextKeyMarker><NextUploadIdMarker>2</NextUploadIdMarker>",
            // Of other code: no address could hold it.
            upload("/a", "3", "2026-12-01T00:00:00Z"),
            upload("a b", "1", "2026-12-01T00:00:00.000Z"),
            upload("a b", "2", "2026-12-25T12:00:00Z"),
          );
    });

    expect(yield* abort.pipe(Effect.provide(services))).toBe(2);

    expect(asked).toEqual([
      "GET https://files.storage.test/?uploads",
      expect.stringMatching(/^DELETE https:\/\/files\.storage\.test\/a%20b\?.*uploadId=1&/u),
      expect.stringMatching(
        /^GET https:\/\/files\.storage\.test\/\?.*key-marker=a%20b.*upload-id-marker=2/u,
      ),
      expect.stringMatching(/^DELETE https:\/\/files\.storage\.test\/a%20b\?.*uploadId=4&/u),
      expect.stringMatching(/^DELETE https:\/\/files\.storage\.test\/c\?.*uploadId=6&/u),
    ]);
  }),
);

const goingOn = (key: string, uploadId: string) =>
  `${flag("true")}<NextKeyMarker>${key}</NextKeyMarker><NextUploadIdMarker>${uploadId}</NextUploadIdMarker>`;

const old = (key: string, uploadId: string) => upload(key, uploadId, "2026-12-01T00:00:00Z");

const recent = (key: string, uploadId: string) => upload(key, uploadId, "2026-12-26T11:00:00Z");

const echo = (key: string, uploadId: string) =>
  `<KeyMarker>${key}</KeyMarker><UploadIdMarker>${uploadId}</UploadIdMarker>`;

// Each ends at the page that is refused, of which nothing is dropped. The ids are in no order.
it.effect.each([
  {
    list: "comes back to a place it was at",
    pages: [
      uploads(goingOn("b", "y"), old("b", "y")),
      uploads(goingOn("b", "x"), old("b", "x")),
      uploads(goingOn("b", "y"), old("b", "z")),
    ],
    reason: "IncompleteListing",
    dropped: ["y", "x"],
  },
  {
    list: "goes on for ever from new places with the same uploads",
    pages: Array.from({ length: 8 }, (_, page) =>
      uploads(goingOn("b", `marker ${page}`), old("b", "y"), old("b", "x")),
    ),
    reason: "IncompleteListing",
    dropped: ["y", "x"],
  },
  {
    list: "goes on after nothing",
    pages: [uploads(goingOn("b", "x"))],
    reason: "IncompleteListing",
    dropped: [],
  },
  // An upload that is still on its way, and is old where it is listed again.
  {
    list: "has an upload twice on a page",
    pages: [uploads(ends, old("a", "x"), recent("b", "y"), old("b", "z"), old("b", "y"))],
    reason: "IncompleteListing",
    dropped: [],
  },
  {
    list: "has an upload of the page before on its last page",
    pages: [uploads(goingOn("b", "y"), recent("b", "y")), uploads(ends, old("b", "y"))],
    reason: "IncompleteListing",
    dropped: [],
  },
  {
    list: "has an upload of the page before beside a new one",
    pages: [
      uploads(goingOn("b", "y"), recent("b", "y")),
      uploads(goingOn("b", "x"), old("b", "y"), old("b", "x")),
    ],
    reason: "IncompleteListing",
    dropped: [],
  },
  {
    list: "has an upload of the first page on the third",
    pages: [
      uploads(goingOn("b", "y"), recent("b", "y")),
      uploads(goingOn("b", "x"), old("b", "x")),
      uploads(ends, old("b", "z"), old("b", "y")),
    ],
    reason: "IncompleteListing",
    dropped: ["x"],
  },
  // The two uploads of its last page are more than that says it may have, or no number says it.
  ...["0", "-1", "1", "all", "2 or 3"].map((most) => ({
    list: `may have ${most} uploads and has two`,
    pages: [
      uploads(goingOn("a", "x"), "<MaxUploads>1</MaxUploads>", old("a", "x")),
      uploads(ends, `<MaxUploads>${most}</MaxUploads>`, old("b", "y"), old("b", "z")),
    ],
    reason: "IncompleteListing",
    dropped: ["x"],
  })),
  {
    list: "may have no uploads and has none",
    pages: [uploads(ends, "<MaxUploads>0</MaxUploads>")],
    reason: "IncompleteListing",
    dropped: [],
  },
  {
    list: "says twice how many uploads it may have",
    pages: [uploads(ends, "<MaxUploads>2</MaxUploads><MaxUploads>2</MaxUploads>", old("b", "y"))],
    reason: "IncompleteListing",
    dropped: [],
  },
  {
    list: "goes back to a key before",
    pages: [uploads(goingOn("b", "y"), old("b", "y")), uploads(ends, old("a", "x"))],
    reason: "UnorderedListing",
    dropped: ["y"],
  },
  {
    list: "has its keys in no order",
    pages: [uploads(ends, old("b", "y"), old("a", "x"))],
    reason: "UnorderedListing",
    dropped: [],
  },
  {
    list: "goes on before its last key",
    pages: [uploads(goingOn("a", "x"), old("a", "x"), old("b", "y"))],
    reason: "UnorderedListing",
    dropped: [],
  },
  {
    list: "goes on before the place it was asked for",
    pages: [uploads(goingOn("b", "y"), old("b", "y")), uploads(goingOn("a", "x"))],
    reason: "UnorderedListing",
    dropped: ["y"],
  },
  ...[
    { place: "another key", echoed: echo("a", "y") },
    { place: "another upload", echoed: echo("b", "x") },
    { place: "another upload alone", echoed: "<UploadIdMarker>x</UploadIdMarker>" },
    { place: "two places", echoed: `${echo("b", "y")}${echo("b", "y")}` },
  ].map(({ place, echoed }) => ({
    list: `says that it begins after ${place}`,
    pages: [
      uploads(goingOn("b", "y"), old("b", "y")),
      uploads(echoed, ends, old("b", "z"), old("c", "x")),
    ],
    reason: "UnexpectedListing",
    dropped: ["y"],
  })),
  {
    list: "begins after a place nobody asked for",
    pages: [uploads(echo("a", "x"), ends, old("b", "y"))],
    reason: "UnexpectedListing",
    dropped: [],
  },
  {
    list: "leaves out what has a delimiter",
    pages: [uploads("<Delimiter>/</Delimiter>", ends, old("b", "y"))],
    reason: "UnexpectedListing",
    dropped: [],
  },
])("drops nothing of a page where the list of uploads $list", ({ pages, reason, dropped }) =>
  Effect.gen(function* () {
    yield* TestClock.setTime(now);

    let page = 0;

    const { asked, services } = storage((_, method) => {
      if (method === "DELETE") return new Response(null, { status: 204 });

      page += 1;

      // Whoever asks for more than there is gets an end, and is not refused.
      return pages[page - 1] ?? uploads(ends);
    });

    const error = yield* abort.pipe(Effect.flip, Effect.provide(services));

    expect(error).toMatchObject({ operation: "abortUnfinished", reason });
    expect(
      asked
        .filter((request) => request.startsWith("DELETE"))
        .map((request) => parametersOf(request)["uploadId"]),
    ).toEqual(dropped);
  }),
);

it.effect("drops uploads with one id under two keys, as each is another upload", () =>
  Effect.gen(function* () {
    yield* TestClock.setTime(now);

    const { services } = storage((url, method) => {
      if (method === "DELETE") return new Response(null, { status: 204 });

      return url.searchParams.has("key-marker")
        ? uploads(ends, old("b", "x"), old("c", "x"))
        : uploads(goingOn("a", "x"), old("a", "x"));
    });

    expect(yield* abort.pipe(Effect.provide(services))).toBe(3);
  }),
);

it.effect("drops an upload of a day that only a leap year has", () =>
  Effect.gen(function* () {
    yield* TestClock.setTime(now);

    const { services } = storage((_, method) =>
      method === "DELETE"
        ? new Response(null, { status: 204 })
        : uploads(ends, upload("a", "1", "2024-02-29T23:59:59.123456Z")),
    );

    expect(yield* abort.pipe(Effect.provide(services))).toBe(1);
  }),
);

it.effect.each([
  [
    "is cut",
    uploads(ends, upload("films/a", "1", "2026-12-01T00:00:00Z")).slice(0, -30),
    "IncompleteListing",
  ],
  ["does not say whether it goes on", uploads(), "IncompleteListing"],
  ["goes on, and does not say where", uploads(flag("true")), "IncompleteListing"],
  [
    "goes on, and says only after which key",
    uploads(flag("true"), "<NextKeyMarker>films/a</NextKeyMarker>"),
    "IncompleteListing",
  ],
  [
    "goes on, and says only after which upload",
    uploads(flag("true"), "<NextUploadIdMarker>1</NextUploadIdMarker>"),
    "IncompleteListing",
  ],
  // It would never end.
  [
    "goes on where it began",
    uploads(
      flag("true"),
      "<NextKeyMarker>films/a</NextKeyMarker><NextUploadIdMarker>1</NextUploadIdMarker>",
    ),
    "IncompleteListing",
  ],
  // Read as a date, each would be long ago.
  ["has an upload of a year", uploads(ends, upload("films/a", "1", "2026")), "IncompleteListing"],
  // JavaScript reads some of these as another day.
  ...[
    "2026-13-40T00:00:00Z",
    "2026-02-29T00:00:00Z",
    "2026-04-31T12:00:00Z",
    "2026-02-30T00:00:00.123Z",
    "2026-00-01T00:00:00Z",
    "2026-01-00T00:00:00Z",
    "2026-01-01T24:00:00Z",
    "2026-01-01T00:60:00Z",
    "1900-02-29T00:00:00Z",
  ].map(
    (date) =>
      [
        `has an upload of ${date}, which is no date`,
        uploads(ends, upload("films/a", "1", "2026-12-01T00:00:00Z"), upload("films/b", "2", date)),
        "IncompleteListing",
      ] as const,
  ),
  [
    "has an upload of more than a date",
    uploads(ends, upload("films/a", "1", "2026-12-01T00:00:00Z or later")),
    "IncompleteListing",
  ],
  [
    "is of another prefix",
    uploads("<Prefix>other</Prefix>", ends, upload("films/a", "1", "2026-12-01T00:00:00Z")),
    "UnexpectedListing",
  ],
  [
    "has its keys in another form",
    uploads(
      "<EncodingType>url</EncodingType>",
      ends,
      upload("films/a", "1", "2026-12-01T00:00:00Z"),
    ),
    "UnexpectedListing",
  ],
  [
    "is of another bucket",
    uploads("<Bucket>others</Bucket>", ends, upload("films/a", "1", "2026-12-01T00:00:00Z")),
    "UnexpectedListing",
  ],
  [
    "has one under another prefix",
    uploads(
      ends,
      upload("films/a", "1", "2026-12-01T00:00:00Z"),
      upload("other", "2", "2026-12-01T00:00:00Z"),
    ),
    "UnexpectedListing",
  ],
] as const)("drops nothing where the list of uploads %s", ([, document, reason]) =>
  Effect.gen(function* () {
    yield* TestClock.setTime(now);

    const { asked, services } = storage(() => document);

    const error = yield* S3Assets.abortUnfinished({
      ...location,
      olderThan: "1 day",
      prefix: "films/",
    }).pipe(Effect.flip, Effect.provide(services));

    expect(error).toMatchObject({ operation: "abortUnfinished", bucket: "files", reason });
    expect(asked.filter((request) => request.startsWith("DELETE"))).toEqual([]);
  }),
);

test("refuses to drop uploads of any age, and of none", () => {
  for (const olderThan of [0, "-1 day", Number.NaN, Duration.infinity, "-Infinity"] as const)
    expect(() => S3Assets.abortUnfinished({ ...location, olderThan })).toThrow(
      "olderThan must be longer than zero and finite",
    );
});

it.effect(
  "asks for no upload after the first that is not dropped, besides those on their way",
  () =>
    Effect.gen(function* () {
      yield* TestClock.setTime(now);

      const ids = ["1", "2", "3", "4", "5", "6"];

      const { asked, services } = storage((_, method) =>
        method === "DELETE"
          ? new Response(null, { status: 403 })
          : uploads(ends, ...ids.map((id) => old("a", id))),
      );

      const error = yield* abort.pipe(Effect.flip, Effect.provide(services));
      const dropped = asked.slice(1).map((request) => parametersOf(request)["uploadId"]);

      expect(error).toMatchObject({
        operation: "abortUnfinished",
        reason: "AccessDeniedException",
      });
      expect(dropped.length).toBeLessThanOrEqual(4);
      expect(ids.slice(0, 4)).toEqual(expect.arrayContaining(dropped));
    }),
);

/** What Tigris answered: see `tigris/README.md`. */
const recorded = (name: string) =>
  readFileSync(new URL(`./tigris/${name}.xml`, import.meta.url), "utf8");

const probe = { bucket: "probe-bucket", addressing: "virtual-hosted" } as const;
const tigris = { ...probe, repeatsStartAfterAsToken: true } as const;

describe("an answer of Tigris", () => {
  const afterKey = [
    {
      name: "objects-after",
      options: { after: "installation/id" },
      keys: ["media/a.txt", "media/b.txt"],
      next: Option.none(),
    },
    {
      name: "objects-after-limit-1",
      options: { after: "installation/id", limit: 1 },
      keys: ["media/a.txt"],
      next: Option.some("media/a.txt"),
    },
    {
      name: "objects-after-none",
      options: { after: "zzz", limit: 1 },
      keys: [],
      next: Option.none(),
    },
    {
      name: "objects-prefix-after",
      options: { prefix: "media/", after: "media/a.txt" },
      keys: ["media/b.txt"],
      next: Option.none(),
    },
  ];

  it.effect.each([
    {
      name: "objects-limit-2",
      options: { limit: 2 },
      keys: ["installation/id", "media/a.txt"],
      next: Option.some("media/a.txt"),
    },
    ...afterKey,
  ])("has the keys of $name and says whether they go on", ({ name, options, keys, next }) =>
    Effect.gen(function* () {
      expect(yield* list(recorded(name), options, tigris)).toEqual({ keys, next });
    }),
  );

  it.effect.each(afterKey)(
    "is refused for $name unless the storage is said to repeat the key as a token",
    ({ name, options }) =>
      Effect.gen(function* () {
        expect(yield* refusal(recorded(name), options, probe)).toBe("UnexpectedListing");
      }),
  );

  it.effect("is refused where it goes on with a token that was not sent", () =>
    Effect.gen(function* () {
      expect(yield* refusal(recorded("objects-continuation"), { limit: 1 }, tigris)).toBe(
        "UnexpectedListing",
      );
    }),
  );

  it.effect(
    "is refused for a token without the key it begins after, though the token is that key",
    () =>
      Effect.gen(function* () {
        const asked = { after: "media/a.txt", limit: 1 };

        expect(yield* refusal(recorded("objects-continuation"), asked, tigris)).toBe(
          "UnexpectedListing",
        );
      }),
  );

  const one = {
    key: "up/one.bin",
    uploadId: "10ef9daa-f9f9-d5cf-4779-0728208353ab",
    initiated: "2026-12-27T12:23:53.284Z",
  };

  // The second began before the first.
  const two = [
    {
      key: "up/two.bin",
      uploadId: "80804ea0-9928-46d4-5413-4263ef7e0948",
      initiated: "2026-12-27T12:23:53.850Z",
    },
    {
      key: "up/two.bin",
      uploadId: "82fe1637-7e4f-9863-21da-489daf983da4",
      initiated: "2026-12-27T12:23:53.546Z",
    },
  ] as const;

  const first: UploadsRequest = { prefix: "", after: Option.none() };

  const listUploads = Effect.fnUntraced(function* (name: string, request: UploadsRequest) {
    const { uploads: found, next: place } = yield* listedUploads(
      S3.listMultipartUploads({ Bucket: probe.bucket }),
      probe.bucket,
      request,
    ).pipe(Effect.provide(storage(() => recorded(name)).services));

    return {
      uploads: found.map((unfinished) => ({
        ...unfinished,
        initiated: DateTime.formatIso(unfinished.initiated),
      })),
      place,
    };
  });

  it.effect.each([
    { name: "uploads-all", request: first, expected: [one, ...two] },
    { name: "uploads-prefix", request: { ...first, prefix: "up/two" }, expected: two },
    {
      name: "uploads-key-marker-only",
      request: {
        prefix: "",
        after: Option.some({
          key: "up/one.bin",
          uploadId: "",
          visited: HashSet.empty(),
          listed: HashSet.empty(),
        }),
      },
      expected: two,
    },
  ])("has all uploads of $name", ({ name, request, expected }) =>
    Effect.gen(function* () {
      expect(yield* listUploads(name, request)).toEqual({
        uploads: expected,
        place: Option.none(),
      });
    }),
  );

  it.effect("has a page of uploads, and the one after it", () =>
    Effect.gen(function* () {
      const { uploads: found, place } = yield* listUploads("uploads-max-1", first);

      expect(found).toEqual([one]);
      expect(Option.getOrThrow(place)).toMatchObject({ key: one.key, uploadId: one.uploadId });

      const after = yield* listUploads("uploads-after-markers", { prefix: "", after: place });

      expect(after.uploads).toEqual([two[0]]);
      expect(Option.getOrThrow(after.place)).toMatchObject({
        key: two[0].key,
        uploadId: two[0].uploadId,
      });
    }),
  );

  it.effect("has the uploads to drop, by when each began", () =>
    Effect.gen(function* () {
      // A day after a moment between the start of the last two.
      yield* TestClock.setTime(Date.parse("2026-12-28T12:23:53.700Z"));

      const { asked, services } = storage((_, method) =>
        method === "DELETE" ? new Response(null, { status: 204 }) : recorded("uploads-all"),
      );

      const dropped = yield* S3Assets.abortUnfinished({ ...probe, olderThan: "1 day" }).pipe(
        Effect.provide(services),
      );

      expect(dropped).toBe(2);
      expect(asked.slice(1).map((request) => parametersOf(request)["uploadId"])).toEqual([
        one.uploadId,
        two[1].uploadId,
      ]);
    }),
  );
});

const server = Layer.provideMerge(RustfsContainer.aws, rustfs);

it.live("refuses the page after a token of a server for the one after a key of the same text", () =>
  Effect.gen(function* () {
    const Bucket = yield* RustfsContainer.bucket;
    const bucket = { bucket: Bucket, addressing: "path" } as const;
    const http = yield* HttpClient.HttpClient;

    const keysOf = (options: S3Assets.LayerOptions) =>
      Stream.runCollect(AssetBucket.keys(Files, { limit: 1 })).pipe(
        Effect.provide(S3Assets.layer(Files, options)),
      );

    // The server's token for the place after `x` is `x` in Base64, which is a key here too.
    const key = "eA==";

    yield* Effect.forEach([key, "x", "y"], (Key) => S3.putObject({ Bucket, Key, Body: "" }));

    expect(yield* keysOf(bucket)).toEqual([key, "x", "y"]);

    const afterKey = yield* S3.listObjectsV2({ Bucket, MaxKeys: 1, StartAfter: key });

    expect(afterKey).toMatchObject({ Contents: [{ Key: "x" }], NextContinuationToken: key });

    let afterToken = "";

    // Asked with both, the server goes by the token, and its answer names both.
    yield* S3.listObjectsV2({ Bucket, MaxKeys: 1, ContinuationToken: key, StartAfter: key }).pipe(
      Effect.updateService(
        HttpClient.HttpClient,
        HttpClient.transformResponse(
          Effect.flatMap((response) =>
            Effect.map(response.text, (text) => {
              afterToken = text;

              return HttpClientResponse.fromWeb(response.request, new Response(text, response));
            }),
          ),
        ),
      ),
    );

    // What is asked for after the key is answered with what the server said of the token.
    const mistaken = HttpClient.make((request, url) =>
      url.searchParams.get("start-after") === key
        ? Effect.sync(() => HttpClientResponse.fromWeb(request, new Response(afterToken)))
        : http.execute(request),
    );

    const replayed = Effect.provideService(HttpClient.HttpClient, mistaken);

    expect(yield* Effect.flip(keysOf(bucket).pipe(replayed))).toMatchObject({
      operation: "list",
      reason: "UnexpectedListing",
    });

    // What the option's documentation warns of.
    expect(yield* keysOf({ ...bucket, repeatsStartAfterAsToken: true }).pipe(replayed)).toEqual([
      key,
      "y",
    ]);
  }).pipe(Effect.scoped, Effect.provide(server)),
);

for (const addressing of ["path", "virtual-hosted"] as const) {
  it.live(`drops the parts of old uploads from a server addressed by ${addressing}`, () =>
    Effect.gen(function* () {
      const Bucket = yield* RustfsContainer.bucket;
      const bucket = { bucket: Bucket, addressing } as const;

      const begin = Effect.fnUntraced(function* (Key: string) {
        const { UploadId = "" } = yield* S3.createMultipartUpload({ Bucket, Key });

        yield* S3.uploadPart({ Bucket, Key, UploadId, PartNumber: 1, Body: "part" });
      });

      const left = Effect.map(S3.listMultipartUploads({ Bucket }), ({ Uploads = [] }) =>
        Uploads.map(({ Key }) => Key),
      );

      yield* Effect.forEach(["films/a b+c&d.mp4", "films/ü.mp4", "films/ü.mp4", "other"], begin);

      expect(yield* S3Assets.abortUnfinished({ ...bucket, olderThan: "1 day" })).toBe(0);
      expect(yield* left).toHaveLength(4);

      // The server has a clock of its own.
      yield* Effect.sleep("1 second");

      const films = { ...bucket, olderThan: "1 milli", prefix: "films/" } as const;

      expect(yield* S3Assets.abortUnfinished(films)).toBe(3);
      expect(yield* left).toEqual(["other"]);
      expect(yield* S3Assets.abortUnfinished(films)).toBe(0);
    }).pipe(Effect.scoped, Effect.provide(server)),
  );

  it.live(`asks a server addressed by ${addressing} for what Kit has no operation for`, () =>
    Effect.gen(function* () {
      const Bucket = yield* RustfsContainer.bucket;
      const ask = S3Assets.request({ bucket: Bucket, addressing });

      const origins = S3.getBucketCors({ Bucket }).pipe(
        Effect.map(({ CORSRules = [] }) => CORSRules.flatMap((rule) => rule.AllowedOrigins)),
        Effect.catchTag("NoSuchCORSConfiguration", () => Effect.succeed([])),
        ask,
      );

      expect(yield* origins).toEqual([]);

      yield* ask(
        S3.putBucketCors({
          Bucket,
          CORSConfiguration: {
            CORSRules: [{ AllowedOrigins: ["https://app.example.com"], AllowedMethods: ["PUT"] }],
          },
        }),
      );

      expect(yield* origins).toEqual(["https://app.example.com"]);

      // One runner asks for one bucket, so it cannot be told another by mistake.
      expect(
        yield* Effect.flip(ask(S3.getBucketCors({ Bucket: `${Bucket}-other` }))),
      ).toMatchObject({ operation: "request", bucket: Bucket, reason: "UnexpectedUrl" });

      yield* S3.deleteBucketCors({ Bucket });

      expect(yield* Effect.flip(ask(S3.getBucketCors({ Bucket })))).toMatchObject({
        operation: "request",
        reason: "NoSuchCORSConfiguration",
      });
    }).pipe(Effect.scoped, Effect.provide(server)),
  );
}
