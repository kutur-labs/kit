import type * as HttpClientResponse from "effect/http/HttpClientResponse";

import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientError from "effect/http/HttpClientError";

import { cancel } from "./bytes.ts";

// A redirect can take an object to another host, so none is followed. The
// clients of the storages follow those they are handed, and `fetch` follows
// them by itself unless it is told not to. It is told `manual`, which every
// runtime takes: Workers refuse `error`.

/** The storage answered with a redirect. */
export class RedirectRefused extends Data.TaggedError("RedirectRefused") {}

const isRedirect = (status: number, location: string | null | undefined) =>
  status >= 300 && status < 400 && location !== null && location !== undefined;

const refuse = (response: HttpClientResponse.HttpClientResponse) =>
  Effect.andThen(
    cancel(response.stream),
    Effect.fail(
      new HttpClientError.HttpClientError({
        reason: new HttpClientError.StatusCodeError({
          request: response.request,
          response,
          cause: new RedirectRefused(),
        }),
      }),
    ),
  );

/**
 * A client that fails with `RedirectRefused` instead of handing a redirect on.
 * One that follows redirects in code of its own cannot be stopped from here.
 */
export const refuseRedirects = (
  client: HttpClient.HttpClient,
  init: RequestInit | undefined,
): HttpClient.HttpClient =>
  HttpClient.transformResponse(client, (sent) =>
    sent.pipe(
      Effect.provideService(FetchHttpClient.RequestInit, { ...init, redirect: "manual" }),
      Effect.tap((response) =>
        isRedirect(response.status, response.headers["location"]) ? refuse(response) : Effect.void,
      ),
    ),
  );

/**
 * The same for an effect that makes a `FetchHttpClient` of its own: whatever
 * `fetch` it uses answers no redirect.
 */
export const refuseFetchRedirects: <A, E, R>(
  effect: Effect.Effect<A, E, R>,
) => Effect.Effect<A, E, R> = Effect.updateContext(<R>(context: Context.Context<R>) => {
  const fetch = Context.get(context, FetchHttpClient.Fetch);

  return Context.add(context, FetchHttpClient.Fetch, async (input, init) => {
    const response = await fetch(input, { ...init, redirect: "manual" });

    if (!isRedirect(response.status, response.headers.get("location"))) return response;

    await response.body?.cancel();

    throw new RedirectRefused();
  });
});
