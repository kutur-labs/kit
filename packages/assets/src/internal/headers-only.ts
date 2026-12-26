import * as Context from "effect/Context";
import * as Effect from "effect/Effect";
import * as FetchHttpClient from "effect/http/FetchHttpClient";

/**
 * For an effect that reads the headers alone of what its own `FetchHttpClient`
 * answers, and leaves the body, which holds a connection until it is read,
 * closed or collected as garbage. Closes the body of each answer that
 * succeeded. That of another says why it did not.
 */
export const headersOnly = <A, E, R>(effect: Effect.Effect<A, E, R>): Effect.Effect<A, E, R> =>
  Effect.updateContext(effect, (context: Context.Context<R>) => {
    const fetch = Context.get(context, FetchHttpClient.Fetch);

    return Context.add(context, FetchHttpClient.Fetch, async (input, init) => {
      const response = await fetch(input, init);

      if (!response.ok) return response;

      await response.body?.cancel().catch(() => undefined);

      return new Response(null, response);
    });
  });
