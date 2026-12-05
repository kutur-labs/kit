// The page's entry in a browser. It accepts its own update, so an edit of a look draws again
// with no reload.
import { Effect, Fiber, Layer } from "effect";
import { BrowserHost } from "effect/ui/html";

import { Page } from "./view.ts";

const root = document.querySelector("#root");

if (root !== null) {
  // oxlint-disable-next-line kit/no-manual-effect-runtime-in-tests -- this is an app's entry, not a test: an app runs its effect here
  const mounted = Effect.runFork(Layer.launch(BrowserHost.mount(Page, {}, root)));

  if (import.meta.hot) {
    import.meta.hot.accept();

    import.meta.hot.dispose(() => {
      // oxlint-disable-next-line kit/no-manual-effect-runtime-in-tests -- an app's entry: the page that is replaced stops drawing
      Effect.runFork(Fiber.interrupt(mounted));
    });
  }
}
