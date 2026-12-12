import type { Assets } from "virtual:server-rendering/assets";

import { HtmlServer } from "effect/ui/html";
import { href } from "virtual:strict-css";

/** The id of the element the app renders into, which the client entry hydrates. */
export const rootId = "root";

/** The id of the script that holds the state the server rendered with. */
export const stateId = "state";

/**
 * The document around a page the server rendered. The stylesheets come before any script, so the
 * page paints styled. `rendered`'s fields are escaped by Effect UI, and `assets` holds the build's
 * own file names.
 */
export const documentOf = <Model>(rendered: HtmlServer.Rendered<Model>, assets: Assets): string =>
  [
    "<!doctype html>",
    `<html ${rendered.htmlAttributes}>`,
    "<head>",
    '<meta charset="utf-8">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="color-scheme" content="light dark">',
    rendered.head,
    ...assets.stylesheets.map((address) => `<link rel="stylesheet" href="${address}">`),
    // The looks' stylesheet, from the same build as every class in the HTML.
    `<link rel="stylesheet" href="${href}">`,
    ...assets.preloads.map((href) => `<link rel="modulepreload" href="${href}">`),
    "</head>",
    `<body ${rendered.bodyAttributes}>`,
    `<div id="${rootId}">${rendered.html}</div>`,
    `<script type="application/json" id="${stateId}">${HtmlServer.serializeState(rendered.state)}</script>`,
    ...assets.scripts.map((src) => `<script type="module" src="${src}"></script>`),
    "</body>",
    "</html>",
  ].join("\n");
