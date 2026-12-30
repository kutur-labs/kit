import type * as AssetBucket from "../src/AssetBucket.ts";

import {
  Cause,
  Data,
  Effect,
  ErrorReporter,
  Exit,
  Layer,
  Logger,
  Option,
  Predicate,
  References,
  Schema,
  Stream,
  Tracer,
} from "effect";

// Loaded by the Worker of the R2 tests too, so it uses nothing of Node.

/** A key that must stay with its caller. */
export const key = "invoices/Confidential.pdf";

/** A code, tag and name that are the key's, as a storage can answer with. */
class Confidential extends Data.TaggedError("Confidential")<{
  readonly message: string;
  readonly code: string;
}> {}

/** The error of a client that names what it was asked for wherever it can. */
export class Leaked extends Data.TaggedError("Leaked")<{
  readonly message: string;
  readonly url: string;
  readonly code: string;
  readonly cause: unknown;
}> {
  override readonly name = "Confidential";
}

export const leaked = (text: string) =>
  new Leaked({
    message: text,
    url: text,
    code: "Confidential",
    cause: new Confidential({ message: text, code: "Confidential" }),
  });

/** How the clients under a store end: with the error they are typed to fail with, or a defect. */
export type Ending = "failure" | "defect";

/** Traces, logs and reports the text, adds it to the current span, then fails or dies with it. */
export const leak = <E>(text: string, ending: Ending, failure: E): Effect.Effect<never, E> =>
  Effect.logFatal(text).pipe(
    Effect.andThen(Effect.annotateCurrentSpan("url.full", text)),
    Effect.andThen(Effect.withSpan(Effect.void, `request ${text}`)),
    Effect.andThen(ending === "failure" ? Effect.fail(failure) : Effect.die(leaked(text))),
    Effect.withErrorReporting,
  );

/**
 * Everything a program shows of an effect: its spans, logs, reports and how it
 * ended. A schema, so a Worker can answer with it.
 */
export const Shown = Schema.Struct({
  spans: Schema.Array(Schema.Struct({ name: Schema.String, text: Schema.String })),
  logs: Schema.Array(Schema.String),
  reports: Schema.Array(Schema.String),
  ended: Schema.Literals(["success", "failure", "defect"]),
  text: Schema.String,
});

export type Shown = typeof Shown.Type;

const print = (cause: Cause.Cause<unknown>) =>
  [
    Cause.pretty(cause),
    ...cause.reasons.map((reason) =>
      JSON.stringify(Cause.isFailReason(reason) ? reason.error : reason),
    ),
  ].join("\n");

const printExit = (exit: Exit.Exit<unknown, unknown>) =>
  Exit.isFailure(exit) ? print(exit.cause) : "";

/** What an exporter can read of a span's end, which holds the result too. */
const printEnd = (exit: Exit.Exit<unknown, unknown>) =>
  Exit.isSuccess(exit)
    ? JSON.stringify(exit.value, (_, value: Schema.Json | bigint) =>
        Predicate.isBigInt(value) ? "" : value,
      )
    : printExit(exit);

/** Runs an effect in a span of its caller and returns what a program shows of it. */
export const show = <A, E, R>(effect: Effect.Effect<A, E, R>): Effect.Effect<Shown, never, R> =>
  Effect.gen(function* () {
    const spans: Array<Tracer.NativeSpan> = [];
    const logs: Array<string> = [];
    const reports: Array<string> = [];

    const tracer = Tracer.make({
      span: (options) => {
        const span = new Tracer.NativeSpan(options);

        spans.push(span);

        return span;
      },
    });

    const exit = yield* effect.pipe(
      // The result is the caller's, whose span may hold it.
      Effect.asVoid,
      Effect.withSpan("caller"),
      Effect.exit,
      Effect.provide(
        Layer.mergeAll(
          Logger.layer([
            Logger.map(Logger.formatJson, (line) => logs.push(line)),
            Logger.tracerLogger,
          ]),
          ErrorReporter.layer([ErrorReporter.make(({ cause }) => void reports.push(print(cause)))]),
          Layer.succeed(Tracer.Tracer, tracer),
          Layer.succeed(References.MinimumLogLevel, "All"),
        ),
      ),
    );

    const ended = Exit.isSuccess(exit)
      ? "success"
      : Cause.hasDies(exit.cause)
        ? "defect"
        : "failure";

    return {
      spans: spans.map(({ name, attributes, events, status }) => ({
        name,
        text: [
          JSON.stringify([...attributes]),
          ...events.map(([event, , fields]) => `${event} ${JSON.stringify(fields)}`),
          "exit" in status ? printEnd(status.exit) : "",
        ].join("\n"),
      })),
      logs,
      reports,
      ended,
      text: printExit(exit),
    };
  });

const input = { key, contentType: "application/pdf", body: Stream.make(new Uint8Array([1])) };

/** Every operation of a bucket on the key. */
export const operations = (bucket: AssetBucket.Bucket) => ({
  put: Effect.asVoid(bucket.put(input)),
  create: Effect.asVoid(bucket.create(input)),
  get: Effect.asVoid(bucket.get(key)),
  head: Effect.asVoid(bucket.head(key)),
  delete: bucket.delete(key),
  list: Effect.asVoid(bucket.list({ prefix: key, cursor: key })),
});

/** Reads the object's body to its end. */
export const read = (bucket: AssetBucket.Bucket) =>
  Effect.flatMap(bucket.get(key), (object) => Stream.runDrain(Option.getOrThrow(object).body));

/** Stores a body that traces, logs and fails with the key, as one read from a request can. */
export const storeFailing = (bucket: AssetBucket.Bucket, operation: "put" | "create") =>
  bucket[operation]({ ...input, body: Stream.fromEffect(leak(key, "failure", leaked(key))) });
