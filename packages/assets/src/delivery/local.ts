import type * as AssetBucket from "../AssetBucket.ts";

import * as Effect from "effect/Effect";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";

import { mount, redacted, respond, target, unserved } from "../internal/http.ts";

export interface Options {
  /**
   * Where `routes` are mounted, such as `/cdn/public` or
   * `http://localhost:3000/cdn/public`, with a path made of letters, digits
   * and `- . _ ~`. Give `AssetDelivery.layer` the same
   * base URL, so the public URLs it makes reach the routes.
   */
  readonly baseUrl: string;
}

/**
 * Serves every object of a bucket under `baseUrl` without a signature, as a
 * CDN serves a public bucket, for development and tests. Objects are served
 * with the cache control stored with them, as R2 and S3 serve it.
 */
export const routes = <Self, Id extends string>(
  bucket: AssetBucket.Tag<Self, Id>,
  options: Options,
) => {
  const { prefix, path } = mount(options.baseUrl);

  const download = Effect.gen(function* () {
    const { request, key } = yield* target(prefix);
    const store = yield* bucket;

    return yield* Option.match(key, {
      onNone: () => Effect.succeed(HttpServerResponse.empty({ status: 404 })),
      onSome: (value) => respond(store, request, value),
    });
  }).pipe(Effect.orDie);

  return Layer.mergeAll(
    HttpRouter.add("GET", path, download, redacted),
    unserved(path, ["DELETE", "OPTIONS", "PATCH", "POST", "PUT", "QUERY", "TRACE"]),
  );
};
