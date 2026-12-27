import { inspect } from "node:util";

import * as Credentials from "@distilled.cloud/aws/Credentials";
import * as Endpoint from "@distilled.cloud/aws/Endpoint";
import * as Retry from "@distilled.cloud/aws/Retry";
import * as S3 from "@distilled.cloud/aws/s3";
import * as Signer from "@distilled.cloud/aws/Signer";
import * as NodeFileSystem from "@effect/platform-node/NodeFileSystem";
import * as NodePath from "@effect/platform-node/NodePath";
import { it } from "@effect/vitest";
import {
  ByteSize,
  Cause,
  Deferred,
  Duration,
  Effect,
  Exit,
  Fiber,
  FileSystem,
  Layer,
  Option,
  PlatformError,
  Redacted,
  Scope,
  Stream,
} from "effect";
import { HttpClient, HttpClientError, HttpClientResponse } from "effect/http";
import { expect } from "vitest";

import * as AssetBucket from "../src/AssetBucket.ts";
import * as AssetSigning from "../src/AssetSigning.ts";
import * as Filesystem from "../src/filesystem.ts";
import * as Memory from "../src/memory.ts";
import * as S3Assets from "../src/s3.ts";
import * as SigningLocal from "../src/signing/local.ts";
import {
  type Ending,
  key,
  leak,
  leaked,
  operations,
  read,
  show,
  type Shown,
  storeFailing,
} from "./hostile.ts";

class Private extends AssetBucket.Service<Private>()("private") {}

const directory = "/data/Confidential";

const credentials = Credentials.fromCredentials(
  { accessKeyId: Redacted.make("key id"), secretAccessKey: Redacted.make("secret") },
  "eu-central-1",
);

const endpoint = "https://storage.test";

const options = { bucket: "avatars", addressing: "virtual-hosted" } as const;

const aws = Layer.mergeAll(
  credentials,
  Endpoint.of(endpoint),
  Layer.succeed(Retry.Retry, { while: () => false }),
);

const answering = (answer: () => Response) =>
  Layer.succeed(
    HttpClient.HttpClient,
    HttpClient.make((request) => Effect.sync(() => HttpClientResponse.fromWeb(request, answer()))),
  );

const signer = (ending: Ending) =>
  Layer.succeed(Signer.Signer, {
    sign: ({ url }) => leak(url, ending, leaked(url)),
  });

const refused = (path: string) =>
  PlatformError.badArgument({
    module: "FileSystem",
    method: "Confidential",
    description: path,
    cause: leaked(path),
  });

/** An HTTP client that knows the key by the URL it is asked for. */
const leakingClient = (ending: Ending) =>
  Layer.succeed(
    HttpClient.HttpClient,
    HttpClient.make((request, { href }) =>
      leak(
        href,
        ending,
        new HttpClientError.HttpClientError({
          reason: new HttpClientError.TransportError({ request, cause: leaked(href) }),
        }),
      ),
    ),
  );

// What each store calls that knows the key or a path, and what its error may
// still say of a failure and a defect there. The S3 client fails with an
// `SdkError` for a defect.
const stores = [
  {
    store: "the S3 client's HTTP client",
    failure: { ended: "failure", reason: "HttpClientError: TransportError" } as const,
    defect: { ended: "failure", reason: "SdkError" } as const,
    layer: (ending: Ending) =>
      S3Assets.layer(Private, options).pipe(Layer.provide([aws, leakingClient(ending)])),
  },
  {
    store: "the S3 client's signer",
    failure: { ended: "failure", reason: "AWS::SigV4::CryptoError: SigningFailed" } as const,
    defect: { ended: "failure", reason: "SdkError" } as const,
    layer: (ending: Ending) =>
      S3Assets.layer(Private, options).pipe(
        Layer.provide([aws, signer(ending), answering(() => new Response(""))]),
      ),
  },
  {
    store: "the file system",
    failure: { ended: "failure", reason: "PlatformError: BadArgument" } as const,
    defect: { ended: "defect", reason: "Unknown" } as const,
    layer: (ending: Ending) =>
      Filesystem.layer(Private, { directory }).pipe(
        Layer.provide([
          NodePath.layer,
          FileSystem.layerNoop({
            readFileString: (path) => leak(path, ending, refused(path)),
            makeDirectory: (path) => leak(path, ending, refused(path)),
            readDirectory: (path) => leak(path, ending, refused(path)),
          }),
        ]),
      ),
  },
];

