// The page's entry on a server: each attack rendered as a page of its own.
import { Cause, Effect, Schema } from "effect";
import { Html, HtmlServer } from "effect/ui/html";

import { attacks } from "./attacks.ts";

/** What a server made of an attack: its HTML, and what its view threw. */
export interface Rendered {
  readonly html: string;
  readonly thrown: string;
}

/** Every attack's page, by the attack's name. */
export const render = (): Promise<Readonly<Record<string, Rendered>>> =>
  // oxlint-disable-next-line kit/no-manual-effect-runtime-in-tests -- this is an app's server entry, not a test: a request handler runs its effect here
  Effect.runPromise(
    Effect.map(
      Effect.forEach(Object.entries(attacks), ([name, attack]) =>
        Effect.map(
          HtmlServer.renderToHtml(
            Html.component({
              name: "Attack",
              model: Schema.Struct({}),
              message: Schema.Never,
            }).make({
              init: () => ({}),
              update: ($) => $.model,
              view: (h) => h.div.children(attack.draw(h, (run) => run())),
            }),
            {},
          ),
          ({ html, failures }) =>
            [
              name,
              { html, thrown: failures.map((failure) => Cause.pretty(failure.cause)).join("\n") },
            ] as const,
        ),
      ),
      Object.fromEntries,
    ),
  );
