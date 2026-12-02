import { layerHttp } from "@effect/ui/html/HtmlServerHttp";
import { HttpRouter } from "effect/http";
import assets from "virtual:server-rendering/assets";

import { App } from "./app.ts";
import { documentOf } from "./document.ts";
import { AppRoute } from "./routes.ts";

// Renders the page at each request's URL: a 404 for a path with no page, a redirect to a path's
// canonical form, and otherwise the document with the state the browser hydrates from.
const Pages = layerHttp(App, {
  routes: AppRoute,
  document: (rendered) => documentOf(rendered, assets),
});

const { handler } = HttpRouter.toWebHandler(Pages, { disableLogger: true });

/** What a host calls with each request that names no file of the client build. */
export default { fetch: (request: Request): Promise<Response> => handler(request) };
