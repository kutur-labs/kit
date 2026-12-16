// A server with no plugin: the style modules run where they are imported, and `Sheet.css()` is
// the stylesheet of everything they made. An app that mounts in a browser provides
// `Render.layer`, so a view that threw a `StyleError` is reported and not left out of the page
// in silence.
import * as Render from "@kutur-kit/strict-css/effect-ui/Render";
import * as Sheet from "@kutur-kit/strict-css/Sheet";
import * as Effect from "effect/Effect";
import * as Schema from "effect/Schema";
import * as Html from "effect/ui/html/Html";
import * as HtmlServer from "effect/ui/html/HtmlServer";

import { Tabs } from "./tabs.ts";

export const App = Html.component({
  name: "Static",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({
  init: () => ({}),
  update: ($) => $.model,
  view: (h) =>
    h.main.children(Tabs(h, { names: ["One", "Two"], selected: "One", variant: undefined })),
});

/**
 * The page with its stylesheet inline. `Sheet.css()` is read after the render: a style module
 * the page imports has run by then, and its rules are in the text.
 */
export const page = HtmlServer.renderToHtml(App, {}).pipe(
  Render.strict,
  Effect.map(
    (rendered) =>
      `<!doctype html><html><head><style>${Sheet.css()}</style></head><body>${rendered.html}</body></html>`,
  ),
);

/**
 * For the app's runtime in a browser: a `StyleError` a view throws there is thrown again from a
 * task of its own, as an uncaught error, or given to the function passed here.
 */
export const reported: Array<string> = [];

export const StyleErrors = Render.layer((error, path) => {
  reported.push(`${path}: ${error.message}`);
});
