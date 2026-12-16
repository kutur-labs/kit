// The page's entry in a browser: each attack is a page of its own, mounted in its own element.
// What a view threw is kept by the attack's name: effect/ui leaves such a view out of the page.
import { Effect, Layer, Schema } from "effect";
import { BrowserHost, Html } from "effect/ui/html";

import { attacks, type Keep } from "./attacks.ts";

const thrown: Record<string, string> = {};

// What the test reads: written again for each view that threw, whenever it is drawn.
const told = () => {
  told();
};

for (const [name, attack] of Object.entries(attacks)) {
  const root = document.body.appendChild(document.createElement("div"));

  root.dataset["attack"] = name;

  const Page = Html.component({
    name: "Attack",
    model: Schema.Struct({}),
    message: Schema.Never,
  }).make({
    init: () => ({}),
    update: ($) => $.model,
    view: (h) => {
      const keep: Keep = (run) => {
        try {
          return run();
        } catch (cause) {
          thrown[name] = cause instanceof Error ? `${cause.name}: ${cause.message}` : String(cause);
          told();

          throw cause;
        }
      };

      return keep(() => h.div.children(attack.draw(h, keep)));
    },
  });

  // oxlint-disable-next-line kit/no-manual-effect-runtime-in-tests -- this is an app's entry, not a test: an app runs its effect here
  Effect.runFork(Layer.launch(BrowserHost.mount(Page, {}, root)));
}

document.body.dataset["thrown"] = JSON.stringify(thrown);
