import type * as AssetBucket from "../AssetBucket.ts";

import * as ByteSize from "effect/ByteSize";
import * as Clock from "effect/Clock";
import * as Data from "effect/Data";
import * as DateTime from "effect/DateTime";
import * as Duration from "effect/Duration";
import * as Effect from "effect/Effect";
import * as HttpRouter from "effect/http/HttpRouter";
import * as HttpServerRespondable from "effect/http/HttpServerRespondable";
import * as HttpServerResponse from "effect/http/HttpServerResponse";
import * as Layer from "effect/Layer";
import * as Option from "effect/Option";
import * as Redacted from "effect/Redacted";

import * as AssetSigning from "../AssetSigning.ts";
import { exactly } from "../internal/bytes.ts";
import { mount, redacted, respond, target, unserved } from "../internal/http.ts";
import { objectUrl, parseBase } from "../internal/url.ts";

export interface Options {
  /**
   * Where `routes` are mounted, such as `/storage/private` or
   * `http://localhost:3000/storage/private`. Signed URLs start with it,
   * without the slashes it ends with. It is an `http` or `https` URL or a path
   * that starts with one slash, without credentials, a query, a fragment and
   * empty, `.` or `..` segments. `routes` also need its path to be made of
   * letters, digits and `- . _ ~`.
   */
  readonly baseUrl: string;
  /** Signs URLs. Changing it invalidates URLs already handed out. Not empty. */
  readonly secret: Redacted.Redacted<string>;
}

interface Signed {
  readonly method: "PUT" | "GET";
  readonly key: string;
  readonly expires: number;
  readonly contentType?: string | undefined;
  readonly contentLength?: string | undefined;
  /** `*` on uploads: they create an object and never replace one. */
  readonly ifNoneMatch?: string | undefined;
  readonly cacheControl?: string | undefined;
}

const hex = (bytes: ArrayBuffer) =>
  Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");

const fromHex = (value: string): Uint8Array<ArrayBuffer> | undefined => {
  if (value.length === 0 || value.length % 2 !== 0 || !/^[\da-f]+$/iu.test(value)) return undefined;

  const bytes = new Uint8Array(value.length / 2);

  for (let index = 0; index < bytes.length; index++)
    bytes[index] = Number.parseInt(value.slice(index * 2, index * 2 + 2), 16);

  return bytes;
};

const importKey = (secret: Redacted.Redacted<string>) =>
  crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(Redacted.value(secret)),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"],
  );

const messageOf = (signed: Signed) =>
  new TextEncoder().encode(
    [
      signed.method,
      signed.key,
      signed.expires,
      signed.contentType ?? "",
      signed.contentLength ?? "",
      signed.ifNoneMatch ?? "",
      signed.cacheControl ?? "",
    ].join("\n"),
  );

// The signature covers everything a client must not change.
const sign = (secret: Redacted.Redacted<string>, signed: Signed) =>
  Effect.promise(async () =>
    hex(await crypto.subtle.sign("HMAC", await importKey(secret), messageOf(signed))),
  );

const verifySignature = (secret: Redacted.Redacted<string>, signed: Signed, signature: string) =>
  Effect.promise(async () => {
    const bytes = fromHex(signature);

    if (bytes === undefined) return false;

    return crypto.subtle.verify("HMAC", await importKey(secret), bytes, messageOf(signed));
  });

/**
 * Refuses an empty secret, such as one from a variable that is not set.
 * Runtimes that take one would sign with a key that everyone knows.
 */
const requireSecret = ({ secret }: Options) => {
  if (Redacted.value(secret) === "") throw new Error("The secret of signing/local is empty");
};

/**
 * Signs URLs for a bucket with an HMAC, for development, tests or a single
 * self-hosted server. `routes` verifies them, so storage needs no signing.
 */
export const layer = <Self, Id extends string>(
  bucket: AssetBucket.Tag<Self, Id>,
  options: Options,
): Layer.Layer<AssetSigning.SigningOf<Self>> => {
  requireSecret(options);

  const { origin, path } = parseBase(options.baseUrl);

  const request = (signed: Omit<Signed, "expires">, expiresIn: Duration.Duration) =>
    Effect.gen(function* () {
      const url = yield* Effect.fromResult(objectUrl(`${origin}${path}`, signed.key));
      const now = yield* Clock.currentTimeMillis;
      const expires = Math.ceil((now + Duration.toMillis(expiresIn)) / 1000);
      const signature = yield* sign(options.secret, { ...signed, expires });
      const query = new URLSearchParams({ expires: String(expires), signature });
      const headers: Record<string, string> = {};

      if (signed.contentType !== undefined) headers["content-type"] = signed.contentType;

      if (signed.ifNoneMatch !== undefined) headers["if-none-match"] = signed.ifNoneMatch;

      if (signed.cacheControl !== undefined) headers["cache-control"] = signed.cacheControl;

      return {
        method: signed.method,
        url: `${url}?${query.toString()}`,
        headers,
        expiresAt: DateTime.makeUnsafe(expires * 1000),
      };
    });

  return Layer.succeed(
    AssetSigning.of(bucket),
    AssetSigning.make(bucket, {
      signPut: ({ key, contentType, contentLength, cacheControl, expiresIn }) =>
        request(
          {
            method: "PUT",
            key,
            contentType,
            contentLength: String(contentLength),
            ifNoneMatch: "*",
            cacheControl,
          },
          expiresIn,
        ),
      signGet: ({ key, expiresIn }) => request({ method: "GET", key }, expiresIn),
    }),
  );
};

