// By module: the package index also loads modules needing optional peers, such as redis.
import * as NodeHttpServer from "@effect/platform-node/NodeHttpServer";
import { it } from "@effect/vitest";
import { Context, Effect, Layer, Logger, Stream, Tracer } from "effect";
import { HttpClient, HttpClientRequest, HttpRouter } from "effect/http";
import { expect } from "vitest";

import * as Asset from "../src/Asset.ts";
import * as AssetBucket from "../src/AssetBucket.ts";
import * as AssetDelivery from "../src/AssetDelivery.ts";
import * as DeliveryLocal from "../src/delivery/local.ts";
import { UnaddressableKey } from "../src/internal/url.ts";
import * as Memory from "../src/memory.ts";
import { recording, traced } from "./observe.ts";

class Public extends AssetBucket.Service<Public>()("public") {}

const Avatar = Asset.make("avatar", { bucket: Public, contentTypes: ["image/png"], maxSize: 4 });

const options = { baseUrl: "/cdn/public" };

const server = HttpRouter.serve(DeliveryLocal.routes(Public, options), {
  disableLogger: true,
}).pipe(
  Layer.provideMerge(AssetDelivery.layer(Public, options)),
  Layer.provideMerge(Memory.layer(Public)),
  Layer.provideMerge(NodeHttpServer.layerTest),
);

const key = Asset.Key.make("users/ada.png");

it.effect("serves public URLs without a signature, marked so browsers render them inertly", () =>
  Effect.gen(function* () {
    yield* Avatar.put(key, Stream.make(new Uint8Array([1, 2])), { contentType: "image/png" });

    const url = yield* AssetDelivery.url(Avatar, key);

    expect(url).toBe("/cdn/public/avatar/users/ada.png");

    const response = yield* HttpClient.execute(HttpClientRequest.get(url));

    expect(response.status).toBe(200);
    expect(response.headers).toMatchObject({
      "content-type": "image/png",
      "content-length": "2",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; sandbox",
    });
    expect(new Uint8Array(yield* response.arrayBuffer)).toEqual(new Uint8Array([1, 2]));
  }).pipe(Effect.provide(server)),
);

it.effect("makes URLs that reach the routes under a base with slashes at the end", () =>
  Effect.gen(function* () {
    for (const baseUrl of ["/", "/cdn/public/", "http://localhost/cdn/"]) {
      const { handler, dispose } = HttpRouter.toWebHandler(
        DeliveryLocal.routes(Public, { baseUrl }),
        { disableLogger: true },
      );

      yield* Effect.addFinalizer(() => Effect.promise(dispose));

      const context = yield* Effect.context<Public>();

      const url = yield* AssetDelivery.url(Avatar, key).pipe(
        Effect.provide(AssetDelivery.layer(Public, { baseUrl })),
      );

      const status = (path: string) =>
        Effect.map(
          Effect.promise(() => handler(new Request(`http://localhost${path}`), context)),
          (response) => response.status,
        );

      const { pathname } = new URL(url, "http://localhost");

      expect(yield* status(pathname)).toBe(200);
      // The router ignores doubled slashes and serves the bare base. Neither names the object.
      expect(yield* status(`/${pathname}`)).toBe(404);
      expect(yield* status(pathname.replace(/avatar.*/u, ""))).toBe(404);
      expect(yield* status("//")).toBe(404);
    }
  }).pipe(
    // A store such as S3 fails for a key that names the whole bucket.
    Effect.updateService(Public, (store) => ({
      ...store,
      get: (name) => (name === "" ? Effect.die(new Error("no key")) : store.get(name)),
    })),
    Effect.provide(
      Layer.effectDiscard(
        Avatar.put(key, Stream.make(new Uint8Array([1])), { contentType: "image/png" }),
      ).pipe(Layer.provideMerge(Memory.layer(Public))),
    ),
    Effect.scoped,
  ),
);

it.effect("keeps the origin and path of a CDN, and refuses a base no key can follow", () =>
  Effect.gen(function* () {
    const bases = {
      "https://cdn.example.com": "https://cdn.example.com",
      "https://cdn.example.com:8443/my files//": "https://cdn.example.com:8443/my%20files",
      "//cdn.example.com/a/": "//cdn.example.com/a",
    };

    for (const [baseUrl, expected] of Object.entries(bases)) {
      const url = yield* AssetDelivery.url(Avatar, key).pipe(
        Effect.provide(AssetDelivery.layer(Public, { baseUrl })),
      );

      expect(url).toBe(`${expected}/avatar/users/ada.png`);
    }

    expect(() =>
      AssetDelivery.layer(Public, { baseUrl: "https://cdn.example.com/?token=1" }),
    ).toThrow("baseUrl");
  }),
);

