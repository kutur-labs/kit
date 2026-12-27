import type { Options, Policy } from "@distilled.cloud/aws/Retry";
import type * as HttpClientResponse from "effect/http/HttpClientResponse";

import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as Deferred from "effect/Deferred";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientError from "effect/http/HttpClientError";
import * as Option from "effect/Option";
import * as Predicate from "effect/Predicate";

import { cancel } from "./bytes.ts";
import { parseContentRange, UnexpectedRange } from "./range.ts";

// The clients of the storages drop the status of an answer that succeeded, so
// what it makes of the other headers is checked here, where it is still known.
//
// A redirect can take an object to another host, so none is followed. The
// clients follow those they are handed, and `fetch` follows them by itself
// unless it is told not to. It is told `manual`, which every runtime takes:
// Workers refuse `error`.

/** The storage answered with a redirect. */
export class RedirectRefused extends Data.TaggedError("RedirectRefused")<{
  readonly status: number;
}> {}

/** The storage answered with a whole object, or for its info, without a `Content-Length`. */
export class SizeNotReported extends Data.TaggedError("SizeNotReported") {}

/** Why the answer to a read is not one of an object. */
export type ObjectRefusal = UnexpectedRange | SizeNotReported;

type Refusal = RedirectRefused | ObjectRefusal;

/** What decides whether an answer is handed on. `method` is that of the request. */
interface Answer {
  readonly method: string;
  /** Whether the request was for an object, whose size the answer has to say. */
  readonly isOfObject: boolean;
  readonly status: number;
  readonly contentLength: string | undefined;
  readonly contentRange: string | undefined;
}

/**
 * Why an answer is not handed on, if it is not: it is a redirect, which has no
 * `Location` where S3 names the region of a bucket, or not one of a whole
 * object, with 200, its size and no range, and the part that was asked for, with
 * 206 and the range it has. The clients take a missing size for one of 0.
 *
 * https://www.rfc-editor.org/rfc/rfc9110#section-15.3.7
 */
const refusalOf = (
  { method, isOfObject, status, contentLength, contentRange }: Answer,
  askedPart: boolean,
): Refusal | undefined => {
  if (status >= 300)
    // 304 answers a conditional read, and sends the client nowhere.
    return status < 400 && status !== 304 ? new RedirectRefused({ status }) : undefined;

  const expected =
    status === 206
      ? askedPart && Option.isSome(parseContentRange(contentRange))
      : contentRange === undefined;

  if (!expected) return new UnexpectedRange();

  const isRead = isOfObject && (method === "GET" || method === "HEAD");

  // The `Content-Range` of a part has the size of the object.
  return isRead && status !== 206 && contentLength === undefined
    ? new SizeNotReported()
    : undefined;
};

/** Fails with the refusal of an answer as a client fails for a status, if there is one. */
const accept = (
  response: HttpClientResponse.HttpClientResponse,
  isOfObject: boolean,
): Effect.Effect<void, HttpClientError.HttpClientError> => {
  const { request, status, headers } = response;

  const refusal = refusalOf(
    {
      method: request.method,
      isOfObject,
      status,
      contentLength: headers["content-length"],
      contentRange: headers["content-range"],
    },
    request.headers["range"] !== undefined,
  );

  return refusal === undefined
    ? Effect.void
    : Effect.fail(
        new HttpClientError.HttpClientError({
          reason: new HttpClientError.StatusCodeError({ request, response, cause: refusal }),
        }),
      );
};

/**
 * A client that fails with the refusal instead of handing such an answer on.
 * One that follows redirects in code of its own cannot be stopped from here.
 */
