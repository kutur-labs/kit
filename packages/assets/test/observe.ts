import { request } from "node:http";
import { inspect } from "node:util";

import { Cause, Effect, Tracer } from "effect";
import { HttpServer } from "effect/http";

/** Everything an error shows when it is printed, logged or serialized, with its causes. */
export const printed = (error: Error) =>
  [Cause.pretty(Cause.fail(error)), inspect(error, { depth: null }), JSON.stringify(error)].join(
    "\n",
  );

/** A tracer that keeps its spans, and all an exporter could read of them as text. */
export const recording = () => {
  const spans: Array<Tracer.NativeSpan> = [];

  const tracer = Tracer.make({
    span: (options) => {
      const span = new Tracer.NativeSpan(options);

      spans.push(span);

      return span;
    },
  });

  const text = () =>
    spans
      .map(({ name, attributes, status }) =>
        inspect({ name, attributes, status }, { depth: null, maxStringLength: null }),
      )
      .join("\n");

  return { spans, tracer, text };
};

/** The status a TRACE request to the test server gets, which no fetch client sends. */
export const traced = (path: string) =>
  Effect.flatMap(HttpServer.HttpServer, ({ address }) =>
    Effect.callback<number | undefined>((resume) => {
      request(
        { method: "TRACE", port: "port" in address ? address.port : undefined, path },
        (response) => {
          response.resume();
          resume(Effect.succeed(response.statusCode));
        },
      )
        .on("error", (error) => {
          resume(Effect.die(error));
        })
        .end();
    }),
  );