/** What a program shows of one operation of a store that leaks all it can. */
const expectRedacted = (
  shown: Shown,
  operation: string,
  { ended, reason }: { readonly ended: Shown["ended"]; readonly reason: string },
  bucket = "private",
) => {
  expect(shown.ended).toBe(ended);
  expect(shown.text).toContain(`${operation} failed in bucket ${bucket}: ${reason}\n`);
  expect(shown.spans.map(({ name }) => name)).toEqual(["caller", `AssetBucket.${operation}`]);
  expect(shown.spans[1]?.text).toContain(`${operation} failed in bucket ${bucket}: ${reason}\n`);
  expect([...shown.logs, ...shown.reports]).toEqual([]);
  expect(JSON.stringify(shown)).not.toMatch(/Confidential|storage\.test|http/u);
};

it.effect("sees a key that is traced, returned, logged, reported, failed or died with", () =>
  Effect.gen(function* () {
    const returned = yield* show(Effect.withSpan(Effect.succeed({ url: key }), "sign"));

    expect(returned.spans[1]?.text).toContain(key);

    for (const ending of ["failure", "defect"] as const) {
      const shown = yield* show(leak(key, ending, leaked(key)));

      expect(shown.ended).toBe(ending);
      expect(shown.spans.map(({ name }) => name)).toEqual(["caller", `request ${key}`]);
      // As an attribute, a log and the error of the caller's span.
      expect(shown.spans[0]?.text.split(key).length).toBeGreaterThan(3);

      for (const texts of [shown.logs, shown.reports, [shown.text]])
        expect(texts.join("\n")).toContain(key);
    }
  }),
);

for (const { store, layer, ...outcomes } of stores)
  for (const ending of ["failure", "defect"] as const)
    it.effect(`shows nothing of the key when ${store} ends with a ${ending}`, () =>
      Effect.gen(function* () {
        const bucket = yield* Private;

        for (const [operation, run] of Object.entries(operations(bucket)))
          expectRedacted(yield* show(run), operation, outcomes[ending]);
      }).pipe(Effect.provide(layer(ending))),
    );

const record = JSON.stringify({ key, contentType: "text/plain", size: "1", file: "body" });

const unreadable = (ending: Ending) =>
  Filesystem.layer(Private, { directory }).pipe(
    Layer.provide([
      NodePath.layer,
      FileSystem.layerNoop({
        readFileString: () => Effect.succeed(record),
        stream: (path) => Stream.fromEffect(leak(path, ending, refused(path))),
      }),
    ]),
  );

// Ends after the headers, as a dropped connection does.
const dropped = () =>
  new Response(
    new ReadableStream({
      start: (controller) => {
        controller.error(leaked(`${endpoint}/${key}`));
      },
    }),
    { headers: { "content-length": "5" } },
  );

const bodies = [
  {
    body: "a file that fails",
    ending: "failure",
    reason: "PlatformError: BadArgument",
    layer: unreadable("failure"),
  },
  { body: "a file that dies", ending: "defect", reason: "Unknown", layer: unreadable("defect") },
  {
    body: "a dropped response",
    ending: "failure",
    reason: "HttpClientError: DecodeError (200)",
    layer: S3Assets.layer(Private, options).pipe(Layer.provide([aws, answering(dropped)])),
  },
] as const;

for (const { body, ending, reason, layer } of bodies)
  it.effect(`shows nothing of the key when a body is read from ${body}`, () =>
    Effect.gen(function* () {
      const shown = yield* show(read(yield* Private));

      expect(shown.ended).toBe(ending);
      expect(shown.spans.map(({ name }) => name)).toEqual(["caller", "AssetBucket.get"]);

      // The operation has ended, so the reader's own span has the failure.
      for (const text of [shown.text, shown.spans[0]?.text])
        expect(text).toContain(`get failed in bucket private: ${reason}\n`);

      expect([...shown.logs, ...shown.reports]).toEqual([]);
      expect(JSON.stringify(shown)).not.toMatch(/Confidential|storage\.test|http/u);
    }).pipe(Effect.provide(layer)),
  );

