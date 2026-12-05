// The page's entry on a server: its HTML, and the stylesheet's address from the same build.
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";
import { href } from "virtual:strict-css";

import { Page } from "./view.ts";

/** The page's HTML, as a server sends it inside a document that links `href`. */
export const render = (): Promise<string> =>
  // oxlint-disable-next-line kit/no-manual-effect-runtime-in-tests -- this is an app's server entry, not a test: a request handler runs its effect here
  Effect.runPromise(Effect.map(HtmlServer.renderToHtml(Page, {}), ({ html }) => html));

export { href };
