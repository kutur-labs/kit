import { Router } from "@effect/ui";
import { BrowserRouter, HtmlHydrate } from "@effect/ui/html";
import { Effect, Schema } from "effect";

import { App } from "./app.ts";
import { rootId, stateId } from "./document.ts";
import { AppRoute } from "./routes.ts";

import "./styles.css";

// The paths of the instances the server rendered, each with its Model as the server encoded it.
const State = Schema.fromJsonString(Schema.Record(Schema.String, Schema.Unknown));

const element = (id: string): HTMLElement => {
  const found = document.getElementById(id);

  if (found === null) throw new Error(`The server's document has no #${id}.`);

  return found;
};

// Adopts the server's HTML with the Models it rendered with. `data-hydrated` is the gallery's own
// mark that every instance has adopted, for the browser tests to wait on: it sits on the
// container, which no view draws, so hydration leaves it alone.
const main = Effect.gen(function* () {
  const container = element(rootId);
  const state = yield* Schema.decodeEffect(State)(element(stateId).textContent);
  const root = yield* HtmlHydrate.hydrateEffect(App, Router.props(AppRoute), container, state);

  yield* root.adopted;
  container.setAttribute("data-hydrated", "");

  return yield* Effect.never;
});

main.pipe(
  Effect.scoped,
  Effect.provide(BrowserRouter.layer({ routes: AppRoute })),
  // A fiber that fails says nothing by itself, and the page would stay as the server drew it.
  Effect.tapCause((cause) => Effect.logError("The gallery did not hydrate.", cause)),
  Effect.runFork,
);
