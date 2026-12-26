import type { IncomingMessage } from "node:http";

import { authorizeWith } from "@alchemy.run/cloudflare/HttpClientUtils";
import * as R2 from "@alchemy.run/cloudflare/R2";
import * as Credentials from "@distilled.cloud/aws/Credentials";
import * as Endpoint from "@distilled.cloud/aws/Endpoint";
import * as S3 from "@distilled.cloud/aws/s3";
import * as NodeHttpClient from "@effect/platform-node/NodeHttpClient";
import { it } from "@effect/vitest";
import { RuntimeContext } from "alchemy";
import { ByteSize, Effect, Layer, Option, Redacted, Stream } from "effect";
import { FetchHttpClient } from "effect/http";
import { expect } from "vitest";

import * as AssetsR2 from "../src/alchemy/r2.ts";
import * as AssetBucket from "../src/AssetBucket.ts";
import * as S3Assets from "../src/s3.ts";
import { operations } from "./hostile.ts";
import { printed } from "./observe.ts";
import { serve } from "./serve.ts";

class Private extends AssetBucket.Service<Private>()("private") {}

const credentials = Credentials.fromCredentials(
  { accessKeyId: Redacted.make("key id"), secretAccessKey: Redacted.make("secret") },
  "eu-central-1",
);

/** What a request asks for: `POST uploads`, `PUT partNumber`, `POST uploadId` and so on. */
const nameOf = ({ method, url }: IncomingMessage) => {
  const query = new URL(url ?? "", "http://storage.test").searchParams;
  const asked = ["uploads", "partNumber", "uploadId"].find((name) => query.has(name));

  return asked === undefined ? `${method}` : `${method} ${asked}`;
};

const uploaded = new Map([
  [
    "POST uploads",
    "<InitiateMultipartUploadResult><UploadId>upload</UploadId></InitiateMultipartUploadResult>",
  ],
  [
    "POST uploadId",
    "<CompleteMultipartUploadResult><ETag>etag</ETag></CompleteMultipartUploadResult>",
  ],
]);

/**
 * A storage that sends the requests `moved` accepts to another host, and what
 * arrived at each of the two. It refuses those that `refused` accepts.
 */
const redirecting = (
  moved: (name: string) => boolean = () => true,
  refused: (name: string) => boolean = () => false,
) =>
  Effect.gen(function* () {
    const asked: Array<string> = [];
    const elsewhere: Array<string | undefined> = [];

    const other = yield* serve((request, response) => {
      elsewhere.push(request.method);
      request.resume();
      response.end();
    });

    const origin = yield* serve((request, response) => {
      const name = nameOf(request);

      asked.push(name);
      request.resume();
      request.on("end", () => {
        if (moved(name))
          response.writeHead(307, { location: `${other}${request.url}` }).end("moved");
        else if (refused(name))
          response.writeHead(403).end("<Error><Code>AccessDenied</Code></Error>");
        else response.writeHead(200, { etag: '"etag"' }).end(uploaded.get(name));
      });
    });

    return { origin, asked, elsewhere };
  });

const clients = {
  fetch: FetchHttpClient.layer,
  undici: NodeHttpClient.layerUndici,
  "node:http": NodeHttpClient.layerNodeHttp,
};

/** Stores a body that is sent in parts, with other requests than a small one. */
const storeLarge = (bucket: AssetBucket.Bucket) =>
  bucket.put({
    key: "a",
    contentType: "video/mp4",
    body: Stream.make(new Uint8Array(6 * 1024 * 1024)),
    contentLength: ByteSize.mebibytes(6),
  });

