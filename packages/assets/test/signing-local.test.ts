// By module: the package index also loads modules needing optional peers, such as redis.
import * as NodeHttpServer from "@effect/platform-node/NodeHttpServer";
import { it } from "@effect/vitest";
import {
  ByteSize,
  Duration,
  Effect,
  Exit,
  Layer,
  Logger,
  Option,
  Redacted,
  Stream,
  Tracer,
} from "effect";
import {
  HttpClient,
  HttpClientRequest,
  HttpRouter,
  HttpServerRequest,
  HttpServerResponse,
} from "effect/http";
import { TestClock } from "effect/testing";
import { expect, it as test } from "vitest";

import * as AssetBucket from "../src/AssetBucket.ts";
import * as AssetSigning from "../src/AssetSigning.ts";
import * as Memory from "../src/memory.ts";
import * as SigningLocal from "../src/signing/local.ts";
import { AssetBucketContract, AssetSigningContract } from "../src/testing/index.ts";
import { recording, traced } from "./observe.ts";

const { ContractBucket } = AssetBucketContract;

const options = { baseUrl: "/storage/contract", secret: Redacted.make("development secret") };

/**
 * Routes on a Node server on a free port, with the bucket and signing they
 * share, and a fetch client the relative signed URLs resolve on.
 */
const server = <E, R>(routes: Layer.Layer<never, E, R>, signer = options) =>
  HttpRouter.serve(routes, { disableLogger: true }).pipe(
    Layer.provideMerge(SigningLocal.layer(ContractBucket, signer)),
    Layer.provideMerge(Memory.layer(ContractBucket)),
    Layer.provideMerge(NodeHttpServer.layerTest),
  );

const local = server(SigningLocal.routes(ContractBucket, options));

for (const { name, run } of AssetSigningContract.cases)
  it.effect(`local signing ${name}`, () => run.pipe(Effect.provide(local)));

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47]);

const upload = {
  key: "a.png",
  contentType: "image/png",
  contentLength: ByteSize.bytes(png.length),
  cacheControl: "no-cache",
  expiresIn: Duration.minutes(1),
};

const signedPut = Effect.flatMap(AssetSigning.of(ContractBucket), (signer) =>
  signer.signPut(upload),
);

const send = (signed: AssetSigning.SignedRequest) =>
  HttpClient.execute(
    HttpClientRequest.put(signed.url).pipe(
      HttpClientRequest.setHeaders(signed.headers),
      HttpClientRequest.bodyUint8Array(png, "image/png"),
    ),
  );

const stored = Effect.flatMap(ContractBucket, (bucket) => bucket.head("a.png"));

it.effect("signs URLs that expire when they say", () =>
  Effect.gen(function* () {
    const signed = yield* signedPut;

    expect(signed.expiresAt.epochMilliseconds).toBe(60_000);

    yield* TestClock.adjust(Duration.seconds(60));

    expect((yield* send(signed)).status).toBe(200);

    yield* TestClock.adjust(Duration.seconds(1));

    yield* Effect.flatMap(ContractBucket, (bucket) => bucket.delete("a.png"));

    expect((yield* send(signed)).status).toBe(403);
    expect(Option.isNone(yield* stored)).toBe(true);
  }).pipe(Effect.provide(local)),
);

it.effect("answers an upload with 409 where the bucket could not tell who came first", () => {
  const conflicting = Layer.effect(
    ContractBucket,
    Effect.map(ContractBucket, (bucket) =>
      ContractBucket.of({
        ...bucket,
        create: () => Effect.fail(new AssetBucket.WriteConflict({ bucket: ContractBucket.id })),
      }),
    ),
  );

  return Effect.gen(function* () {
    expect((yield* send(yield* signedPut)).status).toBe(409);
  }).pipe(
    Effect.provide(
      HttpRouter.serve(SigningLocal.routes(ContractBucket, options), { disableLogger: true }).pipe(
        Layer.provideMerge(SigningLocal.layer(ContractBucket, options)),
        Layer.provideMerge(conflicting),
        Layer.provideMerge(Memory.layer(ContractBucket)),
        Layer.provideMerge(NodeHttpServer.layerTest),
      ),
    ),
  );
});

