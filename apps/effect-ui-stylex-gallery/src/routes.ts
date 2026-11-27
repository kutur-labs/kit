import { Route } from "@effect/ui";
import { Option, Schema } from "effect";

import { pageAt } from "./pages.ts";

// A path that names no page fails to decode here, and resolves to NotFound.
const Slug = Schema.String.check(
  Schema.makeFilter((slug) => Option.isSome(pageAt(slug)) || "a component with a page"),
);

/** `/` lists the components, `/<slug>` shows one, and anything else is not found. */
export const AppRoute = Route.union({
  Home: Route.make("/"),
  Component: Route.make("/:slug", { params: { slug: Slug } }),
  NotFound: Route.make("/*"),
});

export type AppRoute = typeof AppRoute.Type;
