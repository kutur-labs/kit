import * as Cause from "effect/Cause";
import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as ErrorReporter from "effect/ErrorReporter";
import * as Logger from "effect/Logger";
import * as Option from "effect/Option";
import * as References from "effect/References";
import * as Stream from "effect/Stream";
import * as Tracer from "effect/Tracer";

import { type AssetBucketError, failure, type Operation } from "./storage-error.ts";

// What a store runs, such as an HTTP client, a signer or a file system, knows
// the object's key, and records it in its own spans, logs and errors. Every
// operation of every store goes through `operation`, and every body it returns
// through `body`, so that none of it leaves the package.

/** An operation's span, besides its name and the bucket's id. */
export interface Recorded {
  readonly kind?: Tracer.SpanKind | undefined;
  readonly attributes?: Readonly<Record<string, string>> | undefined;
}

/**
 * The context a store runs in: its caller's, without a tracer, loggers and
 * error reporters. The caller's span is there by its ids alone, so nothing
 * can be added to it.
 */
const silent = <R>(context: Context.Context<R>): Context.Context<R> => {
  const quiet = context.pipe(
    Context.add(References.TracerEnabled, false),
    Context.add(Logger.CurrentLoggers, new Set()),
    Context.add(ErrorReporter.CurrentErrorReporters, new Set()),
  );

  return Option.match(Context.getOption(context, Tracer.ParentSpan), {
    onNone: () => quiet,
    onSome: ({ spanId, traceId, sampled }) =>
      Context.add(quiet, Tracer.ParentSpan, Tracer.externalSpan({ spanId, traceId, sampled })),
  });
};

/** The caller's context, to run its body in inside a store's. */
const audible = (caller: Context.Context<never>): Context.Context<never> =>
  // Contexts are merged, so what the caller leaves at its default is named.
  // There are no error reporters by default.
  caller.pipe(
    Context.add(References.TracerEnabled, Context.get(caller, References.TracerEnabled)),
    Context.add(Logger.CurrentLoggers, Context.get(caller, Logger.CurrentLoggers)),
  );

/**
 * The cause with every failure and defect in it made an `AssetBucketError`.
 * Its annotations, which hold the names of the store's spans, are left out.
 */
const redact = (bucket: string, operation: Operation) => {
  const describe = failure(bucket, operation);

  return (cause: Cause.Cause<unknown>): Cause.Cause<AssetBucketError> =>
    Cause.fromReasons(
      cause.reasons.map((reason) => {
        if (Cause.isInterruptReason(reason)) return Cause.makeInterruptReason(reason.fiberId);

        return Cause.isFailReason(reason)
          ? Cause.makeFailReason(describe(reason.error))
          : Cause.makeDieReason(describe(reason.defect));
      }),
    );
};

/**
 * Runs an operation of a store as one span, `AssetBucket.<operation>`, which
 * is all that is recorded of it. It fails, and dies, with an
 * `AssetBucketError` alone. A span ends with what its effect returned, such as
 * a signed URL, so this one returns the result only through a function.
 */
export const operation =
  (bucket: string, name: Operation, { kind, attributes }: Recorded = {}) =>
  <A, E, R>(run: () => Effect.Effect<A, E, R>): Effect.Effect<A, AssetBucketError, R> =>
    Effect.suspend(run).pipe(
      Effect.updateContext(silent<R>),
      Effect.catchCause((cause) => Effect.failCause(redact(bucket, name)(cause))),
      Effect.map((result) => () => result),
      Effect.withSpan(`AssetBucket.${name}`, {
        kind,
        attributes: { "asset.bucket": bucket, ...attributes },
      }),
      Effect.map((result) => result()),
    );

/** The body a store returned, which it reads from the storage as its reader pulls. */
export const body =
  (bucket: string) =>
  <E>(stored: Stream.Stream<Uint8Array, E>): Stream.Stream<Uint8Array, AssetBucketError> =>
    stored.pipe(
      Stream.updateContext(silent<never>),
      Stream.catchCause((cause) => Stream.failCause(redact(bucket, "get")(cause))),
    );

/** What a store sees of a caller's body that failed. */
export class BodyFailed extends Data.TaggedError("BodyFailed") {}

/**
 * Runs `store` with the caller's body. The body runs in its caller's context,
 * so what it traces and logs is kept, and what it fails with is passed on as
 * it is. The store, and so its span, knows only that it failed: the error can
 * hold the request the body came from.
 */
export const withBody = <E, A, E2, R>(
  given: Stream.Stream<Uint8Array, E>,
  store: (given: Stream.Stream<Uint8Array, BodyFailed>) => Effect.Effect<A, E2, R>,
): Effect.Effect<A, E | E2, R> =>
  Effect.contextWith((caller: Context.Context<never>) => {
    const failures: Array<Cause.Cause<E>> = [];

    const passed = given.pipe(
      Stream.provideContext(audible(caller)),
      Stream.catchCause((cause) => {
        failures.push(cause);

        return Stream.fail(new BodyFailed());
      }),
    );

    return Effect.flatMap(Effect.exit(store(passed)), (exit): Effect.Effect<A, E | E2> =>
      failures[0] === undefined ? exit : Effect.failCause(failures[0]),
    );
  });