for (const [name, client] of Object.entries(clients)) {
  for (const { stage, refused, reason, status, asked: expected } of [
    {
      stage: "PUT partNumber",
      reason: "HttpClientError: StatusCodeError: RedirectRefused",
      status: 307,
      asked: ["POST uploads", "PUT partNumber", "DELETE uploadId"],
    },
    {
      stage: "POST uploadId",
      reason: "HttpClientError: StatusCodeError: RedirectRefused",
      status: 307,
      asked: ["POST uploads", "PUT partNumber", "POST uploadId", "DELETE uploadId"],
    },
    {
      // What ended the upload is what it fails with, and not the redirect.
      stage: "DELETE uploadId",
      refused: "POST uploadId",
      reason: "AccessDeniedException",
      status: undefined,
      asked: ["POST uploads", "PUT partNumber", "POST uploadId", "DELETE uploadId"],
    },
  ])
    it.live(`sends no ${stage} of a large body where it is redirected, with ${name}`, () =>
      Effect.gen(function* () {
        const { origin, asked, elsewhere } = yield* redirecting(
          (request) => request === stage,
          (request) => request === refused,
        );

        const error = yield* Effect.flatMap(Private, storeLarge).pipe(
          Effect.flip,
          Effect.provide(
            S3Assets.layer(Private, { bucket: "avatars", addressing: "path" }).pipe(
              Layer.provide([client, credentials, Endpoint.of(origin)]),
            ),
          ),
        );

        expect(error).toMatchObject({ operation: "put", reason });
        expect(error.status).toBe(status);
        // Both parts are on their way at once, and one that failed can end the other.
        expect([...new Set(asked)]).toEqual(expected);
        expect(elsewhere).toEqual([]);
      }).pipe(Effect.scoped),
    );

  it.live(`sends nothing where the storage redirects to, with the client of ${name}`, () =>
    Effect.gen(function* () {
      const { origin, asked, elsewhere } = yield* redirecting();

      yield* Effect.gen(function* () {
        const bucket = yield* Private;

        for (const [operation, run] of [
          ...Object.entries(operations(bucket)),
          ["put", storeLarge(bucket)] as const,
        ]) {
          const error = yield* Effect.flip(Effect.asVoid(run));

          expect(error).toMatchObject({
            operation,
            reason: "HttpClientError: StatusCodeError: RedirectRefused",
            status: 307,
          });
          expect(printed(error)).not.toMatch(/Confidential|127\.0\.0\.1/u);
        }
      }).pipe(
        Effect.provide(
          S3Assets.layer(Private, { bucket: "avatars", addressing: "path" }).pipe(
            Layer.provide([client, credentials, Endpoint.of(origin)]),
          ),
        ),
        // For another service the caller talks to.
        Effect.provideService(FetchHttpClient.RequestInit, { redirect: "follow" }),
      );

      expect(asked).toEqual(["PUT", "PUT", "GET", "HEAD", "DELETE", "POST uploads"]);
      expect(elsewhere).toEqual([]);
    }).pipe(Effect.scoped),
  );

  it.live(`is needed with the client of ${name}, as the S3 client follows a redirect`, () =>
    Effect.gen(function* () {
      const { origin, elsewhere } = yield* redirecting();

      yield* S3.putObject({ Bucket: "avatars", Key: "a", Body: new Uint8Array([1]) }).pipe(
        Effect.provide([client, credentials, Endpoint.of(origin)]),
      );

      expect(elsewhere).toEqual(["PUT"]);
    }).pipe(Effect.scoped),
  );
}

it.live("sends requests with the fetch options given beside the client, not its caller's", () =>
  Effect.gen(function* () {
    const seen: Array<unknown> = [];

    const origin = yield* serve((request, response) => {
      seen.push([request.headers["x-layer"], request.headers["x-caller"]]);
      response.end();
    });

    const init = (name: string) => ({ headers: { [name]: "set" } });

    yield* Effect.flatMap(Private, (bucket) => bucket.delete("a")).pipe(
      Effect.provide(
        S3Assets.layer(Private, { bucket: "avatars", addressing: "path" }).pipe(
          Layer.provide([
            clients.fetch,
            credentials,
            Endpoint.of(origin),
            Layer.succeed(FetchHttpClient.RequestInit, init("x-layer")),
          ]),
        ),
      ),
      Effect.provideService(FetchHttpClient.RequestInit, init("x-caller")),
    );

    expect(seen).toEqual([["set", undefined]]);
  }).pipe(Effect.scoped),
);

