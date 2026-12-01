import { Route } from "@effect/ui";
import { Option, Schema } from "effect";

import { pageAt } from "./pages.ts";

// A path that names no page fails to decode here, and resolves to NotFound.
const Slug = Schema.String.check(
  Schema.makeFilter((slug) => Option.isSome(pageAt(slug)) || "a component with a page"),
);

/** The pages of the `/ui` section, which shows `@kutur-kit/ui`, each a component of that package. */
export const UiPage = Schema.Literals(["button", "dialog", "select"]);

export type UiPage = typeof UiPage.Type;

/**
 * `/` lists the components, `/<slug>` shows one, and anything else is not found. `/ui` and
 * `/ui/<page>` are the section that shows `@kutur-kit/ui`, in a shell of its own.
 */
export const AppRoute = Route.union({
  Home: Route.make("/"),
  Ui: Route.make("/ui"),
  UiComponent: Route.make("/ui/:page", { params: { page: UiPage } }),
  Component: Route.make("/:slug", { params: { slug: Slug } }),
  NotFound: Route.make("/*"),
});

export type AppRoute = typeof AppRoute.Type;