const refused = HttpServerResponse.text("Forbidden", { status: 403 });

const exists = HttpServerResponse.text("Precondition Failed", { status: 412 });

const conflicted = HttpServerResponse.text("Conflict", { status: 409 });

const mismatched = HttpServerResponse.text("Content-Length does not match the body", {
  status: 400,
});

class LengthMismatch extends Data.TaggedError("LengthMismatch") {}

/**
 * Accepts signed uploads and serves signed downloads of a bucket under
 * `baseUrl`. Refuses a request that differs from what was signed: another
 * method, key, content type, length or cache control, or one sent after it
 * expires. An upload to a key that already holds an object is refused with
 * 412, also when another upload to it finishes first, and with 409 where the
 * bucket fails with `WriteConflict`. The HTTP logger and
 * tracer record these requests without their key.
 */
export const routes = <Self, Id extends string>(
  bucket: AssetBucket.Tag<Self, Id>,
  options: Options,
) => {
  requireSecret(options);

  const { prefix, path } = mount(options.baseUrl);

  const verify = (query: URLSearchParams, signed: Omit<Signed, "expires">) =>
    Effect.gen(function* () {
      const expires = Number(query.get("expires"));
      const signature = query.get("signature") ?? "";
      const now = yield* Clock.currentTimeMillis;

      return (
        now <= expires * 1000 &&
        (yield* verifySignature(options.secret, { ...signed, expires }, signature))
      );
    });

  const upload = Effect.gen(function* () {
    const { request, key, query } = yield* target(prefix);
    const contentType = request.headers["content-type"];
    const contentLength = request.headers["content-length"];
    const ifNoneMatch = request.headers["if-none-match"];
    const cacheControl = request.headers["cache-control"];

    // The signed length is required, so the body's is checked against it.
    const length = Option.flatMap(Option.fromUndefinedOr(contentLength), (header) =>
      ByteSize.fromInput(Number(header)),
    );

    const allowed =
      Option.isSome(key) &&
      Option.isSome(length) &&
      (yield* verify(query, {
        method: "PUT",
        key: key.value,
        contentType,
        contentLength,
        ifNoneMatch,
        cacheControl,
      }));

    if (!allowed || Option.isNone(key) || Option.isNone(length)) return refused;

    const store = yield* bucket;

    // Node ends a body at its Content-Length; other servers may pass on what
    // was sent, so its length is checked before the bucket stores it.
    const body = exactly(length.value, () => new LengthMismatch())(request.stream);

    // A signed upload writes once, as S3 answers `If-None-Match: *`.
    return yield* store
      .create({
        key: key.value,
        contentType: contentType ?? "",
        cacheControl,
        body,
        contentLength: length.value,
      })
      .pipe(
        Effect.as(HttpServerResponse.empty({ status: 200 })),
        Effect.catchTags({
          AssetObjectExists: () => Effect.succeed(exists),
          AssetWriteConflict: () => Effect.succeed(conflicted),
          LengthMismatch: () => Effect.succeed(mismatched),
          // The body could not be read. The error holds the request, and so
          // the key, so it is answered here instead of failing the route.
          HttpServerError: HttpServerRespondable.toResponse,
        }),
      );
  }).pipe(Effect.orDie);

  const download = Effect.gen(function* () {
    const { request, key, query } = yield* target(prefix);

    // The router takes a HEAD request to this route too, which was not signed.
    const allowed =
      request.method === "GET" &&
      Option.isSome(key) &&
      (yield* verify(query, { method: "GET", key: key.value }));

    if (!allowed || Option.isNone(key)) return refused;

    return yield* respond(yield* bucket, request, key.value);
  }).pipe(Effect.orDie);

  return Layer.mergeAll(
    HttpRouter.add("PUT", path, upload, redacted),
    HttpRouter.add("GET", path, download, redacted),
    unserved(path, ["DELETE", "OPTIONS", "PATCH", "POST", "QUERY", "TRACE"]),
  );
};
