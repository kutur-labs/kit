import * as Cause from "effect/Cause";
import * as Context from "effect/Context";
import * as Data from "effect/Data";
import * as Effect from "effect/Effect";
import * as ErrorReporter from "effect/ErrorReporter";
import * as Cookies from "effect/http/Cookies";
import * as Headers from "effect/http/Headers";
import * as HttpBody from "effect/http/HttpBody";
import * as HttpClient from "effect/http/HttpClient";
import * as HttpClientError from "effect/http/HttpClientError";
import * as HttpClientRequest from "effect/http/HttpClientRequest";
import * as HttpClientResponse from "effect/http/HttpClientResponse";
import * as HttpIncomingMessage from "effect/http/HttpIncomingMessage";
import * as UrlParams from "effect/http/UrlParams";
import * as Inspectable from "effect/Inspectable";
import * as Logger from "effect/Logger";
import * as Option from "effect/Option";
import * as Pipeable from "effect/Pipeable";
import * as Pull from "effect/Pull";
import * as References from "effect/References";
import * as Result from "effect/Result";
import * as Scope from "effect/Scope";
import * as Stream from "effect/Stream";
import * as Tracer from "effect/Tracer";

import { type AssetBucketError, bodyFailure, failure, type Operation } from "./storage-error.ts";
import { isStoredKey, UnaddressableKey } from "./url.ts";

// What a store runs, such as an HTTP client, a signer or a file system, knows
// the object's key, and records it in its own spans, logs and errors. Every
// operation of every store goes through `recorded`, and every body it returns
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
const redact =
  (describe: (cause: unknown) => AssetBucketError) =>
  (cause: Cause.Cause<unknown>): Cause.Cause<AssetBucketError> =>
    Cause.fromReasons(
      cause.reasons.map((reason) => {
        if (Cause.isInterruptReason(reason)) return Cause.makeInterruptReason(reason.fiberId);

        return Cause.isFailReason(reason)
          ? Cause.makeFailReason(describe(reason.error))
          : Cause.makeDieReason(describe(reason.defect));
      }),
    );

/**
 * Passes on how an effect ends with its cause changed. Effect skips
 * `catchCause` where a fiber is interrupted, and with it the defects of the
 * finalizers that ran, so the cause is caught where the fiber cannot be.
 */
const ending = <A, E, R, E2>(
  effect: Effect.Effect<A, E, R>,
  change: (cause: Cause.Cause<E>) => Cause.Cause<E2>,
): Effect.Effect<A, E2, R> =>
  Effect.uninterruptibleMask((restore) =>
    Effect.catchCause(restore(effect), (cause) => Effect.failCause(change(cause))),
  );

/**
 * Runs an operation of a store as one span, `AssetBucket.<operation>`, which is
 * all that is recorded of it. It fails, and dies, with an `AssetBucketError`
 * alone. A span ends with what its effect returned, such as a signed URL, so
 * this one returns the result only through a function.
 */
export const recorded =
  (bucket: string, name: Operation, { kind, attributes }: Recorded = {}) =>
  <A, E, R>(effect: Effect.Effect<A, E, R>): Effect.Effect<A, AssetBucketError, R> =>
    effect.pipe(
      Effect.updateContext(silent<R>),
      (asked) => ending(asked, redact(failure(bucket, name))),
      Effect.map((result) => () => result),
      Effect.withSpan(`AssetBucket.${name}`, {
        kind,
        attributes: { "asset.bucket": bucket, ...attributes },
      }),
      Effect.map((result) => result()),
    );

/** The same for one on a key. It does not ask the store for a key that is not one. */
export const operation =
  (bucket: string, name: Operation, options?: Recorded) =>
  <A, E, R>(
    key: string,
    run: () => Effect.Effect<A, E, R>,
  ): Effect.Effect<A, AssetBucketError, R> =>
    Effect.suspend((): Effect.Effect<A, E | UnaddressableKey, R> =>
      isStoredKey(key) ? run() : Effect.fail(new UnaddressableKey()),
    ).pipe(recorded(bucket, name, options));

/**
 * A stream that is opened, read and closed in the context `within` gives, and
 * passes on no cause as it is. A stream is closed by the scope of its reader,
 * outside of what an operator such as `Stream.catchCause` sees, so this one has
 * a scope of its own, and closes it where the causes of its finalizers are
 * changed too.
 */
const enclosed = <A, E, E2>(
  stream: Stream.Stream<A, E>,
  within: (context: Context.Context<never>) => Context.Context<never>,
  change: (cause: Cause.Cause<E>) => Cause.Cause<E2>,
): Stream.Stream<A, E2> =>
  Stream.scoped(
    Stream.fromPull(
      Effect.gen(function* () {
        const scope = yield* Scope.make();

        yield* Effect.addFinalizer((exit) =>
          Scope.close(scope, exit).pipe(
            Effect.updateContext(within),
            (closed) => ending(closed, change),
            Effect.orDie,
          ),
        );

        return yield* Stream.toPull(stream).pipe(
          Effect.updateContext((context: Context.Context<never>) =>
            Context.add(within(context), Scope.Scope, scope),
          ),
          (opened) => ending(opened, change),
        );
      }).pipe(
        Effect.map((pull) =>
          ending(pull, (cause) =>
            Result.match(Pull.filterDone(cause), {
              onSuccess: (): Cause.Cause<Cause.Done | E2> => Cause.fail(Cause.Done()),
              onFailure: change,
            }),
          ),
        ),
      ),
    ),
  );

