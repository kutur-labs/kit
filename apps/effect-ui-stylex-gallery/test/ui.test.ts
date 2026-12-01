// The /ui section on Effect UI's test host: its routes, titles and links, and the theme its
// picker writes on <html>. What needs a browser is in test/browser/ui.test.ts.
import type { HtmlHead } from "@effect/ui/html";

import { Router } from "@effect/ui";
import { HtmlLocator, HtmlPlay } from "@effect/ui/html/testing";
import { Locator, TestHost } from "@effect/ui/testing";
import { describe, expect, it } from "@effect/vitest";
import { Effect, Layer } from "effect";

import { App } from "../src/app.ts";
import { AppRoute } from "../src/routes.ts";
import { htmlClass, initial } from "../src/ui/theme.ts";

const at = (url: string) =>
  Layer.mergeAll(Router.memory({ routes: AppRoute, url }), TestHost.layer());

const play = HtmlPlay.make(App, Router.props(AppRoute));

const navigate = (href: string) => Effect.flatMap(Router.Router, (router) => router.navigate(href));

const heading = (name: string) => HtmlLocator.role("heading", { name, level: 1 });

// The link of the section's own navigation to the page being shown.
const current = Locator.inside(
  HtmlLocator.role("navigation", { name: "Section" }),
  Locator.attr("aria-current", "page"),
);

// A choice of the picker beside the page.
const choice = (group: string, name: string) =>
  Locator.inside(
    Locator.inside(HtmlLocator.role("complementary"), HtmlLocator.role("group", { name: group })),
    HtmlLocator.role("button", { name }),
  );

const tokens = (classes: string) => classes.split(" ").sort();

const pages = [
  { path: "/ui", title: "Overview", heading: "Effect UI's components, drawn with StyleX" },
  { path: "/ui/button", title: "Button", heading: "Button" },
  { path: "/ui/dialog", title: "Dialog", heading: "Dialog" },
  { path: "/ui/select", title: "Select", heading: "Select" },
];

describe("the /ui section", () => {
  it.layer(at("/ui"), { buildPerTest: true })((it) => {
    it.effect("shows each page in its own shell, titled and with its link marked current", () =>
      Effect.gen(function* () {
        const app = yield* play;

        for (const page of pages) {
          yield* navigate(page.path);
          yield* app.expect(heading(page.heading)).toExist();
          yield* app.expect(current).toHaveCount(1);
          yield* app.expect(current).toHaveText(page.title);
          expect(app.root.head().title, page.path).toBe(`${page.title} · @kutur-kit/ui`);
          // The classic pages' links are not drawn here.
          yield* app.expect(HtmlLocator.role("navigation", { name: "Components" })).toBeAbsent();
        }
      }),
    );

    it.effect("answers a page the section does not have as the gallery does", () =>
      Effect.gen(function* () {
        const app = yield* play;

        yield* navigate("/ui/tooltip");
        yield* app.expect(heading("Not found")).toExist();
        expect(app.root.head<HtmlHead.HtmlHead>().html.class).toEqual([]);
      }),
    );

    it.effect("writes the picked theme on <html>, and keeps it from page to page", () =>
      Effect.gen(function* () {
        const app = yield* play;
        const written = () => [...app.root.head<HtmlHead.HtmlHead>().html.class].sort();

        yield* app.expect(choice("Scheme", "System")).toHaveAttribute("aria-pressed", "true");
        expect(written()).toEqual(tokens(htmlClass(initial)));

        yield* app.click(choice("Scheme", "Dark"));
        yield* app.click(choice("Accent", "Violet"));
        yield* app.click(choice("Radius", "16"));
        yield* app.click(choice("Density", "Compact"));

        const picked = {
          scheme: "dark",
          accent: "violet",
          corner: "full",
          density: "compact",
        } as const;

        yield* app.expect(choice("Accent", "Violet")).toHaveAttribute("aria-pressed", "true");
        yield* app.expect(choice("Accent", "Blue")).toHaveAttribute("aria-pressed", "false");
        expect(written()).toEqual(tokens(htmlClass(picked)));
        // Each choice is a class of its own: the four differ from the defaults'.
        expect(written()).not.toEqual(tokens(htmlClass(initial)));

        yield* navigate("/ui/select");
        yield* app.expect(heading("Select")).toExist();
        expect(written()).toEqual(tokens(htmlClass(picked)));

        // The classic pages take none of it.
        yield* navigate("/button");
        yield* app.expect(HtmlLocator.role("navigation", { name: "Components" })).toExist();
        expect(written()).toEqual([]);
      }),
    );
  });
});
