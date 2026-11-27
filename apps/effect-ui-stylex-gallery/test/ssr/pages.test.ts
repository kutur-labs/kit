// Runs in Chromium, for its DOM: Effect UI's `ssr` renders the gallery on the server at a path,
// hydrates that HTML with the same props and fails with what hydration did not adopt. It reads the
// app's source, where test/browser reads the production build.
import { Router } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { ssr } from "@effect/ui/html/testing";
import { TestHost } from "@effect/ui/testing";
import { expect, it } from "@effect/vitest";
import { Effect, Exit, Layer, Schema } from "effect";

import { App } from "../../src/app.ts";
import { pages } from "../../src/pages.ts";
import { AppRoute } from "../../src/routes.ts";

const at = (url: string) =>
  Layer.mergeAll(Router.memory({ routes: AppRoute, url }), TestHost.layer());

// A ToastProvider shows its viewport, a popover, as it mounts. `ssr` hydrates in a document of its
// own, which the browser does not display and where no popover may show, so it cannot run that
// page: the last test here holds that it still cannot. test/browser/pages.test.ts holds the
// page's hydration against the production build.
const unhydrated = new Set(["toast"]);

// `demos` is how many demo canvases the page draws: a component's page has its one.
const rendered = [
  { path: "/", heading: "Components", demos: 0 },
  ...pages.flatMap(({ component, slug }) =>
    unhydrated.has(slug) ? [] : [{ path: `/${slug}`, heading: component, demos: 1 }],
  ),
  { path: "/no-such-component", heading: "Not found", demos: 0 },
];

it.effect.each(rendered)("$path hydrates as the server rendered it", ({ path, heading, demos }) =>
  Effect.gen(function* () {
    const page = yield* ssr(App, Router.props(AppRoute));

    expect(page.container.querySelector("h1")?.textContent).toBe(heading);
    // Effect UI draws nothing of a component whose view fails one of its development checks, and
    // logs the failure: the page around a failed demo still hydrates.
    expect(page.container.querySelectorAll("#demo")).toHaveLength(demos);
    expect(page.adopted).toContain("/App");
    // The server's HTML held the page, not a shell the client filled in.
    expect(page.html).toContain(`>${heading}</h1>`);
  }).pipe(Effect.provide(at(path))),
);

const Inner = Html.component({
  name: "Inner",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({ init: () => ({}), update: ($) => $.model, view: (h) => h.p("server") });

// A page whose props differ between the two sides, as ones read from the clock or the window
// would: `ssr` resolves the props once on the server and once in the browser. The server draws a
// child the client's first render does not, so nothing adopts the state the server sent for it.
const Sided = Html.component({
  name: "Sided",
  props: Schema.Struct({ side: Schema.Literals(["server", "client"]) }),
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => h.div(h.props.side === "server" ? Inner(h, {}) : "client"),
});

it.effect("fails for a page whose client draws other children than its server", () =>
  Effect.gen(function* () {
    let resolved = 0;

    const props = Effect.sync(() => {
      resolved += 1;

      return { side: resolved === 1 ? ("server" as const) : ("client" as const) };
    });

    const exit = yield* Effect.exit(ssr(Sided, props));

    expect(Exit.isFailure(exit) ? String(exit.cause) : "adopted").toContain(
      "/Sided/Inner[]: the client didn't adopt the server's Model",
    );
  }).pipe(Effect.provide(TestHost.layer())),
);

// Once this fails, `ssr` can show a popover: take the page out of `unhydrated`.
it.effect.each([...unhydrated])("/%s shows a popover as it mounts, which ssr cannot", (slug) =>
  Effect.gen(function* () {
    const exit = yield* Effect.exit(ssr(App, Router.props(AppRoute)));

    expect(Exit.isFailure(exit) ? String(exit.cause) : "adopted").toContain("showPopover");
  }).pipe(Effect.provide(at(`/${slug}`))),
);