/** The body a store returned, which it reads from the storage as its reader pulls. */
export const body =
  (bucket: string) =>
  <E>(stored: Stream.Stream<Uint8Array, E>): Stream.Stream<Uint8Array, AssetBucketError> =>
    enclosed(stored, silent, redact(bodyFailure(bucket)));

/**
 * A client whose answers can be read after the request that got them has ended,
 * where nobody replaces what they fail with. Everything read from one fails with an
 * `HttpClientError`, as other code expects, that names no address and holds
 * neither the request nor the headers of the answer. Its cause says what failed.
 */
export const unnamed = (
  bucket: string,
  name: Operation,
  client: HttpClient.HttpClient,
): HttpClient.HttpClient =>
  HttpClient.transformResponse(
    client,
    Effect.map((response) => {
      const { status } = response;

      const request = HttpClientRequest.makeWith(
        response.request.method,
        "",
        UrlParams.empty,
        Option.none(),
        Headers.empty,
        HttpBody.empty,
      );

      const change = (cause: Cause.Cause<HttpClientError.HttpClientError>) =>
        Cause.map(redact(failure(bucket, name))(cause), (error) => {
          const refused = { request, response: answer(Headers.empty, Cookies.empty), cause: error };

          return new HttpClientError.HttpClientError({
            reason:
              // An empty body is told by its tag.
              error.reason === "EmptyBodyError"
                ? new HttpClientError.EmptyBodyError(refused)
                : new HttpClientError.DecodeError(refused),
          });
        });

      const reading = <A>(read: () => Effect.Effect<A, HttpClientError.HttpClientError>) =>
        ending(Effect.updateContext(Effect.suspend(read), silent<never>), change);

      // It has every field itself, so what Effect adds to an answer is an error here and not
      // read past `change`. `HttpClientResponse.toWeb` gives none for it, as for any client but
      // `fetch`: the `Response` of `fetch` has the address, and fails with what it likes.
      const answer = (
        headers: Headers.Headers,
        cookies: Cookies.Cookies,
      ): HttpClientResponse.HttpClientResponse => ({
        ...Inspectable.BaseProto,
        ...Pipeable.Prototype,
        [HttpIncomingMessage.TypeId]: HttpIncomingMessage.TypeId,
        [HttpClientResponse.TypeId]: HttpClientResponse.TypeId,
        toJSON() {
          return HttpIncomingMessage.inspect(this, { _id: "HttpClientResponse", status });
        },
        request,
        url: "",
        status,
        headers,
        cookies,
        remoteAddress: Option.none(),
        stream: enclosed(
          Stream.suspend(() => response.stream),
          silent,
          change,
        ),
        text: reading(() => response.text),
        json: reading(() => response.json),
        arrayBuffer: reading(() => response.arrayBuffer),
        formData: reading(() => response.formData),
        urlParamsBody: reading(() => response.urlParamsBody),
        upgrade: reading(() => response.upgrade),
      });

      return answer(response.headers, response.cookies);
    }),
  );

/** What a store sees of a caller's body that failed. */
export class BodyFailed extends Data.TaggedError("BodyFailed") {}

/**
 * Runs `store` with the caller's body. The body runs in its caller's context,
 * so what it traces and logs is kept, and what it or its finalizers fail with
 * is passed on as it is. The store, and so its span, knows only that it failed:
 * the error can hold the request the body came from.
 */
export const withBody = <E, A, E2, R>(
  given: Stream.Stream<Uint8Array, E>,
  store: (given: Stream.Stream<Uint8Array, BodyFailed>) => Effect.Effect<A, E2, R>,
): Effect.Effect<A, E | E2, R> =>
  Effect.contextWith((caller: Context.Context<never>) => {
    // A body ends with one cause as it is read and another as it is closed.
    const causes: Array<Cause.Cause<E>> = [];

    const passed = enclosed(
      given,
      (context) => Context.merge(context, audible(caller)),
      (cause): Cause.Cause<BodyFailed> => {
        causes.push(cause);

        // The store may have stopped reading, which is no failure of the body.
        return Cause.hasInterruptsOnly(cause)
          ? Cause.fromReasons(cause.reasons.filter(Cause.isInterruptReason))
          : Cause.fail(new BodyFailed());
      },
    );

    // Run one as the finalizer of the other, so that Effect joins them as it
    // does for a stream: with a defect, a failure is a defect too.
    const failed = () =>
      causes.reduce<Effect.Effect<void, E>>(
        (ended, cause) => Effect.onExit(ended, () => Effect.failCause(cause)),
        Effect.void,
      );

    // Not interrupted between the two, or the store's cause would be the caller's.
    return Effect.uninterruptibleMask((restore) =>
      Effect.flatMap(Effect.exit(restore(store(passed))), (exit): Effect.Effect<A, E | E2> =>
        causes.every(Cause.hasInterruptsOnly) ? exit : Effect.andThen(failed(), exit),
      ),
    );
  });
