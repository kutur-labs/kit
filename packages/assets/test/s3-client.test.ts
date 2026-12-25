import * as Credentials from "@distilled.cloud/aws/Credentials";
import * as Endpoint from "@distilled.cloud/aws/Endpoint";
import * as Region from "@distilled.cloud/aws/Region";
import * as Retry from "@distilled.cloud/aws/Retry";
import { it } from "@effect/vitest";
import {
  ByteSize,
  Context,
  Duration,
  Effect,
  Layer,
  Option,
  Redacted,
  Stream,
  Tracer,
} from "effect";
import { FetchHttpClient, HttpClient, HttpClientResponse } from "effect/http";
import { expect } from "vitest";

import * as AssetBucket from "../src/AssetBucket.ts";
import * as AssetSigning from "../src/AssetSigning.ts";
import * as S3Assets from "../src/s3.ts";
import { printed, recording } from "./observe.ts";
import { isSigned } from "./sigv4.ts";

class Private extends AssetBucket.Service<Private>()("private") {}

const secret = "secret access key";

const region = "eu-central-1";

const credentials = Credentials.fromCredentials(
  { accessKeyId: Redacted.make("key id"), secretAccessKey: Redacted.make(secret) },
  region,
);

// Characters that are signed as sent or encoded, which signers get wrong.
const key = "avatar/ada_(1)!/v2.0'.png";

interface Sent {
  readonly method: string;
  readonly url: string;
  readonly headers: Readonly<Record<string, string | undefined>>;
}

/** An HTTP client that answers from `respond` and keeps what it was sent. */
const stub = (respond: (method: string) => Response = () => new Response("")) => {
  const sent: Array<Sent> = [];

  const layer = Layer.succeed(
    HttpClient.HttpClient,
    HttpClient.make((request, url) =>
      Effect.sync(() => {
        sent.push({ method: request.method, url: url.href, headers: request.headers });

        return HttpClientResponse.fromWeb(request, respond(request.method));
      }),
    ),
  );

  return { sent, layer };
};

/** Every operation of a bucket, for its own failure. */
const operations = (bucket: AssetBucket.Bucket) => {
  const input = { key, contentType: "image/png", body: Stream.make(new Uint8Array([1])) };

  return {
    put: Effect.asVoid(bucket.put(input)),
    create: Effect.asVoid(bucket.create(input)),
    get: Effect.asVoid(bucket.get(key)),
    head: Effect.asVoid(bucket.head(key)),
    delete: bucket.delete(key),
  };
};

const endpoint = "https://storage.example.com:8443/";

const addressed = [
  {
    store: "a store under an endpoint, by path",
    addressing: "path",
    endpoint: Endpoint.of(endpoint),
    url: `https://storage.example.com:8443/avatars/${key}`,
  },
  {
    store: "a store under an endpoint, by host",
    addressing: "virtual-hosted",
    endpoint: Endpoint.of(endpoint),
    url: `https://avatars.storage.example.com:8443/${key}`,
  },
  {
    store: "AWS, by path",
    addressing: "path",
    endpoint: Layer.empty,
    url: `https://s3.eu-central-1.amazonaws.com/avatars/${key}`,
  },
  {
    store: "AWS, by host",
    addressing: "virtual-hosted",
    endpoint: Layer.empty,
    url: `https://avatars.s3.eu-central-1.amazonaws.com/${key}`,
  },
] as const;

// Without its query, which names operations, and as text, to compare paths
// however they are encoded.
const target = (url: string) => {
  const { origin, pathname } = new URL(url);

  return `${origin}${decodeURIComponent(pathname)}`;
};

for (const { store, addressing, endpoint: at, url } of addressed)
  it.effect(`sends signed requests to ${store}`, () =>
    Effect.gen(function* () {
      const { sent, layer } = stub();

      yield* Effect.gen(function* () {
        const bucket = yield* Private;

        yield* Effect.forEach(Object.values(operations(bucket)), Effect.exit);
      }).pipe(
        Effect.provide(
          S3Assets.layer(Private, { bucket: "avatars", addressing }).pipe(
            Layer.provide([layer, credentials, at]),
          ),
        ),
      );

      expect(sent.map((request) => request.method)).toEqual([
        "PUT",
        "PUT",
        "GET",
        "HEAD",
        "DELETE",
      ]);
      expect(new Set(sent.map((request) => target(request.url)))).toEqual(new Set([url]));
      expect(sent.map((request) => isSigned(request, secret))).toEqual(sent.map(() => true));

      // The check can tell: the same request to another host is not signed.
      expect(
        sent.map((request) =>
          isSigned({ ...request, url: request.url.replace("://", "://other.") }, secret),
        ),
      ).toEqual(sent.map(() => false));
    }),
  );

