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

type Refusal = RedirectRefused | UnexpectedRange;

/** What decides whether an answer is handed on. */
interface Answer {
  readonly status: number;
  readonly contentRange: string | undefined;
}

/**
 * Why an answer is not handed on, if it is not: it is a redirect, which has no
 * `Location` where S3 names the region of a bucket, or not one of a whole
 * object, with 200 and no range, and the part that was asked for, with 206 and
 * the range it has. https://www.rfc-editor.org/rfc/rfc9110#section-15.3.7
 */
const refusalOf = ({ status, contentRange }: Answer, askedPart: boolean): Refusal | undefined => {
  if (status >= 300)
    // 304 answers a conditional read, and sends the client nowhere.
    return status < 400 && status !== 304 ? new RedirectRefused({ status }) : undefined;

  const expected =
    status === 206
      ? askedPart && Option.isSome(parseContentRange(contentRange))
      : contentRange === undefined;

  return expected ? undefined : new UnexpectedRange();
};

/** Fails with the refusal of an answer as a client fails for a status, if there is one. */
const accept = (
  response: HttpClientResponse.HttpClientResponse,
): Effect.Effect<void, HttpClientError.HttpClientError> => {
  const { request, status, headers } = response;

  const refusal = refusalOf(
    { status, contentRange: headers["content-range"] },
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
): HttpClient.HttpClient =>
  HttpClient.transformResponse(client, (sent) =>
    sent.pipe(
      Effect.provideService(FetchHttpClient.RequestInit, { ...init, redirect: "manual" }),
      // One with `filterStatusOk` fails with the answer, which no one reads then.
      Effect.tapError(({ reason }) =>
        Predicate.isTagged(reason, "StatusCodeError")
          ? Effect.andThen(cancel(reason.response.stream), accept(reason.response))
          : Effect.void,
      ),
      Effect.tap((response) => Effect.onError(accept(response), () => cancel(response.stream))),
    ),
  );

/** The refusal of a part in what a request of such a client failed with, or the failure itself. */
export const partRefused = <E>(error: E): E | UnexpectedRange =>
  HttpClientError.isHttpClientError(error) && error.reason.cause instanceof UnexpectedRange
    ? error.reason.cause
    : error;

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

/**
 * The same for an effect that makes a `FetchHttpClient` of its own: it ends with
 * the refusal as soon as there is one, before it can ask again or make
 * something of the answer.
 */
export const refusingFetch = <A, E, R>(
  effect: Effect.Effect<A, E, R>,
): Effect.Effect<A, E | Refusal, R> =>
  Effect.gen(function* () {
    const refused = yield* Deferred.make<never, Refusal>();

    const guarded = Effect.updateContext(effect, (context: Context.Context<R>) => {
      const fetch = Context.get(context, FetchHttpClient.Fetch);

      return Context.add(context, FetchHttpClient.Fetch, async (input, init) => {
        const response = await fetch(input, { ...init, redirect: "manual" });

        const refusal = refusalOf(
          {
            status: response.status,
            contentRange: response.headers.get("content-range") ?? undefined,
          },
          new Headers(init?.headers).has("range"),
        );

        if (refusal === undefined) return response;

        await response.body?.cancel().catch(() => undefined);
        Deferred.doneUnsafe(refused, Effect.fail(refusal));

        return new Response(null, { status: 400 });
      });
    });

    return yield* Effect.raceFirst(guarded, Deferred.await(refused));
  });