/** What knows a key in a request that Kit does not make itself, or not for one object. */
const s3Requests = {
  request: Effect.asVoid(
    S3Assets.request(options)(
      S3.headObject({ Bucket: "avatars", Key: key }).pipe(Effect.withSpan(key)),
    ),
  ),
  abortUnfinished: Effect.asVoid(
    S3Assets.abortUnfinished({ ...options, olderThan: "1 day", prefix: key }),
  ),
};

for (const { store, ...outcomes } of [
  {
    store: "the HTTP client",
    failure: { ended: "failure", reason: "HttpClientError: TransportError" } as const,
    defect: { ended: "failure", reason: "SdkError" } as const,
    services: leakingClient,
  },
  {
    store: "the signer",
    failure: { ended: "failure", reason: "AWS::SigV4::CryptoError: SigningFailed" } as const,
    defect: { ended: "failure", reason: "SdkError" } as const,
    services: (ending: Ending) =>
      Layer.merge(
        signer(ending),
        answering(() => new Response("")),
      ),
  },
])
  for (const ending of ["failure", "defect"] as const)
    it.effect(`shows nothing of the key when ${store} of an S3 request ends with a ${ending}`, () =>
      Effect.gen(function* () {
        for (const [operation, run] of Object.entries(s3Requests)) {
          const shown = yield* show(run);

          expectRedacted(shown, operation, outcomes[ending], "avatars");
        }
      }).pipe(Effect.provide([aws, outcomes.services(ending)])),
    );

it.effect("gives the answer of an S3 request to the caller and to no span", () =>
  Effect.gen(function* () {
    let answer: unknown;

    const shown = yield* show(
      Effect.map(S3Assets.request(options)(Effect.succeed({ key })), (given) => {
        answer = given;
      }),
    );

    expect(answer).toEqual({ key });
    expect(shown.spans.map(({ name }) => name)).toEqual(["caller", "AssetBucket.request"]);
    expect(JSON.stringify(shown)).not.toContain("Confidential");
  }).pipe(Effect.provide([aws, answering(() => new Response(""))])),
);

const url = `${endpoint}/${key}`;

const byte = new Uint8Array([5]);

/** An answer that breaks off after a byte, and names what was asked for. */
const breaking = () =>
  new Response(
    new ReadableStream({
      start: (controller) => {
        controller.enqueue(byte);
      },
      pull: (controller) => {
        controller.error(leaked(url));
      },
    }),
    // Of a private object too.
    { headers: { "content-length": "5", "content-disposition": `attachment; filename="${key}"` } },
  );

const accessors = {
  text: ({ text }: HttpClientResponse.HttpClientResponse) => Effect.asVoid(text),
  json: ({ json }: HttpClientResponse.HttpClientResponse) => Effect.asVoid(json),
  bytes: ({ arrayBuffer }: HttpClientResponse.HttpClientResponse) => Effect.asVoid(arrayBuffer),
  "a form": ({ formData }: HttpClientResponse.HttpClientResponse) => Effect.asVoid(formData),
  parameters: (response: HttpClientResponse.HttpClientResponse) =>
    Effect.asVoid(response.urlParamsBody),
  "a socket": ({ upgrade }: HttpClientResponse.HttpClientResponse) => Effect.asVoid(upgrade),
};

const object = S3.getObject({ Bucket: "avatars", Key: key });

const bodyOf = ({ Body = Stream.empty }: S3.GetObjectOutput) => Body;

