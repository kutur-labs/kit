import type { IncomingMessage, ServerResponse } from "node:http";

import { authorizeWith } from "@alchemy.run/cloudflare/HttpClientUtils";
import * as R2 from "@alchemy.run/cloudflare/R2";
import * as Credentials from "@distilled.cloud/aws/Credentials";
import * as Endpoint from "@distilled.cloud/aws/Endpoint";
import * as Retry from "@distilled.cloud/aws/Retry";
import * as S3 from "@distilled.cloud/aws/s3";
import * as NodeHttpClient from "@effect/platform-node/NodeHttpClient";
import { it } from "@effect/vitest";
import { RuntimeContext } from "alchemy";
import {
  ByteSize,
  Context,
  Deferred,
  Effect,
  Layer,
  Option,
  Record,
  Redacted,
  Schedule,
  Stream,
} from "effect";
import { FetchHttpClient, HttpClient } from "effect/http";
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

/** What a request asks for: `POST uploads`, `PUT partNumber 1`, `POST uploadId` and so on. */
const nameOf = ({ method, url }: IncomingMessage) => {
  const query = new URL(url ?? "", "http://storage.test").searchParams;
  const asked = ["uploads", "partNumber", "uploadId"].find((name) => query.has(name));

  return [method, asked, query.get("partNumber")].filter(Boolean).join(" ");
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

const accessDenied = (response: ServerResponse) => {
  response.writeHead(403).end("<Error><Code>AccessDenied</Code></Error>");
};

/**
 * A storage that does `answer` with a request where it returns something to do,
 * and else answers as one that stores the object. `asked` is what it was asked
 * for, and `elsewhere` what arrived at the host it can redirect to. `closed`
 * waits for its answers to have ended, or the client to have closed them.
 */
const answering = (
  answer: (
    name: string,
    times: number,
  ) => ((response: ServerResponse, location: string) => void) | undefined,
) =>
  Effect.gen(function* () {
    const asked: Array<string> = [];
    const elsewhere: Array<string | undefined> = [];
    const closing: Array<Deferred.Deferred<void>> = [];
    const first = yield* Deferred.make<void>();

    const other = yield* serve((request, response) => {
      elsewhere.push(request.method);
      request.resume();
      response.end();
    });

    const origin = yield* serve((request, response) => {
      const name = nameOf(request);

      const closed = Deferred.makeUnsafe<void>();

      asked.push(name);
      closing.push(closed);
      response.on("close", () => {
        Deferred.doneUnsafe(closed, Effect.void);
      });

      const act = answer(name, asked.filter((earlier) => earlier === name).length);

      request.resume();
      request.on("end", () => {
        if (act !== undefined) {
          act(response, `${other}${request.url}`);

          return;
        }

        response.writeHead(200, { etag: '"etag"' }).end(uploaded.get(name));

        if (name === "PUT partNumber 1") Deferred.doneUnsafe(first, Effect.void);
      });
    });

    // The second part follows once the storage has the first.
    const storeLarge = (bucket: AssetBucket.Bucket) =>
      bucket.put({
        key: "a",
        contentType: "video/mp4",
        body: Stream.make(new Uint8Array(5 * 1024 * 1024)).pipe(
          Stream.concat(Stream.fromEffectDrain(Deferred.await(first))),
          Stream.concat(Stream.make(new Uint8Array(1024 * 1024))),
        ),
        contentLength: ByteSize.mebibytes(6),
      });

    const closed = Effect.suspend(() => Effect.forEach(closing, Deferred.await));

    return { origin, asked, elsewhere, closed, storeLarge };
  });

const redirect = (response: ServerResponse, location: string) => {
  response.writeHead(307, { location }).end("moved");
};

const clients = {
  fetch: FetchHttpClient.layer,
  undici: NodeHttpClient.layerUndici,
  "node:http": NodeHttpClient.layerNodeHttp,
};

const policy: Retry.Policy = { while: () => true, schedule: Schedule.recurs(1) };

/** Policies of an app that try again after every failure. */
const policies = { "a policy": policy, "a policy made for each request": () => policy };

const stages = [
  "POST uploads",
  "PUT partNumber 1",
  "PUT partNumber 2",
  "POST uploadId",
  "DELETE uploadId",
];

const refusedRedirect = {
  reason: "HttpClientError: StatusCodeError: RedirectRefused",
  status: 307,
};

for (const [name, client] of Object.entries(clients)) {
  for (const [retrying, retry] of Object.entries({
    "the default policy": Layer.empty,
    ...Record.map(policies, (value) => Layer.succeed(Retry.Retry, value)),
  }))
    for (const stage of stages)
      it.live(`asks once for ${stage} where it is redirected, with ${name} and ${retrying}`, () =>
        Effect.gen(function* () {
          const isAbort = stage === "DELETE uploadId";

          // A second request would be answered as usual.
          const { origin, asked, elsewhere, storeLarge } = yield* answering((request, times) => {
            if (request === stage && times === 1) return redirect;

            return isAbort && request === "PUT partNumber 1" ? accessDenied : undefined;
          });

          const error = yield* Effect.flatMap(Private, storeLarge).pipe(
            Effect.flip,
            Effect.provide(
              S3Assets.layer(Private, { bucket: "avatars", addressing: "path" }).pipe(
                Layer.provide([client, credentials, Endpoint.of(origin), retry]),
              ),
            ),
          );

          // What ended the upload is what it fails with, and not a redirect after that.
          expect(error).toMatchObject({
            operation: "put",
            ...(isAbort ? { reason: "AccessDeniedException" } : refusedRedirect),
          });

          // Other failures are tried again as the policy says.
          const denied = retrying === "the default policy" ? [] : ["PUT partNumber 1"];

          expect(asked).toEqual(
            isAbort
              ? ["POST uploads", "PUT partNumber 1", ...denied, stage]
              : [
                  ...stages.slice(0, stages.indexOf(stage) + 1),
                  ...(stage === "POST uploads" ? [] : ["DELETE uploadId"]),
                ],
          );
          expect(elsewhere).toEqual([]);
        }).pipe(Effect.scoped),
      );

  for (const [filtering, layer] of Object.entries({
    "that hands every answer on": client,
    "that fails for the status": Layer.effect(
      HttpClient.HttpClient,
      Effect.map(HttpClient.HttpClient, HttpClient.filterStatusOk),
    ).pipe(Layer.provide(client)),
  })) {
    for (const { redirects, status, headers } of [
      {
        redirects: "to another host",
        status: 307,
        headers: (location: string) => ({ location }),
      },
      // As for a bucket that another region has: the host is in the body alone.
      { redirects: "without a location", status: 301, headers: () => ({}) },
    ])
      it.live(`refuses a redirect ${redirects}, with a client of ${name} ${filtering}`, () =>
        Effect.gen(function* () {
          const { origin, asked, elsewhere, closed, storeLarge } = yield* answering(
            () => (response, location) => {
              response.writeHead(status, headers(location));

              // The rest of the answer never comes, so it stays open unless the client closes it.
              if (response.req.method === "HEAD") response.end();
              else response.write("<Error><Code>PermanentRedirect</Code>");
            },
          );

          yield* Effect.gen(function* () {
            const bucket = yield* Private;

            for (const [operation, run] of [
              ...Object.entries(operations(bucket)),
              ["put", storeLarge(bucket)] as const,
            ]) {
              const error = yield* Effect.flip(Effect.asVoid(run));

              expect(error).toMatchObject({ operation, ...refusedRedirect, status });
              expect(printed(error)).not.toMatch(/Confidential|127\.0\.0\.1/u);
            }

            // While the client has its connections: it closes them as its layer is.
            yield* closed;
          }).pipe(
            Effect.provide(
              S3Assets.layer(Private, { bucket: "avatars", addressing: "path" }).pipe(
                Layer.provide([layer, credentials, Endpoint.of(origin)]),
              ),
            ),
            // For another service the caller talks to.
            Effect.provideService(FetchHttpClient.RequestInit, { redirect: "follow" }),
          );

          expect(asked).toEqual(["PUT", "PUT", "GET", "HEAD", "DELETE", "POST uploads"]);
          expect(elsewhere).toEqual([]);
        }).pipe(Effect.scoped),
      );

    it.live(`takes 304 for no redirect, with a client of ${name} ${filtering}`, () =>
      Effect.gen(function* () {
        const { origin } = yield* answering(() => (response, location) => {
          response.writeHead(304, { location }).end();
        });

        const error = yield* Effect.flatMap(Private, (bucket) => bucket.get("a")).pipe(
          Effect.flip,
          Effect.provide(
            S3Assets.layer(Private, { bucket: "avatars", addressing: "path" }).pipe(
              Layer.provide([layer, credentials, Endpoint.of(origin)]),
            ),
          ),
        );

        expect(error.operation).toBe("get");
        expect(error.reason).not.toContain("RedirectRefused");
      }).pipe(Effect.scoped),
    );
  }

  it.live(`closes an answer that a client of ${name} fails with for its status`, () =>
    Effect.gen(function* () {
      const { origin, closed } = yield* answering(() => (response) => {
        response.writeHead(403).write("<Error><Code>AccessDenied</Code>");
      });

      const filtered = Effect.map(HttpClient.HttpClient, HttpClient.filterStatusOk);

      const error = yield* Effect.flatMap(Private, (bucket) => bucket.get("a")).pipe(
        Effect.flip,
        Effect.tap(closed),
        Effect.provide(
          S3Assets.layer(Private, { bucket: "avatars", addressing: "path" }).pipe(
            Layer.provide([
              Layer.provide(Layer.effect(HttpClient.HttpClient, filtered), client),
              credentials,
              Endpoint.of(origin),
            ]),
          ),
        ),
      );

      expect(error).toMatchObject({ reason: "HttpClientError: StatusCodeError", status: 403 });
    }).pipe(Effect.scoped),
  );

  it.live(`is needed with the client of ${name}, as the S3 client follows a redirect`, () =>
    Effect.gen(function* () {
      const { origin, elsewhere } = yield* answering(() => redirect);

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

// The policy the client of the API of R2 reads, whose package only alchemy has.
class R2Retry extends Context.Service<R2Retry, Retry.Policy>()("CloudflareRetry") {}

for (const [retrying, retry] of Object.entries(policies))
  for (const { redirects, status, headers } of [
    { redirects: "to another host", status: 307, headers: { location: "https://elsewhere.test" } },
    { redirects: "without a location", status: 301, headers: {} },
  ])
    it.live(`asks the API of R2 once where it redirects ${redirects}, with ${retrying}`, () =>
      Effect.gen(function* () {
        const { create: _, ...asked } = operations(yield* r2);

        for (const [operation, ask] of Object.entries(asked)) {
          let requests = 0;

          const fetch: typeof globalThis.fetch = () => {
            requests += 1;

            return Promise.resolve(
              requests === 1
                ? new Response(null, { status, headers })
                : Response.json({ success: true, errors: [], messages: [], result: {} }),
            );
          };

          const error = yield* ask.pipe(
            Effect.flip,
            Effect.provideService(FetchHttpClient.Fetch, fetch),
            Effect.provideService(R2Retry, retry),
          );

          expect(error).toMatchObject({ operation, reason: "RedirectRefused", status });
          expect(requests).toBe(1);
        }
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
