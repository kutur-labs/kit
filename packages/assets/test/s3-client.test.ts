import * as Credentials from "@distilled.cloud/aws/Credentials";
import * as Endpoint from "@distilled.cloud/aws/Endpoint";
import * as Region from "@distilled.cloud/aws/Region";
import * as Retry from "@distilled.cloud/aws/Retry";
import * as Signer from "@distilled.cloud/aws/Signer";
import { it } from "@effect/vitest";
import {
  ByteSize,
  Context,
  Duration,
  Effect,
  Layer,
  Option,
  Redacted,
  Result,
  Stream,
  Tracer,
} from "effect";
import { FetchHttpClient, HttpClient, HttpClientResponse } from "effect/http";
import { expect, it as test } from "vitest";

import * as AssetBucket from "../src/AssetBucket.ts";
import * as AssetSigning from "../src/AssetSigning.ts";
import { addressOf, readdress, UnexpectedUrl } from "../src/internal/addressing.ts";
import * as S3Assets from "../src/s3.ts";
import { printed, recording } from "./observe.ts";
import { isSigned, scopeOf } from "./sigv4.ts";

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
const stub = (
  respond: (method: string) => Response = () =>
    new Response("", { headers: { "content-length": "0" } }),
) => {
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
const operations = (bucket: AssetBucket.Bucket, name = key) => {
  const input = { key: name, contentType: "image/png", body: Stream.make(new Uint8Array([1])) };

  return {
    put: Effect.asVoid(bucket.put(input)),
    create: Effect.asVoid(bucket.create(input)),
    get: Effect.asVoid(bucket.get(name)),
    head: Effect.asVoid(bucket.head(name)),
    delete: bucket.delete(name),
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
    store: "AWS, under an endpoint that is not set",
    addressing: "path",
    // As `Endpoint.fromEnv` is without `AWS_ENDPOINT_URL`.
    endpoint: Layer.succeed(Endpoint.Endpoint, Effect.undefined),
    url: `https://s3.eu-central-1.amazonaws.com/avatars/${key}`,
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

const awsHost = "s3.eu-central-1.amazonaws.com";

// Where a bucket is for each style, or why it is nowhere. The S3 client and
// signed URLs must agree. `aws` is without an `Endpoint` for the client.
const addresses = [
  // Names that are also part of the AWS host.
  { bucket: "s3", style: "path", at: "aws", expected: `https://${awsHost}/s3` },
  { bucket: "s3", style: "virtual-hosted", at: "aws", expected: `https://s3.${awsHost}` },
  {
    bucket: "s3.eu-central-1",
    style: "path",
    at: "aws",
    expected: `https://${awsHost}/s3.eu-central-1`,
  },
  // No wildcard certificate covers a name with a dot.
  {
    bucket: "s3.eu-central-1",
    style: "virtual-hosted",
    at: "aws",
    expected: "UnaddressableBucket",
  },
  {
    bucket: "logs.example",
    style: "virtual-hosted",
    at: "https://storage.test",
    expected: "UnaddressableBucket",
  },
  {
    bucket: "logs.example",
    style: "virtual-hosted",
    at: "http://storage.test",
    expected: "http://logs.example.storage.test",
  },
  // Names of older buckets, which only a path can hold.
  { bucket: "My_Bucket", style: "path", at: "aws", expected: `https://${awsHost}/My_Bucket` },
  { bucket: "my_bucket", style: "virtual-hosted", at: "aws", expected: "UnaddressableBucket" },
  {
    bucket: "MyBucket",
    style: "virtual-hosted",
    at: "https://storage.test",
    expected: "UnaddressableBucket",
  },
  // Names that would address something else.
  {
    bucket: "elsewhere.test/",
    style: "virtual-hosted",
    at: "aws",
    expected: "UnaddressableBucket",
  },
  {
    bucket: "elsewhere.test/",
    style: "virtual-hosted",
    at: "http://storage.test",
    expected: "UnaddressableBucket",
  },
  { bucket: "other/avatars", style: "path", at: "aws", expected: "UnaddressableBucket" },
  { bucket: "..", style: "path", at: "http://storage.test/a", expected: "UnaddressableBucket" },
  { bucket: "", style: "path", at: "http://storage.test", expected: "UnaddressableBucket" },
  {
    bucket: "avatars",
    style: "virtual-hosted",
    at: "http://127.0.0.1:9000",
    expected: "UnaddressableBucket",
  },
  // Endpoints with a path, a default port and slashes at the end.
  {
    bucket: "avatars",
    style: "path",
    at: "https://storage.test:443/s3//",
    expected: "https://storage.test/s3/avatars",
  },
  {
    bucket: "avatars",
    style: "virtual-hosted",
    at: "HTTPS://Storage.test/s3/",
    expected: "https://avatars.storage.test/s3",
  },
  {
    bucket: "avatars",
    style: "path",
    at: "https://storage.test/100%25",
    expected: "https://storage.test/100%/avatars",
  },
  // Endpoints nothing can be added to. An empty one is a mistake, not AWS.
  { bucket: "avatars", style: "path", at: "", expected: "InvalidEndpoint" },
  { bucket: "avatars", style: "virtual-hosted", at: "", expected: "InvalidEndpoint" },
  { bucket: "avatars", style: "path", at: "/storage", expected: "InvalidEndpoint" },
  { bucket: "avatars", style: "path", at: "//storage.test", expected: "InvalidEndpoint" },
  { bucket: "avatars", style: "path", at: "ftp://storage.test", expected: "InvalidEndpoint" },
  { bucket: "avatars", style: "path", at: "http:storage.test", expected: "InvalidEndpoint" },
  {
    bucket: "avatars",
    style: "path",
    at: "https://storage.test/a/..",
    expected: "InvalidEndpoint",
  },
  {
    bucket: "avatars",
    style: "path",
    at: "https://storage.test/?token=1",
    expected: "InvalidEndpoint",
  },
  { bucket: "avatars", style: "path", at: "https://storage.test/%", expected: "InvalidEndpoint" },
  { bucket: "avatars", style: "path", at: "https://storage.test/%zz", expected: "InvalidEndpoint" },
  { bucket: "avatars", style: "path", at: "https://me@storage.test", expected: "InvalidEndpoint" },
  { bucket: "avatars", style: "path", at: "storage.test:9000", expected: "InvalidEndpoint" },
  { bucket: "avatars", style: "path", at: "localhost", expected: "InvalidEndpoint" },
] as const;

it.effect("addresses a bucket the same for the client and signed URLs, or refuses it", () =>
  Effect.gen(function* () {
    const results = yield* Effect.forEach(addresses, ({ bucket, style: addressing, at }) =>
      Effect.gen(function* () {
        const { sent, layer } = stub();
        const options = { bucket, addressing };

        const { requested, signed } = yield* Effect.gen(function* () {
          const store = yield* Private;
          const signing = yield* AssetSigning.of(Private);

          return {
            requested: yield* Effect.result(store.delete(key)),
            signed: yield* Effect.result(signing.signGet({ key, expiresIn: Duration.minutes(1) })),
          };
        }).pipe(
          Effect.provide(
            Layer.merge(
              S3Assets.layer(Private, options),
              S3Assets.signing(Private, {
                ...options,
                endpoint: at === "aws" ? `https://${awsHost}` : at,
              }),
            ).pipe(
              Layer.provide([layer, credentials, at === "aws" ? Layer.empty : Endpoint.of(at)]),
            ),
          ),
        );

        return [
          Result.match(requested, {
            // Nothing was sent, or the address it was sent to is here too.
            onFailure: (error) => [error.reason, ...sent.map(({ url }) => target(url))].join(),
            onSuccess: () => sent.map(({ url }) => target(url)).join(),
          }),
          Result.match(signed, {
            onFailure: (error) => error.reason,
            onSuccess: ({ url }) => target(url),
          }),
        ];
      }),
    );

    expect(results).toEqual(
      addresses.map(({ expected }) =>
        expected.startsWith("http")
          ? [`${expected}/${key}`, `${expected}/${key}`]
          : [expected, expected],
      ),
    );
  }),
);

test("gives R2's endpoint for an account, and none on another host", () => {
  expect(S3Assets.r2Endpoint("0a1b")).toBe("https://0a1b.r2.cloudflarestorage.com");
  expect(S3Assets.r2Endpoint("0a1b", "eu")).toBe("https://0a1b.eu.r2.cloudflarestorage.com");

  for (const accountId of ["", "elsewhere.test/", "me@elsewhere"])
    expect(() => S3Assets.r2Endpoint(accountId)).toThrow("account id");
});

test("rewrites no URL that is not under the endpoint and bucket", () => {
  const address = Result.getOrThrow(addressOf("https://storage.test", "a", "virtual-hosted"));

  expect(Result.getOrNull(readdress(address, "https://storage.test/a/b?c"))).toBe(
    "https://a.storage.test/b?c",
  );

  for (const url of [
    "https://storage.test/ab/c",
    "https://storage.test.example/a/b",
    "https://a.storage.test/b",
  ])
    expect(Result.getFailure(readdress(address, url))).toEqual(Option.some(new UnexpectedUrl()));
});

/** A service that resolves to the next of its values each time it is read. */
const alternating = <A>(...values: readonly [A, ...ReadonlyArray<A>]) => {
  const reads = { count: 0 };

  return {
    reads,
    service: Effect.sync(() => values[reads.count++ % values.length] ?? values[0]),
  };
};

it.effect("uses one endpoint, region and set of credentials for each request", () =>
  Effect.gen(function* () {
    const { sent, layer } = stub();
    const endpoints = alternating("https://one.test", "https://another.test");
    const regions = alternating("eu-one-1", "eu-another-2");

    const identity = (name: string) =>
      Credentials.fromAwsCredentialIdentity(
        { accessKeyId: name, secretAccessKey: Redacted.make(name) },
        "us-east-1",
      );

    const identities = alternating(identity("one"), identity("another"));

    const options = { bucket: "avatars", addressing: "virtual-hosted" } as const;

    const signed = yield* Effect.gen(function* () {
      const bucket = yield* Private;
      const signing = yield* AssetSigning.of(Private);

      yield* Effect.forEach(Object.values(operations(bucket)), Effect.exit);

      const expiresIn = Duration.minutes(1);

      return [
        yield* signing.signGet({ key, expiresIn }),
        yield* signing.signGet({ key, expiresIn }),
      ];
    }).pipe(
      Effect.provide(
        Layer.merge(
          S3Assets.layer(Private, options),
          S3Assets.signing(Private, { ...options, endpoint }),
        ).pipe(
          Layer.provide([
            layer,
            Layer.succeed(Endpoint.Endpoint, endpoints.service),
            Layer.succeed(Region.Region, regions.service),
            Layer.succeed(Credentials.Credentials, identities.service),
          ]),
        ),
      ),
    );

    // Each value is read once for a request, so they stay in step.
    expect([endpoints.reads.count, regions.reads.count, identities.reads.count]).toEqual([5, 7, 7]);

    const names = [...sent, ...signed].map((_, index) => (index % 2 === 0 ? "one" : "another"));

    expect(sent.map(({ url }) => target(url))).toEqual(
      sent.map((_, index) => `https://avatars.${names[index]}.test/${key}`),
    );
    expect(
      [...sent, ...signed].map((request) => {
        const [name = "", , signedRegion] = scopeOf(request);

        return [name, signedRegion, isSigned(request, name)];
      }),
    ).toEqual(names.map((name) => [name, name === "one" ? "eu-one-1" : "eu-another-2", true]));
  }),
);

for (const { given, provided, expected } of [
  { given: "a region of its own", provided: Region.of("auto"), expected: "auto" },
  { given: "the region of the credentials", provided: Layer.empty, expected: region },
])
  it.effect(`signs requests and URLs for ${given}`, () =>
    Effect.gen(function* () {
      const { sent, layer } = stub();
      const options = { bucket: "avatars", addressing: "path" } as const;

      const signed = yield* Effect.gen(function* () {
        const bucket = yield* Private;
        const signing = yield* AssetSigning.of(Private);

        yield* bucket.delete(key);

        return yield* signing.signGet({ key, expiresIn: Duration.minutes(1) });
      }).pipe(
        Effect.provide(
          Layer.merge(
            S3Assets.layer(Private, options),
            S3Assets.signing(Private, { ...options, endpoint }),
          ).pipe(Layer.provide([layer, credentials, Endpoint.of(endpoint), provided])),
        ),
      );

      expect([...sent, signed].map((request) => scopeOf(request).slice(2))).toEqual([
        [expected, "s3", "aws4_request"],
        [expected, "s3", "aws4_request"],
      ]);
      expect([...sent, signed].every((request) => isSigned(request, secret))).toBe(true);
    }),
  );

it.effect("signs and sends nothing for a region no request can be signed for", () =>
  Effect.gen(function* () {
    const { sent, layer } = stub();
    const options = { bucket: "avatars", addressing: "path" } as const;
    const identity = { accessKeyId: Redacted.make("id"), secretAccessKey: Redacted.make(secret) };

    const layers = ["", "eu/central", "elsewhere.test/"].flatMap((name) => [
      Layer.merge(credentials, Region.of(name)),
      Credentials.fromCredentials(identity, name),
    ]);

    for (const access of layers)
      for (const at of [Layer.empty, Endpoint.of(endpoint)])
        yield* Effect.gen(function* () {
          const bucket = yield* Private;
          const signing = yield* AssetSigning.of(Private);

          for (const run of [
            bucket.delete(key),
            Effect.asVoid(signing.signGet({ key, expiresIn: Duration.minutes(1) })),
          ])
            expect(yield* Effect.flip(run)).toMatchObject({ reason: "InvalidRegion" });
        }).pipe(
          Effect.provide(
            Layer.merge(
              S3Assets.layer(Private, options),
              S3Assets.signing(Private, { ...options, endpoint }),
            ).pipe(Layer.provide([layer, access, at])),
          ),
        );

    expect(sent).toEqual([]);
  }),
);

// A `Signer` runs in another process, which can answer with anything.
it.effect("sends and returns no URL of a signer that differs in more than its query", () =>
  Effect.gen(function* () {
    for (const [from, to] of [
      ["storage.example.com", "elsewhere.test"],
      ["avatar", "other"],
      ["https://", "https://me@"],
      ["https://", "https://:secret@"],
      // One segment, and so another key.
      ["avatar/", "avatar%2F"],
      [/$/u, "#fragment"],
      [/$/u, "#"],
    ] as const) {
      const { sent, layer } = stub();
      const options = { bucket: "avatars", addressing: "path" } as const;

      const moving = Layer.succeed(Signer.Signer, {
        sign: ({ method = "GET", url }) =>
          Effect.succeed({ method, url: url.replace(from, to), headers: {} }),
      });

      yield* Effect.gen(function* () {
        const bucket = yield* Private;
        const signing = yield* AssetSigning.of(Private);

        for (const run of [
          bucket.delete(key),
          Effect.asVoid(signing.signGet({ key, expiresIn: Duration.minutes(1) })),
        ])
          expect((yield* Effect.flip(run)).reason).toMatch(/: UnexpectedUrl$/u);
      }).pipe(
        Effect.provide(
          Layer.merge(
            S3Assets.layer(Private, options),
            S3Assets.signing(Private, { ...options, endpoint }),
          ).pipe(Layer.provide([layer, credentials, Endpoint.of(endpoint), moving])),
        ),
      );

      expect(sent).toEqual([]);
    }
  }),
);

it.effect("sends and returns a URL whose path a signer encoded in another way", () =>
  Effect.gen(function* () {
    const { sent, layer } = stub();
    const options = { bucket: "avatars", addressing: "path" } as const;
    const url = `https://storage.example.com:8443/avatars/${key.replace("ada", "%61d%61")}?signed`;

    const encoding = Layer.succeed(Signer.Signer, {
      sign: ({ method = "GET" }) => Effect.succeed({ method, url, headers: {} }),
    });

    yield* Effect.gen(function* () {
      const bucket = yield* Private;
      const signing = yield* AssetSigning.of(Private);

      yield* bucket.delete(key);

      const signed = yield* signing.signGet({ key, expiresIn: Duration.minutes(1) });

      expect([signed.url, ...sent.map((request) => request.url)]).toEqual([url, url]);
    }).pipe(
      Effect.provide(
        Layer.merge(
          S3Assets.layer(Private, options),
          S3Assets.signing(Private, { ...options, endpoint }),
        ).pipe(Layer.provide([layer, credentials, Endpoint.of(endpoint), encoding])),
      ),
    );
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

// A code no S3 store documents, here the key itself.
const unknown = () =>
  new Response(`<Error><Code>ada</Code><Message>${key}</Message></Error>`, {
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
    reason: "AccessDeniedException",
    answered: {},
  },
  {
    failure: "a status it does not know",
    layer: stub(unknown).layer,
    reason: "UnknownAwsError",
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
        named.map((operation) => ({ operation, bucket: "private", reason, ...answered })),
      );

      for (const error of errors) {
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
              { headers: { "content-length": "5" } },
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