for (const { reader, reading, told } of [
  {
    reader: "of the S3 client reads its body to the end",
    reading: Effect.flatMap(S3Assets.request(options)(object), (answer) =>
      Stream.runDrain(bodyOf(answer)),
    ),
    told: "Decode error (200 GET )",
  },
  {
    reader: "of the S3 client handles its failure as the client's own",
    reading: Effect.flatMap(S3Assets.request(options)(object), (answer) =>
      Stream.runDrain(bodyOf(answer)),
    ).pipe(
      Effect.catchIf(HttpClientError.isHttpClientError, (error) =>
        Effect.fail([error.request, error.response, error.response?.headers, error.cause]),
      ),
    ),
    told: "AssetBucketError",
  },
  ...Object.entries(accessors).map(([accessor, access]) => ({
    reader: `of an HTTP client reads it as ${accessor}`,
    reading: Effect.flatMap(S3Assets.request(options)(HttpClient.get(url)), access),
    told: "Decode error (200 GET )",
  })),
  {
    reader: "of the S3 client reads its body in the request",
    reading: S3Assets.request(options)(
      Effect.flatMap(object, (answer) => Stream.runDrain(bodyOf(answer))),
    ),
    told: "request failed in bucket avatars: HttpClientError: DecodeError (200)\n",
  },
])
  it.effect(`shows nothing of the key where a caller ${reader}`, () =>
    Effect.gen(function* () {
      const shown = yield* show(reading);

      expect(shown.text).toContain(told);
      expect(shown.spans.map(({ name }) => name)).toEqual(["caller", "AssetBucket.request"]);
      expect([...shown.logs, ...shown.reports]).toEqual([]);
      expect(JSON.stringify(shown)).not.toMatch(/Confidential|storage\.test/u);

      const error = yield* Effect.flip(Effect.sandbox(reading));

      expect(inspect(error, { depth: Infinity, showHidden: true, getters: true })).not.toMatch(
        /Confidential|storage\.test/u,
      );
    }).pipe(Effect.provide([aws, answering(breaking)])),
  );

it.effect("gives the body of an S3 request to a caller that reads it after the request", () =>
  Effect.gen(function* () {
    const answer = yield* S3Assets.request(options)(object);

    expect(answer).toMatchObject({ ContentType: "application/pdf", ContentLength: 5 });
    expect(yield* Stream.mkString(Stream.decodeText(bodyOf(answer)))).toBe("bytes");
  }).pipe(Effect.provide([aws, answering(stored)])),
);

/** The body of a web response, as a caller makes one of an answer: that of `fetch`, or else a new one. */
const webTextOf = (response: HttpClientResponse.HttpClientResponse) => {
  const web = Option.getOrElse(
    HttpClientResponse.toWeb(response),
    () => new Response(Stream.toReadableStream(response.stream)),
  );

  return Effect.promise(() => web.text());
};

it.effect("gives a web response the body of an S3 request, or what it fails with", () =>
  Effect.gen(function* () {
    const get = S3Assets.request(options)(HttpClient.get(url));

    const whole = yield* get.pipe(Effect.provide([aws, answering(stored)]));

    // Nothing but the answer has its body.
    expect(whole).toMatchObject({ status: 200, url: "", headers: { "content-length": "5" } });
    expect(yield* webTextOf(whole)).toBe("bytes");

    const broken = yield* get.pipe(Effect.provide([aws, answering(breaking)]));
    const cause = yield* Effect.flip(Effect.sandbox(webTextOf(broken)));

    expect(Cause.pretty(cause)).toContain("Decode error (200 GET )");
    expect(inspect(cause, { depth: Infinity, showHidden: true, getters: true })).not.toMatch(
      /Confidential|storage\.test/u,
    );
  }),
);

it.effect("gives the answer in an error of an S3 request no body that it did not have", () =>
  Effect.gen(function* () {
    const response = yield* S3Assets.request(options)(HttpClient.get(url));
    const { response: refused = response } = yield* Effect.flip(response.text);

    expect(refused).not.toBe(response);
    expect(refused.headers).toEqual({});

    for (const read of [refused.text, webTextOf(refused)])
      expect(Exit.isFailure(yield* Effect.exit(read))).toBe(true);
  }).pipe(Effect.provide([aws, answering(breaking)])),
);

type Body = Stream.Stream<Uint8Array>;

const chunks: Body = Stream.make(byte).pipe(Stream.concat(Stream.make(byte)));

/** Ends as `run` does when it is interrupted once it has run `started`. */
const interrupted = <A, E, R>(
  run: (started: Effect.Effect<void>) => Effect.Effect<A, E, R>,
): Effect.Effect<A, E, R> =>
  Effect.gen(function* () {
    const started = yield* Deferred.make<void>();
    const fiber = yield* Effect.forkChild(run(Effect.asVoid(Deferred.succeed(started, undefined))));

    yield* Deferred.await(started);
    yield* Fiber.interrupt(fiber);

    return yield* Effect.flatten(Fiber.await(fiber));
  });

type Stored = AssetBucket.StoredObject["body"];

