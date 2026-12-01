import { Route } from "@effect/ui";
import { Schema } from "effect";

/** The pages that show one component each, by path: `/button` is Button's. */
export const ComponentPage = Schema.Literals([
  "accordion",
  "alert-dialog",
  "autocomplete",
  "avatar",
  "button",
  "calendar",
  "checkbox",
  "checkbox-group",
  "collapsible",
  "combobox",
  "date-field",
  "date-picker",
  "dialog",
  "drawer",
  "field",
  "fieldset",
  "file-drop",
  "form",
  "input",
  "menu",
  "menubar",
  "meter",
  "navigation-menu",
  "number-field",
  "otp-field",
  "popover",
  "preview-card",
  "progress",
  "radio-group",
  "range-calendar",
  "scroll-area",
  "select",
  "separator",
  "slider",
  "switch",
  "tabs",
  "toast",
  "toggle",
  "toggle-group",
  "toolbar",
  "tooltip",
  "virtual-list",
]);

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
