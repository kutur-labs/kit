// Runs in each engine: the README's form under a router, left while it saves. What the form does
// with the focus is held in keep-focus.test.ts.

import { it } from "@effect/vitest";
import { Deferred, Effect } from "effect";
import { Router } from "effect/ui";
import { BrowserHost, BrowserRouter } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { AppRoute, Routed } from "../app/routed.ts";
import { SaveName } from "../guide/saving.ts";
import { container, eventually, htmlElement } from "./page.ts";

// The routes are in the hash, as the path is the test runner's.
const router = BrowserRouter.layerHash({ routes: AppRoute });

it.live("keeps the draft of a form that is left while it saves, and saves it after Back", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const saves: Array<string> = [];
    const cancelled = yield* Deferred.make<void>();

    // The first save never ends by itself, and a later one ends at once.
    const save = SaveName.toLayer(({ name }) =>
      Effect.suspend(() => {
        saves.push(name);

        return saves.length === 1
          ? Effect.onInterrupt(Effect.never, () => Deferred.succeed(cancelled, undefined))
          : Effect.succeed({ _tag: "Saved" as const, name });
      }),
    );

    yield* BrowserHost.mountEffect(Routed, Router.props(AppRoute), root).pipe(Effect.provide(save));

    const field = () => htmlElement(page.getByRole("textbox", { name: "Name" }));
    const button = () => root.querySelector("form button")?.textContent;

    yield* Effect.promise(() => userEvent.fill(field(), "Ada"));
    yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
    yield* eventually(button, "Saving…");

    yield* Effect.promise(() => userEvent.click(page.getByRole("link", { name: "About" })));
    yield* eventually(() => root.querySelector("h1")?.textContent, "About");
    // Leaving cancels the save, so no `Saved` ends the wait.
    yield* Deferred.await(cancelled);

    history.back();
    yield* eventually(button, "Save");
    expect(field()).toHaveProperty("value", "Ada");

    yield* Effect.promise(() => userEvent.click(field()));
    yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
    yield* eventually(() => root.querySelector("output")?.textContent, "Saved as Ada.");
    expect(saves).toEqual(["Ada", "Ada"]);
  }).pipe(Effect.provide(router)),
);