const reads = [
  { part: "to its end", reading: (body: Stored) => Stream.runDrain(body) },
  { part: "in part", reading: (body: Stored) => Stream.runDrain(Stream.take(body, 1)) },
  {
    part: "until it is interrupted",
    reading: (body: Stored) =>
      interrupted((started) =>
        Stream.runDrain(Stream.tap(body, () => Effect.andThen(started, Effect.never))),
      ),
  },
];

/** Where a stream can hold what it releases: in its own scope, or the one it is read in. */
const releases = [
  {
    scope: "its own scope",
    releasing: (body: Body, release: Effect.Effect<void>) => Stream.ensuring(body, release),
  },
  {
    scope: "its reader's scope",
    releasing: (body: Body, release: Effect.Effect<void>) =>
      Stream.transformPull(body, (pull, scope) =>
        Effect.as(Scope.addFinalizer(scope, release), pull),
      ),
  },
];

/** A finalizer that leaks all it can and dies with the key. */
const dying: Effect.Effect<never> = leak(key, "defect", undefined).pipe(Effect.orDie);

const quiet: AssetBucket.Store<never> = {
  put: ({ contentType }) => Effect.succeed({ size: ByteSize.zero, contentType }),
  create: () => Effect.succeedNone,
  get: () => Effect.succeedNone,
  head: () => Effect.succeedNone,
  delete: () => Effect.void,
  list: () => Effect.succeed({ keys: [], goesOn: false }),
};

for (const { scope, releasing } of releases)
  for (const { part, reading } of reads)
    it.effect(`shows nothing of the key when ${scope} fails to close a body read ${part}`, () =>
      Effect.gen(function* () {
        const info = { size: ByteSize.bytes(2), contentType: "application/pdf" };
        let released = 0;

        const release = Effect.andThen(
          Effect.sync(() => {
            released += 1;
          }),
          dying,
        );

        const bucket = AssetBucket.make(Private, {
          ...quiet,
          get: () => Effect.succeedSome({ info, body: releasing(chunks, release) }),
        });

        const shown = yield* show(
          Effect.flatMap(bucket.get(key), (object) => reading(Option.getOrThrow(object).body)),
        );

        expect(released).toBe(1);
        expect(shown.ended).toBe("defect");
        expect(shown.text).toContain("get failed in bucket private: Unknown\n");
        expect(shown.spans.map(({ name }) => name)).toEqual(["caller", "AssetBucket.get"]);
        expect([...shown.logs, ...shown.reports]).toEqual([]);
        expect(JSON.stringify(shown)).not.toContain("Confidential");
      }),
    );

/** What does not end, and dies with the key when it is interrupted. */
const never = (started: Effect.Effect<void>) =>
  Effect.andThen(started, Effect.never).pipe(Effect.onInterrupt(() => dying));

const hanging = [
  {
    state: "opened",
    bodyOf: (started: Effect.Effect<void>): Body => Stream.fromPull(never(started)),
  },
  {
    state: "read",
    bodyOf: (started: Effect.Effect<void>): Body => Stream.fromEffect(never(started)),
  },
];

for (const { state, bodyOf } of hanging)
  it.effect(`shows nothing of the key when a body is interrupted while it is ${state}`, () =>
    Effect.gen(function* () {
      const info = { size: ByteSize.bytes(1), contentType: "application/pdf" };

      const shown = yield* show(
        interrupted((started) =>
          read(
            AssetBucket.make(Private, {
              ...quiet,
              get: () => Effect.succeedSome({ info, body: bodyOf(started) }),
            }),
          ),
        ),
      );

      expect(shown.ended).toBe("defect");
      expect(shown.text).toContain("get failed in bucket private: Unknown\n");
      expect([...shown.logs, ...shown.reports]).toEqual([]);
      expect(JSON.stringify(shown)).not.toContain("Confidential");
    }),
  );

it.effect("shows nothing of the key when an interrupted store fails to clean up", () =>
  Effect.gen(function* () {
    const bucket = (started: Effect.Effect<void>) => {
      const run = () => never(started);

      return AssetBucket.make(Private, {
        put: run,
        create: run,
        get: run,
        head: run,
        delete: run,
        list: run,
      });
    };

    const signing = (started: Effect.Effect<void>) =>
      AssetSigning.make(Private, {
        signPut: () => never(started),
        signGet: () => never(started),
      });

    const runs = [
      ...(["put", "create", "get", "head", "delete", "list"] as const).map(
        (operation) =>
          [operation, interrupted((started) => operations(bucket(started))[operation])] as const,
      ),
      [
        "sign",
        interrupted((started) => signing(started).signGet({ key, expiresIn: Duration.minutes(1) })),
      ] as const,
    ];

    for (const [operation, run] of runs)
      expectRedacted(yield* show(run), operation, { ended: "defect", reason: "Unknown" });
  }),
);

