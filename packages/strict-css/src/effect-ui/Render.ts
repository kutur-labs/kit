/**
 * A render of effect/ui that a `StyleError` fails.
 *
 * effect/ui keeps a view that threw out of the page and goes on: a server render resolves with
 * the view missing and the error in its `failures`, and a mounted page logs it. This module is
 * for an app that takes neither as an answer.
 *
 * ```ts
 * // A server: the render fails, and the handler answers the error as it does any other.
 * HtmlServer.renderToHtml(App, props).pipe(Render.strict)
 *
 * // A browser: the error is thrown where nothing catches it, as a script's own would be.
 * BrowserHost.mount(App, props, container).pipe(Layer.provide(Render.layer()))
 * ```
 *
 * It is a module of its own and no part of `Style`: a page that does not import it holds none
 * of it.
 *
 * @since 0.1.0
 */

import type * as Renderer from "effect/ui/Renderer";

import * as Cause from "effect/Cause";
import * as Effect from "effect/Effect";
import * as Layer from "effect/Layer";
import * as Predicate from "effect/Predicate";
import * as MessageLog from "effect/ui/MessageLog";

import { isStyleError, type StyleError } from "../StyleError.ts";

// The `StyleError`s a cause holds: effect/ui lists what a view threw as a defect.
const errorsOf = (cause: Cause.Cause<unknown>): ReadonlyArray<StyleError> =>
  cause.reasons.flatMap((reason) =>
    Cause.isDieReason(reason) && isStyleError(reason.defect) ? [reason.defect] : [],
  );

/**
 * What `strict` and `styleErrors` read of a server render: the failures effect/ui lists.
 *
 * @since 0.1.0
 * @category models
 */
export interface Listed {
  readonly failures: ReadonlyArray<Renderer.ServerFailure>;
}

/**
 * The `StyleError`s among a server render's failures, in the order effect/ui reported them.
 *
 * @since 0.1.0
 * @category getters
 */
export const styleErrors = (rendered: Listed): ReadonlyArray<StyleError> =>
  rendered.failures.flatMap((failure) => errorsOf(failure.cause));

/**
 * Fails a server render with the first `StyleError` it lists. A render that lists none
 * succeeds with what it rendered, its other failures included: those are the app's to read.
 *
 * ```ts
 * HtmlServer.renderToHtml(App, props).pipe(Render.strict)
 * ```
 *
 * @since 0.1.0
 * @category combinators
 */
export const strict = <A extends Listed, E, R>(
  self: Effect.Effect<A, E, R>,
): Effect.Effect<A, E | StyleError, R> =>
  Effect.flatMap(self, (rendered) => {
    const [first] = styleErrors(rendered);

    return first === undefined ? Effect.succeed(rendered) : Effect.fail(first);
  });

/**
 * What `log` and `layer` do with a `StyleError`: the error, and the path of the instance whose
 * view threw it.
 *
 * @since 0.1.0
 * @category models
 */
export type OnStyleError = (error: StyleError, path: string) => void;

// Thrown from a task of its own, so nothing of effect/ui catches it: a browser reports it as
// it does a script's uncaught error, and Node ends the process unless it is told otherwise.
const uncaught: OnStyleError = (error) => {
  queueMicrotask(() => {
    throw error;
  });
};

/**
 * A `MessageLog` that gives each `StyleError` of a failed instance to `onStyleError`. By default
 * it throws the error where nothing catches it.
 *
 * effect/ui has one `MessageLog`: an app that has another joins the two with
 * `MessageLog.fanoutAll`.
 *
 * @since 0.1.0
 * @category constructors
 */
export const log = (onStyleError: OnStyleError = uncaught): MessageLog.MessageLog => ({
  enabled: true,
  record: (entry) => {
    if (!Predicate.isTagged(entry, "Failed")) return;

    for (const error of errorsOf(entry.cause)) onStyleError(error, entry.path);
  },
});

/**
 * `log` as a layer, for a mount or a server render.
 *
 * effect/ui builds an entry for every message while a log is enabled, so a page with this layer
 * does that work for each update.
 *
 * ```ts
 * BrowserHost.mount(App, props, container).pipe(Layer.provide(Render.layer()))
 * ```
 *
 * @since 0.1.0
 * @category layers
 */
export const layer = (onStyleError?: OnStyleError): Layer.Layer<never> =>
  Layer.succeed(MessageLog.MessageLog, log(onStyleError));
