// The gallery's shell on Effect UI's test host: the whole tree runs, with a Router in memory, and
// its view is data. What needs a browser, such as the dialog's top layer, is in test/browser.
import type { HtmlHead } from "@effect/ui/html";

import { Router } from "@effect/ui";
import { HtmlLocator, HtmlPlay } from "@effect/ui/html/testing";
import { Locator, TestHost } from "@effect/ui/testing";
import { describe, expect, it } from "@effect/vitest";
import { Effect, Layer } from "effect";

import { App } from "../src/app.ts";
import { pages } from "../src/pages.ts";
import { AppRoute } from "../src/routes.ts";

const at = (url: string) =>
  Layer.mergeAll(Router.memory({ routes: AppRoute, url }), TestHost.layer());

const play = HtmlPlay.make(App, Router.props(AppRoute));

const navigate = (href: string) => Effect.flatMap(Router.Router, (router) => router.navigate(href));

const heading = (name: string) => HtmlLocator.role("heading", { name, level: 1 });

// The sidebar's link to the page being shown. A demo may mark links of its own as current, as
// NavigationMenu's does.
const current = Locator.inside(
  HtmlLocator.role("navigation", { name: "Components" }),
  Locator.attr("aria-current", "page"),
);

const scheme = (name: string) => HtmlLocator.role("button", { name });

const title = (name: string) => `${name} · @kutur-kit/effect-ui-stylex gallery`;

describe("the gallery", () => {
  it.layer(at("/"), { buildPerTest: true })((it) => {
    it.effect("lists every component on the home page, with no link marked current", () =>
      Effect.gen(function* () {
        const app = yield* play;

        yield* app.expect(heading("Components")).toExist();
        yield* app.expect(current).toBeAbsent();
        expect(app.root.head().title).toBe(title("Components"));

        for (const { component, slug } of pages) {
          yield* app
            .expect(Locator.inside(HtmlLocator.role("main"), Locator.attr("href", `/${slug}`)))
            .toHaveText(new RegExp(`^${component}`));
        }
      }),
    );

    it.effect("shows each component's page, titles it and marks only its link current", () =>
      Effect.gen(function* () {
        const app = yield* play;

        for (const { component, slug, demo } of pages) {
          yield* navigate(`/${slug}`);
          yield* app.expect(heading(component)).toExist();
          yield* app.expect(Locator.text(demo.summary)).toExist();
          yield* app.expect(current).toHaveCount(1);
          yield* app.expect(current).toHaveText(component);
          expect(app.root.head().title, slug).toBe(title(component));
        }
      }),
    );

    it.effect("shows Not found for a path that names no component", () =>
      Effect.gen(function* () {
        const app = yield* play;

        for (const url of ["/no-such-component", "/button/extra"]) {
          yield* navigate(url);
          yield* app.expect(heading("Not found")).toExist();
          yield* app.expect(current).toBeAbsent();
          expect(app.root.head().title, url).toBe(title("Not found"));
        }
      }),
    );

    it.effect("starts at the system's scheme and writes the chosen one on <html>", () =>
      Effect.gen(function* () {
        const app = yield* play;

        yield* app.expect(scheme("System")).toHaveAttribute("aria-pressed", "true");
        expect(app.root.head<HtmlHead.HtmlHead>().html.data).toEqual({});

        yield* app.click(scheme("Dark"));
        yield* app.expect(scheme("Dark")).toHaveAttribute("aria-pressed", "true");
        yield* app.expect(scheme("System")).toHaveAttribute("aria-pressed", "false");
        expect(app.root.head<HtmlHead.HtmlHead>().html.data).toEqual({ "data-scheme": "dark" });

        // The scheme is the page's, not a component's: it stays as the route changes.
        yield* navigate("/button");
        expect(app.root.head<HtmlHead.HtmlHead>().html.data).toEqual({ "data-scheme": "dark" });

        yield* app.click(scheme("System"));
        expect(app.root.head<HtmlHead.HtmlHead>().html.data).toEqual({});
      }),
    );
  });
});
