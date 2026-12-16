// The server's entry: the page as HTML on standard output.
import { Effect } from "effect";
import { HtmlServer } from "effect/ui/html";

import { Page } from "./page.ts";

// oxlint-disable-next-line kit/no-manual-effect-runtime-in-tests -- this is an app's server entry, not a test: it runs its effect here
const { html, failures } = await Effect.runPromise(HtmlServer.renderToHtml(Page, {}));

if (failures.length > 0) throw new Error(`The page drew with ${failures.length} failures.`);

process.stdout.write(html);