for (const { scope, releasing } of releases)
  it.effect(`passes on what ${scope} fails to close a body given to a store with`, () =>
    Effect.gen(function* () {
      const bucket = AssetBucket.make(Private, {
        ...quiet,
        put: ({ body, contentType }) =>
          Effect.as(Stream.runDrain(body), { size: ByteSize.zero, contentType }),
      });

      const body = releasing(chunks, dying);
      const shown = yield* show(bucket.put({ key, contentType: "application/pdf", body }));

      // As the caller sees it without a store in between.
      expect(shown.ended).toBe("defect");
      expect(shown.text).toContain(key);
      expect(shown.logs.join()).toContain(key);
      expect(shown.spans.map(({ name }) => name)).toEqual([
        "caller",
        "AssetBucket.put",
        `request ${key}`,
      ]);
      expect(shown.spans[1]?.text).toContain("put failed in bucket private: BodyFailed\n");
      expect(shown.spans[1]?.text).not.toContain("Confidential");
    }),
  );

it.effect("passes on what a body given to a store fails to clean up when it is interrupted", () =>
  Effect.gen(function* () {
    const bucket = AssetBucket.make(Private, {
      ...quiet,
      put: ({ body, contentType }) =>
        Effect.as(Stream.runDrain(body), { size: ByteSize.zero, contentType }),
    });

    const shown = yield* show(
      interrupted((started) =>
        bucket.put({
          key,
          contentType: "application/pdf",
          body: Stream.fromEffect(never(started)),
        }),
      ),
    );

    expect(shown.ended).toBe("defect");
    expect(shown.text).toContain(key);
    expect(shown.spans[1]?.text).not.toContain("Confidential");
  }),
);

const readError = leaked("the read error");

const closeError = leaked("the close error");

// How reading a body ends whose finalizer dies as well. A defect takes a
// failure's place, or a caller that handles the failure would not see it.
const lost = [
  {
    ended: "a failure",
    body: Stream.fail(readError),
    reasons: [
      ["Die", readError],
      ["Die", closeError],
    ],
  },
  {
    ended: "a defect",
    body: Stream.die(readError),
    reasons: [
      ["Die", readError],
      ["Die", closeError],
    ],
  },
  {
    ended: "an interruption",
    body: Stream.fromEffect(Effect.interrupt),
    reasons: [["Interrupt"], ["Die", closeError]],
  },
];

const reasonsOf = <A, E, R>(effect: Effect.Effect<A, E, R>) =>
  Effect.map(Effect.flip(Effect.sandbox(effect)), ({ reasons }) =>
    reasons.map((reason) => {
      if (Cause.isInterruptReason(reason)) return [reason._tag];

      return [reason._tag, Cause.isFailReason(reason) ? reason.error : reason.defect];
    }),
  );

const stored = () =>
  new Response("bytes", {
    headers: { "content-type": "application/pdf", "content-length": "5" },
  });

const working = [
  { store: "memory", layer: Memory.layer(Private) },
  {
    store: "the file system",
    layer: Layer.unwrap(
      Effect.map(
        Effect.flatMap(FileSystem.FileSystem, (fs) => fs.makeTempDirectoryScoped()),
        (path) => Filesystem.layer(Private, { directory: path }),
      ),
    ).pipe(Layer.provide([NodeFileSystem.layer, NodePath.layer])),
  },
  {
    store: "S3",
    layer: S3Assets.layer(Private, options).pipe(Layer.provide([aws, answering(stored)])),
  },
];