it.effect("makes no URL for a key that clients would resolve to another path", () =>
  Effect.gen(function* () {
    const { url } = yield* AssetDelivery.of(Public);

    for (const other of ["", "..", "../private/ada.png", "a/./b", "a/../../b"])
      expect(() => url(other), other).toThrow(UnaddressableKey);

    expect(url("a//..b/ü?#")).toBe("https://cdn.example.com/a//..b/%C3%BC%3F%23");
  }).pipe(Effect.provide(AssetDelivery.layer(Public, { baseUrl: "https://cdn.example.com" }))),
);

// Nothing reads or closes the body of an answer to `HEAD`.
it.live("opens no body for a HEAD request", () =>
  Effect.gen(function* () {
    const { handler, dispose } = HttpRouter.toWebHandler(DeliveryLocal.routes(Public, options), {
      disableLogger: true,
    });

    yield* Effect.addFinalizer(() => Effect.promise(dispose));

    yield* Avatar.put(key, Stream.make(new Uint8Array([1, 2])), { contentType: "image/png" });

    const store = yield* Public;
    const opened: Array<string> = [];

    const observed = Context.make(Public, {
      ...store,
      get: (name) => {
        opened.push(name);

        return store.get(name);
      },
    });

    const request = (method: string, name: string) =>
      Effect.promise(() =>
        handler(new Request(`http://localhost/cdn/public/avatar/${name}`, { method }), observed),
      );

    const [got, asked, missing] = [
      yield* request("GET", key),
      yield* request("HEAD", key),
      yield* request("HEAD", "missing.png"),
    ];

    expect([got.status, asked.status, missing.status]).toEqual([200, 200, 404]);
    expect([...asked.headers]).toEqual([...got.headers]);
    expect((yield* Effect.promise(() => asked.arrayBuffer())).byteLength).toBe(0);
    expect(opened).toEqual([`avatar/${key}`]);
  }).pipe(Effect.scoped, Effect.provide(Memory.layer(Public))),
);

it.effect("answers 404 for missing objects and refuses uploads", () =>
  Effect.gen(function* () {
    const url = yield* AssetDelivery.url(Avatar, key);

    const missing = yield* HttpClient.execute(HttpClientRequest.get(url));

    const upload = yield* HttpClient.execute(
      HttpClientRequest.put(url).pipe(
        HttpClientRequest.bodyUint8Array(new Uint8Array([1]), "image/png"),
      ),
    );

    expect(missing.status).toBe(404);
    expect(upload.status).toBe(404);
  }).pipe(Effect.provide(server)),
);

it.effect("keeps keys out of the HTTP log and trace", () => {
  const { spans, tracer, text } = recording();
  const lines: Array<string> = [];

  const observed = HttpRouter.serve(DeliveryLocal.routes(Public, options)).pipe(
    Layer.provide([
      Logger.layer([Logger.map(Logger.formatJson, (line) => lines.push(line))]),
      Layer.succeed(Tracer.Tracer, tracer),
    ]),
    Layer.provideMerge(AssetDelivery.layer(Public, options)),
    Layer.provideMerge(Memory.layer(Public)),
    Layer.provideMerge(NodeHttpServer.layerTest),
  );

  return Effect.gen(function* () {
    const url = yield* AssetDelivery.url(Avatar, key);

    const status = (method: "GET" | "PUT" | "DELETE") =>
      Effect.map(
        HttpClient.execute(HttpClientRequest.make(method)(url)),
        (response) => response.status,
      );

    const missing = yield* status("GET");

    yield* Avatar.put(key, Stream.make(new Uint8Array([1])), { contentType: "image/png" });

    const statuses = [
      missing,
      yield* status("GET"),
      yield* status("PUT"),
      yield* status("DELETE"),
      yield* traced(url),
    ];

    expect(statuses).toEqual([404, 200, 404, 404, 404]);
    expect(lines.filter((line) => line.includes("http.url"))).toHaveLength(statuses.length);
    expect(spans.filter((span) => span.kind === "server")).toHaveLength(statuses.length);

    for (const recorded of [lines.join("\n"), text()]) {
      expect(recorded).toContain("/cdn/public/REDACTED");
      expect(recorded).not.toContain("ada");
    }
  }).pipe(Effect.provide(observed));
});