for (const { addressing, url } of addressed.slice(0, 2))
  it.effect(`signs ${addressing} upload and download URLs`, () =>
    Effect.gen(function* () {
      const signing = yield* AssetSigning.of(Private);
      const expiresIn = Duration.minutes(5);

      const put = yield* signing.signPut({
        key,
        contentType: "image/png",
        contentLength: ByteSize.bytes(4),
        cacheControl: "no-cache",
        expiresIn,
      });

      const get = yield* signing.signGet({ key, expiresIn });

      expect([target(put.url), target(get.url)]).toEqual([url, url]);
      expect(isSigned({ ...put, headers: { ...put.headers, "content-length": "4" } }, secret)).toBe(
        true,
      );
      expect(isSigned(get, secret)).toBe(true);
      expect(isSigned({ ...put, headers: { ...put.headers, "content-length": "5" } }, secret)).toBe(
        false,
      );
    }).pipe(
      Effect.provide(
        S3Assets.signing(Private, { bucket: "avatars", addressing, endpoint }).pipe(
          Layer.provide(credentials),
        ),
      ),
    ),
  );

it.effect("refuses to put a bucket in a host it cannot be part of", () =>
  Effect.gen(function* () {
    const { sent, layer } = stub();

    const cases = [
      { bucket: "elsewhere.example/", endpoint },
      { bucket: "Avatars", endpoint },
      { bucket: "avatars", endpoint: "http://127.0.0.1:9000" },
    ];

    for (const { bucket, endpoint: at } of cases) {
      const options = { bucket, addressing: "virtual-hosted" } as const;

      const errors = yield* Effect.gen(function* () {
        const store = yield* Private;
        const signing = yield* AssetSigning.of(Private);

        return [
          yield* Effect.flip(store.head(key)),
          yield* Effect.flip(signing.signGet({ key, expiresIn: Duration.minutes(1) })),
        ];
      }).pipe(
        Effect.provide(
          Layer.merge(
            S3Assets.layer(Private, options),
            S3Assets.signing(Private, { ...options, endpoint: at }),
          ).pipe(Layer.provide([layer, credentials, Endpoint.of(at)])),
        ),
      );

      expect(errors.map((error) => error.reason)).toEqual([
        expect.stringContaining("UnaddressableBucket"),
        "UnaddressableBucket",
      ]);
    }

    expect(sent).toEqual([]);
  }),
);

/** A setting of the app, such as its log level or a request id. */
const Setting = Context.Reference<string>("test/Setting", { defaultValue: () => "default" });

it.effect("keeps the caller's context, except for what reaches the storage", () =>
  Effect.gen(function* () {
    const settings: Array<string> = [];
    const urls: Array<string> = [];

    const client = HttpClient.make((request, url) =>
      Effect.gen(function* () {
        settings.push(yield* Setting);
        urls.push(url.origin);

        return HttpClientResponse.fromWeb(request, new Response(""));
      }),
    );

    const resolved = Credentials.fromAwsCredentialIdentity(
      { accessKeyId: "key id", secretAccessKey: Redacted.make(secret) },
      region,
    );

    // Credentials that are resolved when a request is signed.
    const reading = Layer.succeed(
      Credentials.Credentials,
      Effect.gen(function* () {
        settings.push(yield* Setting);

        return resolved;
      }),
    );

    const options = { bucket: "avatars", addressing: "virtual-hosted" } as const;

    const built = yield* Layer.build(
      Layer.merge(
        S3Assets.layer(Private, options),
        S3Assets.signing(Private, { ...options, endpoint }),
      ).pipe(Layer.provide([Layer.succeed(HttpClient.HttpClient, client), reading])),
    ).pipe(Effect.provideService(Setting, "startup"));

    yield* Effect.gen(function* () {
      const bucket = yield* Private;
      const signing = yield* AssetSigning.of(Private);

      yield* bucket.delete(key);
      yield* signing.signGet({ key, expiresIn: Duration.minutes(1) });
    }).pipe(
      Effect.provide(built),
      Effect.provideService(Setting, "request"),
      // For another store the caller talks to.
      Effect.provide([Endpoint.of("https://queue.example.com"), Region.of("us-east-1")]),
    );

    expect(new Set(settings)).toEqual(new Set(["request"]));
    expect(urls).toEqual(["https://avatars.s3.eu-central-1.amazonaws.com"]);
  }).pipe(Effect.scoped),
);

