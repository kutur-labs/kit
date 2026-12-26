import type { AddressInfo } from "node:net";

import { createServer, type RequestListener } from "node:http";

import { authorizeWith } from "@alchemy.run/cloudflare/HttpClientUtils";
import * as R2 from "@alchemy.run/cloudflare/R2";
import * as Credentials from "@distilled.cloud/aws/Credentials";
import * as Endpoint from "@distilled.cloud/aws/Endpoint";
import * as S3 from "@distilled.cloud/aws/s3";
import * as NodeHttpClient from "@effect/platform-node/NodeHttpClient";
import { it } from "@effect/vitest";
import { RuntimeContext } from "alchemy";
import { Effect, Layer, Redacted } from "effect";
import { FetchHttpClient } from "effect/http";
import { expect } from "vitest";

import * as AssetsR2 from "../src/alchemy/r2.ts";
import * as AssetBucket from "../src/AssetBucket.ts";
import * as S3Assets from "../src/s3.ts";
import { operations } from "./hostile.ts";
import { printed } from "./observe.ts";

class Private extends AssetBucket.Service<Private>()("private") {}

const credentials = Credentials.fromCredentials(
  { accessKeyId: Redacted.make("key id"), secretAccessKey: Redacted.make("secret") },
  "eu-central-1",
);

/** A server on an origin of its own, for as long as the scope is open. */
const serve = (listener: RequestListener) =>
  Effect.acquireRelease(
    Effect.callback<{ readonly origin: string; readonly close: () => void }>((resume) => {
      const server = createServer(listener).listen(0, "127.0.0.1", () => {
        // SAFETY: a server that listens on a port has an address with one.
        const { port } = server.address() as AddressInfo;

        const close = () => {
          server.close();
          server.closeAllConnections();
        };

        resume(Effect.succeed({ origin: `http://127.0.0.1:${port}`, close }));
      });
    }),
    ({ close }) => Effect.sync(close),
  );

/** A storage that sends every request to another host, and what arrived at each of the two. */
const redirecting = Effect.gen(function* () {
  const asked: Array<string | undefined> = [];
  const elsewhere: Array<string | undefined> = [];

  const other = yield* serve((request, response) => {
    elsewhere.push(request.method);
    request.resume();
    response.end();
  });

  const { origin } = yield* serve((request, response) => {
    asked.push(request.method);
    request.resume();
    request.on("end", () => {
      response.writeHead(307, { location: `${other.origin}${request.url}` }).end("moved");
    });
  });

  return { origin, asked, elsewhere };
});

const clients = {
  fetch: FetchHttpClient.layer,
  undici: NodeHttpClient.layerUndici,
  "node:http": NodeHttpClient.layerNodeHttp,
};

for (const [name, client] of Object.entries(clients)) {
  it.live(`sends nothing where the storage redirects to, with the client of ${name}`, () =>
    Effect.gen(function* () {
      const { origin, asked, elsewhere } = yield* redirecting;

      yield* Effect.gen(function* () {
        const bucket = yield* Private;

        for (const [operation, run] of Object.entries(operations(bucket))) {
          const error = yield* Effect.flip(run);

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

      expect(asked).toEqual(["PUT", "PUT", "GET", "HEAD", "DELETE"]);
      expect(elsewhere).toEqual([]);
    }).pipe(Effect.scoped),
  );

  it.live(`is needed with the client of ${name}, as the S3 client follows a redirect`, () =>
    Effect.gen(function* () {
      const { origin, elsewhere } = yield* redirecting;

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

    const { origin } = yield* serve((request, response) => {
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

// `ReadWriteBucketHttp` asks the API of Cloudflare with a fetch client of its
// own. `create` is left out: it asks nothing there, as it needs the binding.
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

    const client = R2.makeReadWriteR2HttpClient(
      {
        authorize: authorizeWith({ value: Effect.succeed(Redacted.make("token")) }),
        accountId: Effect.succeed("account"),
      },
      Effect.succeed("avatars"),
      Effect.succeed("default"),
    );

    const run = Effect.provideService(FetchHttpClient.Fetch, fetch);

    // Without Kit, the client follows.
    yield* Effect.exit(run(Effect.provide(client.put("a", "a"), RuntimeContext.phantom)));
    expect(hosts).toContain("elsewhere.test");
    hosts.length = 0;

    // SAFETY: `ReadWriteBucket` is given its client, so nothing reads the resource.
    const resource = {} as R2.Bucket;

    const bucket = yield* Effect.provide(
      Private.use(Effect.succeed),
      AssetsR2.layer(Private, resource).pipe(
        Layer.provide(Layer.succeed(R2.ReadWriteBucket, () => Effect.succeed(client))),
      ),
    );

    const { create: _, ...asked } = operations(bucket);

    for (const [operation, ask] of Object.entries(asked)) {
      const error = yield* Effect.flip(run(ask));

      expect(error).toMatchObject({ operation });
      expect(error.reason).toMatch(/: RedirectRefused$/u);
    }

    expect(new Set(hosts)).toEqual(new Set(["api.cloudflare.com"]));
  }),
);