// Bases with slashes at the end, at the root and with an origin.
for (const baseUrl of [
  "/",
  "/storage/private/",
  "/storage/private///",
  "http://localhost/storage/",
  "http://localhost",
])
  it.live(`uploads to and downloads from the routes under "${baseUrl}"`, () =>
    Effect.gen(function* () {
      const based = { ...options, baseUrl };
      const context = yield* Effect.context<AssetBucketContract.ContractBucket>();

      const { handler, dispose } = HttpRouter.toWebHandler(
        SigningLocal.routes(ContractBucket, based),
        { disableLogger: true },
      );

      yield* Effect.addFinalizer(() => Effect.promise(dispose));

      const request = (url: string, init: RequestInit) =>
        Effect.promise(() => handler(new Request(new URL(url, "http://localhost"), init), context));

      const [put, get] = yield* Effect.flatMap(AssetSigning.of(ContractBucket), (signer) =>
        Effect.all([
          signer.signPut({ ...upload, key: "avatar/ada.png" }),
          signer.signGet({ key: "avatar/ada.png", expiresIn: upload.expiresIn }),
        ]),
      ).pipe(Effect.provide(SigningLocal.layer(ContractBucket, based)));

      const { status } = yield* request(put.url, {
        method: "PUT",
        headers: { ...put.headers, "content-length": String(png.length) },
        body: png,
      });

      expect(status).toBe(200);
      expect(
        Option.isSome(yield* Effect.flatMap(ContractBucket, (b) => b.head("avatar/ada.png"))),
      ).toBe(true);

      const downloaded = yield* request(get.url, {});

      expect(new Uint8Array(yield* Effect.promise(() => downloaded.arrayBuffer()))).toEqual(png);
    }).pipe(Effect.scoped, Effect.provide(Memory.layer(ContractBucket))),
  );

test("refuses a base URL that the router would match no request for", () => {
  for (const baseUrl of ["/my%20files", "/sto*rage", "/:storage"])
    expect(() => SigningLocal.routes(ContractBucket, { ...options, baseUrl })).toThrow("baseUrl");
});

it.effect("refuses a HEAD request with a URL signed for GET, as S3 does", () =>
  Effect.gen(function* () {
    yield* Effect.flatMap(signedPut, send);

    const signer = yield* AssetSigning.of(ContractBucket);
    const { url } = yield* signer.signGet({ key: upload.key, expiresIn: upload.expiresIn });

    expect((yield* HttpClient.get(url)).status).toBe(200);
    expect((yield* HttpClient.head(url)).status).toBe(403);
  }).pipe(Effect.provide(local)),
);

it.effect("refuses URLs signed with another secret", () =>
  Effect.gen(function* () {
    const signed = yield* signedPut;

    expect((yield* send(signed)).status).toBe(403);
    expect(Option.isNone(yield* stored)).toBe(true);
  }).pipe(
    Effect.provide(
      server(SigningLocal.routes(ContractBucket, options), {
        ...options,
        secret: Redacted.make("another secret"),
      }),
    ),
  ),
);

it.effect("refuses uploads without a signature or a length", () =>
  Effect.gen(function* () {
    const unsigned = yield* HttpClient.execute(
      HttpClientRequest.put(`${options.baseUrl}/a.png`).pipe(
        HttpClientRequest.bodyUint8Array(png, "image/png"),
      ),
    );

    // A streamed body is sent chunked, without Content-Length.
    const signed = yield* signedPut;

    const chunked = yield* HttpClient.execute(
      HttpClientRequest.put(signed.url).pipe(
        HttpClientRequest.bodyStream(Stream.make(png), { contentType: "image/png" }),
      ),
    );

    expect([unsigned.status, chunked.status]).toEqual([403, 403]);
    expect(Option.isNone(yield* stored)).toBe(true);
  }).pipe(Effect.provide(local)),
);

const web = (request: Request) =>
  Effect.gen(function* () {
    const context = yield* Effect.context<AssetBucketContract.ContractBucket>();

    const { handler, dispose } = HttpRouter.toWebHandler(
      SigningLocal.routes(ContractBucket, options),
      { disableLogger: true },
    );

    yield* Effect.addFinalizer(() => Effect.promise(dispose));

    return yield* Effect.promise(() => handler(request, context));
  });

const bucketAndSigning = Layer.merge(
  Memory.layer(ContractBucket),
  SigningLocal.layer(ContractBucket, options),
);

it.live("stores one of two uploads racing to a key, and answers the other with 412", () =>
  Effect.gen(function* () {
    const signed = yield* signedPut;
    const bodies = [png, png.map((byte) => 255 - byte)];
    let started = 0;
    let release = () => {};

    const reading = new Promise<void>((resolve) => {
      release = resolve;
    });

    // Sends its bytes once both uploads are being read, so neither is stored
    // before the other has begun.
    const held = (bytes: Uint8Array) =>
      new ReadableStream<Uint8Array>(
        {
          pull: async (controller) => {
            started += 1;

            if (started === bodies.length) release();

            await reading;
            controller.enqueue(bytes);
            controller.close();
          },
        },
        { highWaterMark: 0 },
      );

    const upload = (body: Uint8Array) =>
      web(
        new Request(new URL(signed.url, "http://localhost"), {
          method: "PUT",
          headers: { ...signed.headers, "content-length": String(png.length) },
          body: held(body),
          duplex: "half",
        }),
      );

    const responses = yield* Effect.forEach(bodies, upload, { concurrency: bodies.length });
    const statuses = responses.map((response) => response.status);

    expect([...statuses].sort((a, b) => a - b)).toEqual([200, 412]);

    const bucket = yield* ContractBucket;

    const read = Effect.flatMap(bucket.get("a.png"), (object) =>
      Stream.mkUint8Array(Option.getOrThrow(object).body),
    );

    expect(yield* read).toEqual(bodies[statuses.indexOf(200)]);

    // A later upload is refused as well, and changes nothing.
    started = 1;

    expect((yield* upload(new Uint8Array(png.length))).status).toBe(412);
    expect(yield* read).toEqual(bodies[statuses.indexOf(200)]);
  }).pipe(Effect.scoped, Effect.provide(bucketAndSigning)),
);