/** The client `ReadWriteBucketHttp` makes, which has a fetch client of its own. */
const r2Client = R2.makeReadWriteR2HttpClient(
  {
    authorize: authorizeWith({ value: Effect.succeed(Redacted.make("token")) }),
    accountId: Effect.succeed("account"),
  },
  Effect.succeed("avatars"),
  Effect.succeed("default"),
);

const r2 = Effect.provide(
  Private.use(Effect.succeed),
  // SAFETY: `ReadWriteBucket` is given its client, so nothing reads the resource.
  AssetsR2.layer(Private, {} as R2.Bucket).pipe(
    Layer.provide(Layer.succeed(R2.ReadWriteBucket, () => Effect.succeed(r2Client))),
  ),
);

// `create` is left out: it asks nothing there, as it needs the binding.
it.live("sends nothing where the API of R2 redirects to", () =>
  Effect.gen(function* () {
    const hosts: Array<string> = [];

    const fetch: typeof globalThis.fetch = (input, init) => {
      const { host, pathname } = new URL(input instanceof Request ? input.url : input);

      hosts.push(host);

      if (host === "elsewhere.test") return Promise.resolve(new Response(null));

      const location = `https://elsewhere.test${pathname}`;

      return init?.redirect === "manual"
        ? Promise.resolve(new Response(null, { status: 307, headers: { location } }))
        : fetch(location, init);
    };

    const run = Effect.provideService(FetchHttpClient.Fetch, fetch);

    // Without Kit, the client follows.
    yield* Effect.exit(run(Effect.provide(r2Client.put("a", "a"), RuntimeContext.phantom)));
    expect(hosts).toContain("elsewhere.test");
    hosts.length = 0;

    const { create: _, ...asked } = operations(yield* r2);

    for (const [operation, ask] of Object.entries(asked)) {
      const error = yield* Effect.flip(run(ask));

      expect(error).toMatchObject({ operation, reason: "RedirectRefused", status: 307 });
    }

    // One request for each of them: a redirect is no failure to try again after.
    expect(hosts).toEqual(Object.keys(asked).map(() => "api.cloudflare.com"));
  }),
);

it.live("takes no part of an object that the API of R2 answers with as the whole", () =>
  Effect.gen(function* () {
    const bucket = yield* r2;

    const reading = (response: () => Response) =>
      bucket.get("a").pipe(
        Effect.flatMap((object) =>
          Stream.mkString(Stream.decodeText(Option.getOrThrow(object).body)),
        ),
        Effect.provideService(FetchHttpClient.Fetch, () => Promise.resolve(response())),
      );

    const headers = { "content-type": "video/mp4", "content-length": "3" };

    expect(yield* reading(() => new Response("012", { headers }))).toBe("012");
    expect(
      yield* Effect.flip(reading(() => new Response("012", { status: 206, headers }))),
    ).toEqual(
      new AssetBucket.AssetBucketError({
        operation: "get",
        bucket: "private",
        reason: "UnexpectedRange",
      }),
    );
  }),
);

it.live("fails a body of the API of R2 for its size where the connection is closed", () =>
  Effect.gen(function* () {
    const fetch = yield* FetchHttpClient.Fetch;

    const origin = yield* serve((_, response) => {
      response
        .writeHead(200, {
          "content-type": "video/mp4",
          "content-length": 10,
          connection: "close",
        })
        .end("abc");
    });

    const error = yield* (yield* r2).get("a").pipe(
      Effect.flatMap((object) => Stream.runDrain(Option.getOrThrow(object).body)),
      Effect.flip,
      Effect.provideService(FetchHttpClient.Fetch, (_, init) => fetch(origin, init)),
    );

    expect(error).toMatchObject({ operation: "get", reason: "UnexpectedBodySize" });
  }).pipe(Effect.scoped),
);
