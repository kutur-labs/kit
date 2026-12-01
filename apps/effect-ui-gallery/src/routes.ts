import { Route } from "@effect/ui";
import { Schema } from "effect";

/** The pages that show one component each, by path: `/button` is Button's. */
export const ComponentPage = Schema.Literals(["button", "dialog", "field", "input", "select"]);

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