// A server on Node ends a body at its Content-Length. Others pass on what was sent.
it.live("refuses a body of another length than declared, and one that is cut off", () =>
  Effect.gen(function* () {
    const signed = yield* signedPut;

    const upload = (body: Uint8Array<ArrayBuffer> | ReadableStream) =>
      web(
        new Request(new URL(signed.url, "http://localhost"), {
          method: "PUT",
          headers: { ...signed.headers, "content-length": String(png.length) },
          body,
          duplex: "half",
        }),
      );

    const cut = new ReadableStream({
      start: (controller) => {
        controller.enqueue(png.slice(1));
        controller.error(new Error("connection reset"));
      },
    });

    const responses = [
      yield* upload(new Uint8Array([...png, 0])),
      yield* upload(png.slice(1)),
      yield* upload(cut),
    ];

    expect(responses.map((response) => response.status)).toEqual([400, 400, 400]);
    expect(Option.isNone(yield* stored)).toBe(true);
    expect((yield* upload(png)).status).toBe(200);
  }).pipe(Effect.scoped, Effect.provide(bucketAndSigning)),
);

it.effect("keeps keys and signatures out of the HTTP log and trace", () => {
  const { spans, tracer, text } = recording();
  const lines: Array<string> = [];

  const logger = Layer.mergeAll(
    Logger.layer([Logger.map(Logger.formatJson, (line) => lines.push(line))]),
    Layer.succeed(Tracer.Tracer, tracer),
  );

  const observed = HttpRouter.serve(SigningLocal.routes(ContractBucket, options)).pipe(
    Layer.provide(logger),
    Layer.provideMerge(SigningLocal.layer(ContractBucket, options)),
    Layer.provideMerge(Memory.layer(ContractBucket)),
    Layer.provideMerge(NodeHttpServer.layerTest),
  );

  return Effect.gen(function* () {
    const signer = yield* AssetSigning.of(ContractBucket);
    const key = "avatar/ada.png";
    const expiresIn = Duration.minutes(1);

    const put = yield* signer.signPut({
      key,
      contentType: "image/png",
      contentLength: ByteSize.bytes(png.length),
      cacheControl: "no-cache",
      expiresIn,
    });

    const get = yield* signer.signGet({ key, expiresIn });
    const signature = new URL(put.url, "http://localhost").searchParams.get("signature") ?? "";

    const request = (method: "GET" | "HEAD" | "PUT" | "POST" | "DELETE" | "OPTIONS", url: string) =>
      Effect.map(
        HttpClient.execute(HttpClientRequest.make(method)(url)),
        (response) => response.status,
      );

    const statuses = [
      (yield* send(put)).status,
      (yield* send(put)).status,
      yield* request("GET", get.url),
      yield* request("GET", put.url),
      yield* request("PUT", put.url),
      yield* request("POST", put.url),
      yield* request("DELETE", put.url),
      yield* request("OPTIONS", put.url),
      yield* request("HEAD", get.url),
      yield* traced(put.url),
    ];

    expect(statuses).toEqual([200, 412, 200, 403, 403, 404, 404, 404, 403, 404]);

    const requests = lines.filter((line) => line.includes("http.url"));

    // Recorded, so the log and the trace had their chance to hold the key.
    expect(requests).toHaveLength(statuses.length);
    expect(spans.filter((span) => span.kind === "server")).toHaveLength(statuses.length);
    expect(signature).not.toBe("");

    for (const recorded of [lines.join("\n"), text()]) {
      expect(recorded).toContain(`${options.baseUrl}/REDACTED`);
      expect(recorded).not.toContain("ada");
      expect(recorded).not.toContain(signature);
    }
  }).pipe(Effect.provide(observed));
});

// Routes that store any upload, as a signer that forgets to verify would.
const trusting = HttpRouter.add(
  "PUT",
  "/storage/contract/*",
  Effect.gen(function* () {
    const request = yield* HttpServerRequest.HttpServerRequest;
    const bucket = yield* ContractBucket;
    const key = new URL(request.url, "http://localhost").pathname.split("/").slice(3).join("/");

    yield* bucket.put({
      key,
      contentType: request.headers["content-type"] ?? "",
      body: Stream.orDie(request.stream),
    });

    return HttpServerResponse.empty({ status: 200 });
  }).pipe(Effect.orDie),
);

it.effect("the contract fails storage that does not verify signatures", () =>
  Effect.gen(function* () {
    const exits = yield* Effect.forEach(AssetSigningContract.cases, ({ run }) =>
      Effect.exit(run.pipe(Effect.provide(server(trusting)))),
    );

    expect(exits.filter(Exit.isFailure).length).toBeGreaterThanOrEqual(3);
  }),
);