for (const { store, layer } of working) {
  it.effect(`records each operation of ${store} as one span without the key`, () =>
    Effect.gen(function* () {
      const bucket = yield* Private;

      for (const [operation, run] of Object.entries(operations(bucket))) {
        const { spans, logs } = yield* show(Effect.exit(run));

        expect(spans.map(({ name }) => name)).toEqual(["caller", `AssetBucket.${operation}`]);
        expect(spans[1]?.text).toContain('["asset.bucket","private"]');
        expect(JSON.stringify([spans, logs])).not.toMatch(/Confidential|storage\.test|http/u);
      }
    }).pipe(Effect.provide(layer)),
  );

  for (const operation of ["put", "create"] as const)
    it.effect(`passes on what a body given to ${operation} of ${store} fails with`, () =>
      Effect.gen(function* () {
        const bucket = yield* Private;
        const shown = yield* show(storeFailing(bucket, operation));

        // The body is its caller's, so the caller sees its error, trace and
        // log. The span of the store knows only that it failed.
        expect(yield* Effect.flip(storeFailing(bucket, operation))).toEqual(leaked(key));
        expect(shown.spans.map(({ name }) => name)).toEqual([
          "caller",
          `AssetBucket.${operation}`,
          `request ${key}`,
        ]);
        expect(shown.logs.join()).toContain(key);
        expect(shown.spans[1]?.text).toContain(
          `${operation} failed in bucket private: BodyFailed\n`,
        );
        expect(shown.spans[1]?.text).not.toContain("Confidential");
      }).pipe(Effect.provide(layer)),
    );

  for (const { ended, body: read, reasons } of lost)
    it.effect(
      `passes on ${ended} of a body given to ${store} and what its finalizer dies with`,
      () =>
        Effect.gen(function* () {
          const bucket = yield* Private;

          const body = Stream.transformPull(read, (pull, scope) =>
            Effect.as(Scope.addFinalizer(scope, Effect.die(closeError)), pull),
          );

          expect(yield* reasonsOf(Stream.runDrain(body))).toEqual(reasons);

          for (const operation of ["put", "create"] as const) {
            const run = bucket[operation]({ key, contentType: "application/pdf", body });

            expect(yield* reasonsOf(run)).toEqual(reasons);

            const { spans } = yield* show(run);

            expect(spans[1]?.text).toContain(`${operation} failed in bucket private: BodyFailed\n`);
            expect(spans[1]?.text).not.toMatch(/Confidential|the (?:read|close) error/u);
          }
        }).pipe(Effect.provide(layer)),
    );
}

const signers = [
  {
    signer: "a signer that fails",
    ending: "failure",
    reason: "AWS::SigV4::CryptoError: SigningFailed",
    layer: S3Assets.signing(Private, { ...options, endpoint }).pipe(
      Layer.provide([credentials, signer("failure")]),
    ),
  },
  {
    signer: "a signer that dies",
    ending: "defect",
    reason: "Unknown",
    layer: S3Assets.signing(Private, { ...options, endpoint }).pipe(
      Layer.provide([credentials, signer("defect")]),
    ),
  },
] as const;

const signatures = Effect.map(AssetSigning.of(Private), (signing) => {
  const expiresIn = Duration.minutes(1);

  const put = {
    key,
    contentType: "application/pdf",
    contentLength: ByteSize.bytes(1),
    cacheControl: "no-cache",
    expiresIn,
  };

  return [signing.signPut(put), signing.signGet({ key, expiresIn })];
});

for (const { signer: name, ending, reason, layer } of signers)
  it.effect(`shows nothing of the key when it signs with ${name}`, () =>
    Effect.gen(function* () {
      for (const run of yield* signatures)
        expectRedacted(yield* show(run), "sign", { ended: ending, reason });
    }).pipe(Effect.provide(layer)),
  );

for (const { signer: name, layer } of [
  {
    signer: "S3",
    layer: S3Assets.signing(Private, { ...options, endpoint }).pipe(Layer.provide(credentials)),
  },
  {
    signer: "local",
    layer: SigningLocal.layer(Private, { baseUrl: "/storage", secret: Redacted.make("secret") }),
  },
])
  it.effect(`records each ${name} signature as one span without the key or URL`, () =>
    Effect.gen(function* () {
      for (const run of yield* signatures) {
        const { spans, logs, ended } = yield* show(run);

        expect(ended).toBe("success");
        expect(spans.map((span) => span.name)).toEqual(["caller", "AssetBucket.sign"]);
        expect(JSON.stringify([spans, logs])).not.toMatch(/Confidential|storage/u);
      }
    }).pipe(Effect.provide(layer)),
  );
