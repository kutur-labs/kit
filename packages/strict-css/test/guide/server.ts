// A server's entry in an app built with the plugin: the page's HTML in a document that links the
// stylesheet of the same build. `virtual:strict-css` is the plugin's module, and its types are
// `@kutur-kit/strict-css/client`.
import * as Render from "@kutur-kit/strict-css/effect-ui/Render";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as HtmlServer from "effect/ui/html/HtmlServer";
import { href } from "virtual:strict-css";

import { view } from "./page.ts";

const App = Html.component({ name: "App", model: Schema.Struct({}), message: Schema.Never }).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) => h.main.children(view(h)),
});

const template = `<!doctype html><html><head><link rel="stylesheet" href="${href}" /></head><body><div id="app"><!--app-html--></div></body></html>`;

/**
 * The document, or a `StyleError.StyleError`: effect/ui leaves a view that threw out of the page and
 * lists the error, and `Render.strict` fails the render with it.
 */
export const document = HtmlServer.renderToHtml(App, {}).pipe(
  Render.strict,
  Effect.map((rendered) => HtmlServer.document(template, rendered)),
);
