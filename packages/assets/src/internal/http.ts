import type * as AssetBucket from "../AssetBucket.ts";

import * as Effect from "effect/Effect";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServerRequest from "effect/http/HttpServerRequest";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Option from "effect/Option";

/** The routes' prefix and wildcard path under a base URL, absolute or not. */
export const mount = (baseUrl: string) => {
  const prefix = new URL(baseUrl, "http://localhost").pathname.replace(/\/$/u, "");

  return { prefix, path: `/${prefix.slice(1)}/*` as const };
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

/** The current request's key under the prefix, and its query; no key for a malformed path. */
export const target = (prefix: string) =>
  Effect.map(HttpServerRequest.HttpServerRequest, (request) => {
    const url = new URL(request.url, "http://localhost");

    const key = Option.liftThrowable(() =>
      url.pathname
        .slice(prefix.length + 1)
        .split("/")
        .map(decodeURIComponent)
        .join("/"),
    )();

    return { request, key, query: url.searchParams };
  });

// Objects are served from the app's origin in development. Even a file a
// browser would read as something else must not be sniffed or run.
const inert = {
  "x-content-type-options": "nosniff",
  "content-security-policy": "default-src 'none'; sandbox",
};

/** Serves a stored object with its type, length and cache control, or 404. */
export const respond = (bucket: AssetBucket.Bucket, key: string) =>
  Effect.map(
    bucket.get(key),
    Option.match({
      onNone: () => HttpServerResponse.empty({ status: 404 }),
      onSome: ({ info, body }) => {
        const response = HttpServerResponse.stream(body, {
          contentType: info.contentType,
          contentLength: Number(info.size),
          headers: inert,
        });

        return info.cacheControl === undefined
          ? response
          : HttpServerResponse.setHeader(response, "cache-control", info.cacheControl);
      },
    }),
  );
