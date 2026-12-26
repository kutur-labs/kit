import type * as AssetBucket from "../AssetBucket.ts";

import * as Effect from "effect/Effect";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Option from "effect/Option";
import * as Stream from "effect/Stream";

import { contentRange, parseRange } from "./range.ts";
import { isStoredKey, parseBase } from "./url.ts";

/**
 * Where the routes of a base URL are: the prefix of their paths, and the
 * wildcard path that matches them. The router compares paths decoded and reads
 * `:` and `*` as parameters, so a prefix with other characters than these
 * would match no request.
 */
export const mount = (baseUrl: string) => {
  const { path: prefix } = parseBase(baseUrl);

  if (!/^[\w\-.~/]*$/u.test(prefix))
    throw new Error("The path of baseUrl must be made of letters, digits and - . _ ~");

  const path: HttpRouter.PathInput = prefix === "" ? "/*" : `/${prefix.slice(1)}/*`;

  return { prefix, path };
};

/**
 * Options for the routes of a mount: the HTTP logger and tracer record
 * `REDACTED` in place of the object's key.
 */
export const redacted = { redactedParams: ["*"] };

/**
 * Answers 404 to methods a mount does not serve. The router does so by
 * itself, but only a request that matches a route is recorded without its key.
 */
export const unserved = (
  path: HttpRouter.PathInput,
  methods: ReadonlyArray<"DELETE" | "OPTIONS" | "PATCH" | "POST" | "PUT" | "QUERY" | "TRACE">,
) =>
  HttpRouter.addAll(
    methods.map((method) =>
      HttpRouter.route(method, path, HttpServerResponse.empty({ status: 404 }), redacted),
    ),
  );

/**
 * The current request's key under the prefix, and its query. There is no key
 * for a path that is malformed, is not under the prefix as written, such as
 * one with doubled slashes the router ignores, or names no key a bucket has.
 */
export const target = (prefix: string) =>
  Effect.map(HttpServerRequest.HttpServerRequest, (request) => {
    // A path that starts with two slashes would be read as a host by itself.
    const url = URL.parse(
      request.url.startsWith("/") ? `http://localhost${request.url}` : request.url,
    );

    const under = `${prefix}/`;

    const key = Option.fromNullishOr(url).pipe(
      Option.filter(({ pathname }) => pathname.startsWith(under)),
      Option.flatMap(
        Option.liftThrowable(({ pathname }) =>
          pathname.slice(under.length).split("/").map(decodeURIComponent).join("/"),
        ),
      ),
      Option.filter(isStoredKey),
    );

    return { request, key, query: url?.searchParams ?? new URLSearchParams() };
  });

// Objects are served from the app's origin in development. Even a file a
// browser would read as something else must not be sniffed or run.
const inert = {
  "x-content-type-options": "nosniff",
  "content-security-policy": "default-src 'none'; sandbox",
};

const served = ({ info, range, body }: AssetBucket.StoredObject) => {
  const response = HttpServerResponse.stream(body, {
    status: range === undefined ? 200 : 206,
    contentType: info.contentType,
    contentLength: Number(range?.length ?? info.size),
    headers: { ...inert, "accept-ranges": "bytes" },
  });

  const cached =
    info.cacheControl === undefined
      ? response
      : HttpServerResponse.setHeader(response, "cache-control", info.cacheControl);

  return range === undefined
    ? cached
    : HttpServerResponse.setHeader(cached, "content-range", contentRange(range, info.size));
};

/**
 * Serves a stored object with its type, length and cache control, or 404, and
 * the part a `Range` header asks for. A `HEAD` request opens no body, as no
 * server reads or closes it.
 */
export const respond = (
  bucket: AssetBucket.Bucket,
  { method, headers }: HttpServerRequest.HttpServerRequest,
  key: string,
) => {
  // `If-Range` compares an object with one the client has a part of. Objects
  // have nothing here to compare, so the client gets the whole.
  const range = headers["if-range"] === undefined ? parseRange(headers["range"]) : undefined;

  const object =
    method === "HEAD"
      ? Effect.map(
          bucket.head(key),
          Option.map((info): AssetBucket.StoredObject => ({ info, body: Stream.empty })),
        )
      : bucket.get(key, { range });

  return object.pipe(
    Effect.map(
      Option.match({
        onNone: () => HttpServerResponse.empty({ status: 404 }),
        onSome: served,
      }),
    ),
    Effect.catchTag("AssetRangeNotSatisfiable", ({ size }) =>
      Effect.succeed(
        HttpServerResponse.empty({ status: 416, headers: { "content-range": `bytes */${size}` } }),
      ),
    ),
  );
};
