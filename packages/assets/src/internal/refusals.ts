import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientError from "effect/http/HttpClientError";
import * as Option from "effect/Option";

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
  readonly location: string | undefined;
  readonly contentRange: string | undefined;
}

/**
 * Why an answer is not handed on, if it is not: it is a redirect, or not one of
 * a whole object, with 200 and no range, and the part that was asked for, with
 * 206 and the range it has. https://www.rfc-editor.org/rfc/rfc9110#section-15.3.7
 */
const refusalOf = (
  { status, location, contentRange }: Answer,
  askedPart: boolean,
): Refusal | undefined => {
  if (status >= 300)
    return status < 400 && location !== undefined ? new RedirectRefused({ status }) : undefined;

  const expected =
    status === 206
      ? askedPart && Option.isSome(parseContentRange(contentRange))
      : contentRange === undefined;

  return expected ? undefined : new UnexpectedRange();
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
      Effect.tap((response) => {
        const { request, status, headers } = response;

        const refusal = refusalOf(
          { status, location: headers["location"], contentRange: headers["content-range"] },
          request.headers["range"] !== undefined,
        );

        return refusal === undefined
          ? Effect.void
          : Effect.andThen(
              cancel(response.stream),
              Effect.fail(
                new HttpClientError.HttpClientError({
                  reason: new HttpClientError.StatusCodeError({
                    request,
                    response,
                    cause: refusal,
                  }),
                }),
              ),
            );
      }),
    ),
  );

/** The refusal of a part in what a request of such a client failed with, or the failure itself. */
export const partRefused = <E>(error: E): E | UnexpectedRange =>
  HttpClientError.isHttpClientError(error) && error.reason.cause instanceof UnexpectedRange
    ? error.reason.cause
    : error;

/**
 * The same for an effect that makes a `FetchHttpClient` of its own: it fails
 * with the refusal, whatever it makes of the answer it gets instead. That is a
 * 400, as a `fetch` that throws is a failure to try again after.
 */
export const refusingFetch = <A, E, R>(
  effect: Effect.Effect<A, E, R>,
): Effect.Effect<A, E | Refusal, R> =>
  Effect.suspend(() => {
    let refusal: Refusal | undefined;

    const guarded = Effect.updateContext(effect, (context: Context.Context<R>) => {
      const fetch = Context.get(context, FetchHttpClient.Fetch);

      return Context.add(context, FetchHttpClient.Fetch, async (input, init) => {
        const response = await fetch(input, { ...init, redirect: "manual" });

        refusal ??= refusalOf(
          {
            status: response.status,
            location: response.headers.get("location") ?? undefined,
            contentRange: response.headers.get("content-range") ?? undefined,
          },
          new Headers(init?.headers).has("range"),
        );

        if (refusal === undefined) return response;

        await response.body?.cancel().catch(() => undefined);

        return new Response(null, { status: 400 });
      });
    });

    return Effect.flatMap(Effect.exit(guarded), (exit): Effect.Effect<A, E | Refusal> =>
      refusal === undefined ? exit : Effect.fail(refusal),
    );
  });
