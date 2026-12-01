// Runs in Chromium, for its DOM: Effect UI's `ssr` renders a page of the /ui section on the
// server, hydrates that HTML with the same props and fails with what hydration did not adopt.
import { Router } from "@effect/ui";
import { ssr } from "@effect/ui/html/testing";
import { TestHost } from "@effect/ui/testing";
import { expect, it } from "@effect/vitest";
import { Effect, Layer } from "effect";

import { App } from "../../src/app.ts";
import { AppRoute } from "../../src/routes.ts";

const at = (url: string) =>
  Layer.mergeAll(Router.memory({ routes: AppRoute, url }), TestHost.layer());

const rendered = [
  { path: "/ui", heading: "Effect UI's components, drawn with StyleX", page: "OverviewPage" },
  { path: "/ui/button", heading: "Button", page: "ButtonPage" },
  { path: "/ui/dialog", heading: "Dialog", page: "DialogPage" },
  { path: "/ui/select", heading: "Select", page: "SelectPage" },
];

it.effect.each(rendered)(
  "$path hydrates as the server rendered it",
  ({ path, heading, page: name }) =>
    Effect.gen(function* () {
      const page = yield* ssr(App, Router.props(AppRoute));

      expect(page.container.querySelector("h1")?.textContent).toBe(heading);
      // The section's shell and its page each adopted the state the server sent for them.
      expect(page.adopted).toContain("/App");
      expect(page.adopted.some((path) => path.endsWith(`/${name}[]`))).toBe(true);
      // The server's HTML held the page, with a look on its controls, not a shell the client
      // filled in.
      expect(page.html).toContain(`>${heading}</h1>`);
      expect(page.container.querySelector("main button")?.className).not.toBe("");
    }).pipe(Effect.provide(at(path))),
);
