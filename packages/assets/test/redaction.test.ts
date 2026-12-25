import * as Credentials from "@distilled.cloud/aws/Credentials";
import * as Endpoint from "@distilled.cloud/aws/Endpoint";
import * as Retry from "@distilled.cloud/aws/Retry";
import * as Signer from "@distilled.cloud/aws/Signer";
import * as NodeFileSystem from "@effect/platform-node/NodeFileSystem";
import * as NodePath from "@effect/platform-node/NodePath";
import { it } from "@effect/vitest";
import {
  ByteSize,
  Duration,
  Effect,
  FileSystem,
  Layer,
  PlatformError,
  Redacted,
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

// What each store calls that knows the key or a path, and what its error may
// still say of a failure and a defect there. The S3 client fails with an
// `SdkError` for a defect.
const stores = [
  {
    store: "the S3 client's HTTP client",
    failure: { ended: "failure", reason: "HttpClientError: TransportError" } as const,
    defect: { ended: "failure", reason: "SdkError" } as const,
    layer: (ending: Ending) =>
      S3Assets.layer(Private, options).pipe(
        Layer.provide([
          aws,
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
          ),
        ]),
      ),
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
) => {
  expect(shown.ended).toBe(ended);
  expect(shown.text).toContain(`${operation} failed in bucket private: ${reason}\n`);
  expect(shown.spans.map(({ name }) => name)).toEqual(["caller", `AssetBucket.${operation}`]);
  expect(shown.spans[1]?.text).toContain(`${operation} failed in bucket private: ${reason}\n`);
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

const stored = () => new Response("bytes", { headers: { "content-type": "application/pdf" } });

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
  {
    signer: "a local secret no key can be made of",
    ending: "defect",
    reason: "DataError",
    layer: SigningLocal.layer(Private, { baseUrl: "/storage", secret: Redacted.make("") }),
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
