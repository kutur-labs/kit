import { Route } from "@effect/ui";
import { Schema } from "effect";

import { entries } from "./catalog.ts";

/**
 * The pages that show one component each, by path: `/button` is Button's. The catalog lists
 * them, by family.
 */
export const ComponentPage = Schema.Literals(entries.map(({ page }) => page));

export type ComponentPage = typeof ComponentPage.Type;

/**
 * `/` is the overview and `/<page>` shows one component. A path that names no page fails to
 * decode as one, and resolves to NotFound.
 */
export const AppRoute = Route.union({
  Home: Route.make("/"),
  Component: Route.make("/:page", { params: { page: ComponentPage } }),
  NotFound: Route.make("/*"),
});

export type AppRoute = typeof AppRoute.Type;
