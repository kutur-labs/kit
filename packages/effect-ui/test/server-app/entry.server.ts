// The server's entry, which HtmlServerVite answers each page with.
/// <reference types="vite/client" />
/// <reference types="effect/ui/html/HtmlServerViteDocument" />
import * as HtmlServerHttp from "effect/ui/html/HtmlServerHttp";
import { document } from "virtual:effect/ui/document";

import { Page, PageRoute } from "./page.ts";

export default HtmlServerHttp.layerHttp(Page, {
  routes: PageRoute,
  document,
  base: import.meta.env.BASE_URL,
});