it.live("creates an object again when the storage answers with a conflict", () =>
  Effect.gen(function* () {
    let conflicts = 1;

    // As S3 answers a create that races a deletion.
    const { sent, layer } = stub(() =>
      conflicts-- > 0
        ? new Response("<Error><Code>ConditionalRequestConflict</Code></Error>", { status: 409 })
        : new Response(""),
    );

    const bucket = yield* Effect.provide(
      Private.use(Effect.succeed),
      S3Assets.layer(Private, { bucket: "avatars", addressing: "path" }).pipe(
        Layer.provide([layer, credentials, Endpoint.of(endpoint)]),
      ),
    );

    const body = Stream.make(new Uint8Array([1]));
    const info = yield* bucket.create({ key, contentType: "image/png", body });

    expect(info).toEqual({
      size: ByteSize.bytes(1),
      contentType: "image/png",
      cacheControl: "no-cache",
    });
    expect(sent.map(({ headers }) => [headers["if-none-match"], headers["cache-control"]])).toEqual(
      [
        ["*", "no-cache"],
        ["*", "no-cache"],
      ],
    );
  }),
);

const denied = () =>
  new Response(
    `<Error><Code>AccessDenied</Code><Message>No access to /avatars/${key}</Message><Resource>/avatars/${key}</Resource></Error>`,
    { status: 403, headers: { "content-type": "application/xml" } },
  );

const unknown = () =>
  new Response(`<Error><Code>Haunted</Code><Message>${key}</Message></Error>`, {
    status: 418,
    headers: { "content-type": "application/xml" },
  });

// Fails as the fetch client does when nothing listens at the address.
const refusing = Layer.succeed(FetchHttpClient.Fetch, (input) =>
  Promise.reject(
    new TypeError("fetch failed", {
      cause: Object.assign(
        new Error(
          `connect ECONNREFUSED ${input instanceof Request ? input.url : input.toString()}`,
        ),
        {
          code: "ECONNREFUSED",
        },
      ),
    }),
  ),
);

const failures = [
  {
    failure: "an error status",
    layer: stub(denied).layer,
    reason: "AccessDenied",
    answered: {},
  },
  {
    failure: "a status it does not know",
    layer: stub(unknown).layer,
    reason: "UnknownAwsError: Haunted",
    answered: { status: 418 },
  },
  {
    failure: "an unreachable endpoint",
    layer: FetchHttpClient.layer.pipe(Layer.provide(refusing)),
    reason: "HttpClientError: TransportError: TypeError: ECONNREFUSED",
    answered: {},
  },
];

for (const { failure, layer, reason, answered } of failures)
  it.live(`names ${failure} without the key or URL in errors and spans`, () =>
    Effect.gen(function* () {
      const { spans, tracer, text } = recording();

      const errors = yield* Effect.gen(function* () {
        const bucket = yield* Private;
        const { head: _, ...withBody } = operations(bucket);

        return yield* Effect.forEach(Object.values(withBody), Effect.flip);
      }).pipe(
        Effect.provide(
          S3Assets.layer(Private, { bucket: "avatars", addressing: "path" }).pipe(
            Layer.provide([
              layer,
              credentials,
              Endpoint.of("http://storage.test"),
              Layer.succeed(Retry.Retry, { while: () => false }),
            ]),
          ),
        ),
        Effect.provideService(Tracer.Tracer, tracer),
      );

      const named = ["put", "create", "get", "delete"];

      expect(errors).toMatchObject(
        named.map((operation) => ({ operation, bucket: "private", ...answered })),
      );

      for (const error of errors) {
        expect(error.message).toContain(reason);

        for (const secretText of ["ada", "storage.test", "http://"])
          expect(printed(error)).not.toContain(secretText);
      }

      // Each call is one span, with its failure and without the client's own spans.
      expect(spans.map((span) => span.name)).toEqual(named.map((name) => `AssetBucket.${name}`));
      expect(text()).toContain(reason);

      for (const secretText of ["ada", "storage.test", "http://"])
        expect(text()).not.toContain(secretText);
    }),
  );

it.live("names a failure while a body is read without the key or URL", () =>
  Effect.gen(function* () {
    const { tracer, text } = recording();

    // Ends after the headers, as a dropped connection does.
    const dropped = Layer.succeed(
      HttpClient.HttpClient,
      HttpClient.make((request) =>
        Effect.succeed(
          HttpClientResponse.fromWeb(
            request,
            new Response(
              new ReadableStream({
                start: (controller) => {
                  controller.error(new TypeError(`terminated ${request.url}`));
                },
              }),
            ),
          ),
        ),
      ),
    );

    const error = yield* Effect.gen(function* () {
      const bucket = yield* Private;
      const object = yield* bucket.get(key);

      return yield* Effect.flip(Stream.runDrain(Option.getOrThrow(object).body));
    }).pipe(
      Effect.provide(
        S3Assets.layer(Private, { bucket: "avatars", addressing: "path" }).pipe(
          Layer.provide([dropped, credentials, Endpoint.of("http://storage.test")]),
        ),
      ),
      Effect.provideService(Tracer.Tracer, tracer),
    );

    expect(error).toMatchObject({
      operation: "get",
      reason: "HttpClientError: DecodeError: TypeError",
    });
    expect(printed(error) + text()).not.toMatch(/ada|storage\.test/u);
  }),
);