export const refusing = (
  client: HttpClient.HttpClient,
  init: RequestInit | undefined,
  isOfObject: boolean,
): HttpClient.HttpClient =>
  HttpClient.transformResponse(client, (sent) =>
    sent.pipe(
      Effect.provideService(FetchHttpClient.RequestInit, { ...init, redirect: "manual" }),
      // One with `filterStatusOk` fails with the answer, which no one reads then.
      Effect.tapError(({ reason }) =>
        Predicate.isTagged(reason, "StatusCodeError")
          ? Effect.andThen(cancel(reason.response.stream), accept(reason.response, isOfObject))
          : Effect.void,
      ),
      Effect.tap((response) =>
        Effect.onError(accept(response, isOfObject), () => cancel(response.stream)),
      ),
    ),
  );

/** The refusal of an object in what a request of such a client failed with, or the failure itself. */
export const objectRefused = <E>(error: E): E | ObjectRefusal => {
  if (!HttpClientError.isHttpClientError(error)) return error;

  const { cause } = error.reason;

  return cause instanceof UnexpectedRange || cause instanceof SizeNotReported ? cause : error;
};

const isRedirectRefused = <E>(error: E) =>
  HttpClientError.isHttpClientError(error) && error.reason.cause instanceof RedirectRefused;

/**
 * The retry policy of an app for requests of such a client. A redirect ends
 * them whatever the policy says: the storage can take the same request the next
 * time, and the call would succeed after it was refused.
 */
export const endingAtRedirects = (policy: Policy): Policy => {
  const ending = (options: Options): Options => ({
    ...options,
    while: (error) => !isRedirectRefused(error) && options.while?.(error) === true,
  });

  return Predicate.isFunction(policy) ? (lastError) => ending(policy(lastError)) : ending(policy);
};

/** What an answer to `refusingFetch` is of. */
export interface Asked<E> {
  /**
   * Whether the request is for an object, whose size the answer has to say.
   *
   * @default true
   */
  readonly isOfObject?: boolean | undefined;
  /** Why an answer with this body is not handed on, if it is not. Without it, no body is read. */
  readonly refusalOfBody?: ((body: Uint8Array) => E | undefined) | undefined;
}

/**
 * The same for an effect that makes a `FetchHttpClient` of its own: it ends with
 * the refusal as soon as there is one, before it can ask again or make
 * something of the answer. It asks for objects as they are stored too: a
 * compressed answer does not say the size of the object.
 */
export const refusingFetch = <A, E, R, E2 = never>(
  effect: Effect.Effect<A, E, R>,
  { isOfObject = true, refusalOfBody }: Asked<E2> = {},
): Effect.Effect<A, E | E2 | Refusal, R> =>
  Effect.gen(function* () {
    const refused = yield* Deferred.make<never, E2 | Refusal>();

    const refuse = (refusal: E2 | Refusal) => {
      Deferred.doneUnsafe(refused, Effect.fail(refusal));

      return new Response(null, { status: 400 });
    };

    const guarded = Effect.updateContext(effect, (context: Context.Context<R>) => {
      const fetch = Context.get(context, FetchHttpClient.Fetch);

      return Context.add(context, FetchHttpClient.Fetch, async (input, init) => {
        const headers = new Headers(init?.headers);

        headers.set("accept-encoding", "identity");

        const response = await fetch(input, { ...init, headers, redirect: "manual" });

        const refusal = refusalOf(
          {
            method: init?.method ?? "GET",
            isOfObject,
            status: response.status,
            contentLength: response.headers.get("content-length") ?? undefined,
            contentRange: response.headers.get("content-range") ?? undefined,
          },
          headers.has("range"),
        );

        if (refusal !== undefined) {
          await response.body?.cancel().catch(() => undefined);

          return refuse(refusal);
        }

        // One of another status says why the storage refused.
        if (refusalOfBody === undefined || !response.ok) return response;

        const body = await response.arrayBuffer();
        const refusalOfIt = refusalOfBody(new Uint8Array(body));

        return refusalOfIt === undefined ? new Response(body, response) : refuse(refusalOfIt);
      });
    });

    return yield* Effect.raceFirst(guarded, Deferred.await(refused));
  });
