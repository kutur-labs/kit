import * as Credentials from "@distilled.cloud/aws/Credentials";
import * as Endpoint from "@distilled.cloud/aws/Endpoint";
import * as NodeFileSystem from "@effect/platform-node/NodeFileSystem";
import * as NodePath from "@effect/platform-node/NodePath";
import { it } from "@effect/vitest";
import { ByteSize, Duration, Effect, FileSystem, Layer, Redacted, Stream } from "effect";
import { HttpClient, HttpClientResponse } from "effect/http";
import { expect, it as test } from "vitest";

import * as Asset from "../src/Asset.ts";
import * as AssetBucket from "../src/AssetBucket.ts";
import * as AssetDelivery from "../src/AssetDelivery.ts";
import * as AssetSigning from "../src/AssetSigning.ts";
import * as DeliveryLocal from "../src/delivery/local.ts";
import * as Filesystem from "../src/filesystem.ts";
import { UnaddressableKey } from "../src/internal/url.ts";
import * as Memory from "../src/memory.ts";
import * as S3Assets from "../src/s3.ts";
import * as SigningLocal from "../src/signing/local.ts";

class Private extends AssetBucket.Service<Private>()("private") {}

const credentials = Credentials.fromCredentials(
  { accessKeyId: Redacted.make("key id"), secretAccessKey: Redacted.make("secret") },
  "eu-central-1",
);

const secret = Redacted.make("development secret");

const expiresIn = Duration.minutes(1);

/** Keys that look like a host, a URL or an encoded path, and are none. */
const keys = [
  "elsewhere.test/foo",
  "@elsewhere.test/foo",
  "http:",
  "%2F%2Felsewhere.test",
  "%2e%2e/foo",
  "\\elsewhere.test\\foo",
  "...",
  ".hidden/..b",
  "a b/ü?#&;=+",
  "a\nb\t\u0000",
  "é".repeat(512),
];

/** Keys no address can hold: they name another path, another host or no object. */
const refusedKeys = [
  "",
  "/",
  "/elsewhere.test/foo",
  "//elsewhere.test/foo",
  "a//b",
  "a/",
  ".",
  "..",
  "../other/ada",
  "a/./b",
  "a/../../b",
  // Half of a surrogate pair, and more than 1024 bytes in fewer characters.
  "\ud800",
  "é".repeat(513),
];

/** What a browser on the app's own page requests for a URL: the origin and the decoded path. */
const requested = (url: string) => {
  const { origin, pathname } = new URL(url, "https://app.test/page/of/the/app");

  return `${origin}${decodeURIComponent(pathname)}`;
};

const signed = (key: string) =>
  Effect.flatMap(AssetSigning.of(Private), (signing) =>
    Effect.all([
      signing.signGet({ key, expiresIn }),
      signing.signPut({
        key,
        contentType: "image/png",
        contentLength: ByteSize.bytes(1),
        cacheControl: "no-cache",
        expiresIn,
      }),
    ]),
  );

const urlsOf = (requests: ReadonlyArray<AssetSigning.SignedRequest>) =>
  requests.map(({ url }) => requested(url));

const bases = {
  "/": "https://app.test",
  "/files": "https://app.test/files",
  "/files/": "https://app.test/files",
  "https://cdn.test": "https://cdn.test",
  "HTTPS://CDN.test:443/a///": "https://cdn.test/a",
  "http://localhost:3000/a/b": "http://localhost:3000/a/b",
  "https://cdn.test/100%25": "https://cdn.test/100%",
};

for (const [baseUrl, address] of Object.entries(bases))
  it.effect(`keeps the URL of every key under the base URL ${baseUrl}`, () =>
    Effect.gen(function* () {
      const delivery = yield* AssetDelivery.of(Private);

      for (const key of keys) {
        const under = `${address}/${key}`;

        expect(requested(delivery.url(key))).toBe(under);
        expect(urlsOf(yield* signed(key))).toEqual([under, under]);
      }
    }).pipe(
      Effect.provide([
        AssetDelivery.layer(Private, { baseUrl }),
        SigningLocal.layer(Private, { baseUrl, secret }),
      ]),
    ),
  );

for (const [addressing, address] of Object.entries({
  path: "https://storage.test/s3/avatars",
  "virtual-hosted": "https://avatars.storage.test/s3",
} as const))
  it.effect(
    `keeps the requests and URLs of every key under a bucket addressed by ${addressing}`,
    () => {
      const sent: Array<string> = [];

      const empty = { headers: { "content-length": "0" } };

      const client = Layer.succeed(
        HttpClient.HttpClient,
        HttpClient.make((request, { href }) =>
          Effect.sync(() => {
            sent.push(requested(href));

            return HttpClientResponse.fromWeb(request, new Response("", empty));
          }),
        ),
      );

      const endpoint = "https://storage.test/s3/";

      const options = {
        bucket: "avatars",
        addressing: addressing === "path" ? "path" : "virtual-hosted",
      } as const;

      return Effect.gen(function* () {
        const bucket = yield* Private;

        for (const key of keys) {
          yield* bucket.head(key);

          expect(urlsOf(yield* signed(key))).toEqual([`${address}/${key}`, `${address}/${key}`]);
        }

        expect(sent).toEqual(keys.map((key) => `${address}/${key}`));

        for (const key of refusedKeys) {
          yield* Effect.flip(bucket.head(key));
          yield* Effect.flip(bucket.put({ key, contentType: "image/png", body: Stream.empty }));
        }

        expect(sent).toHaveLength(keys.length);
      }).pipe(
        Effect.provide(
          Layer.merge(
            S3Assets.layer(Private, options),
            S3Assets.signing(Private, { ...options, endpoint }),
          ).pipe(Layer.provide([client, credentials, Endpoint.of(endpoint)])),
        ),
      );
    },
  );

const buckets = {
  memory: Memory.layer(Private),
  filesystem: Layer.unwrap(
    Effect.map(
      Effect.flatMap(FileSystem.FileSystem, (fs) => fs.makeTempDirectoryScoped()),
      (directory) => Filesystem.layer(Private, { directory }),
    ),
  ).pipe(Layer.provide([NodeFileSystem.layer, NodePath.layer])),
};

for (const [store, layer] of Object.entries(buckets))
  it.effect(`stores the same keys in ${store} as an address can hold`, () =>
    Effect.gen(function* () {
      const bucket = yield* Private;
      let read = 0;

      const input = (key: string) => ({
        key,
        contentType: "image/png",
        body: Stream.fromEffectDrain(
          Effect.sync(() => {
            read += 1;
          }),
        ),
      });

      for (const key of keys) yield* bucket.put(input(key));

      expect(read).toBe(keys.length);

      for (const key of refusedKeys)
        for (const run of [
          bucket.put(input(key)),
          bucket.create(input(key)),
          bucket.get(key),
          bucket.head(key),
          bucket.delete(key),
        ])
          expect(yield* Effect.flip(run)).toMatchObject({ reason: "UnaddressableKey" });

      expect(read).toBe(keys.length);
    }).pipe(Effect.provide(layer)),
  );

const signers = {
  local: SigningLocal.layer(Private, { baseUrl: "/", secret }),
  S3: S3Assets.signing(Private, {
    bucket: "avatars",
    addressing: "path",
    endpoint: "https://storage.test",
  }).pipe(Layer.provide(credentials)),
};

for (const [signer, layer] of Object.entries(signers))
  it.effect(`signs no URL with ${signer} for a key no address can hold`, () =>
    Effect.gen(function* () {
      for (const key of refusedKeys)
        expect(yield* Effect.flip(signed(key))).toMatchObject({
          operation: "sign",
          reason: "UnaddressableKey",
        });
    }).pipe(Effect.provide(layer)),
  );

it.effect("makes no public URL for a key no address can hold", () =>
  Effect.gen(function* () {
    const { url } = yield* AssetDelivery.of(Private);

    for (const key of refusedKeys) expect(() => url(key), key).toThrow(UnaddressableKey);
  }).pipe(Effect.provide(AssetDelivery.layer(Private, { baseUrl: "/" }))),
);

test("accepts as a key of an asset only what an address can hold", () => {
  for (const key of refusedKeys) expect(() => Asset.Key.make(key), key).toThrow();
});

test("refuses a base URL that is empty, protocol-relative or not written as it resolves", () => {
  const refused = [
    "",
    " ",
    "files",
    "./files",
    "//",
    "///",
    "//cdn.test",
    "///cdn.test/a",
    "/\\cdn.test",
    "\\\\cdn.test",
    "/\t/cdn.test",
    // Resolves to `//cdn.test`.
    "/a/..//cdn.test",
    "/a//b",
    "/a/../b",
    "/a/%2e%2E/b",
    "/a b",
    // A `%` that encodes nothing, which URLs keep as it is.
    "/%",
    "/a%2/b",
    "/%zz",
    "https://cdn.test/a%",
    "/a?b",
    "/a#b",
    "ftp://cdn.test/a",
    "data:text/plain,a",
    "http:",
    "http://",
    "http:cdn.test",
    "http:/cdn.test",
    "http:///cdn.test",
    "https://me@cdn.test",
    "https://@cdn.test",
    "https://cdn.test\n",
    "https://cdn\t.test/a",
    "https://me:secret@cdn.test",
    "https://cdn.test?a",
    "https://cdn.test/a/../b",
    "https://cdn.test\\a",
  ];

  for (const baseUrl of refused)
    for (const make of [
      () => AssetDelivery.layer(Private, { baseUrl }),
      () => DeliveryLocal.routes(Private, { baseUrl }),
      () => SigningLocal.layer(Private, { baseUrl, secret }),
      () => SigningLocal.routes(Private, { baseUrl, secret }),
    ])
      expect(make, baseUrl).toThrow("baseUrl");
});

test("refuses an empty secret, directory or cache control when it is configured", () => {
  const empty = Redacted.make("");

  expect(() => SigningLocal.layer(Private, { baseUrl: "/", secret: empty })).toThrow("secret");
  expect(() => SigningLocal.routes(Private, { baseUrl: "/", secret: empty })).toThrow("secret");
  expect(() => Filesystem.layer(Private, { directory: "" })).toThrow("directory");

  const cached = (cacheControl: string) => () =>
    Asset.make("a", {
      bucket: Private,
      contentTypes: ["image/png"],
      maxSize: 1,
      cacheControl,
    });

  expect(cached("")).toThrow("cacheControl");
  expect(cached(" ")).toThrow("cacheControl");
  expect(cached("no-store")).not.toThrow();
});
