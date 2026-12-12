// The guide's page drawn in Vitest browser mode, and the audit run on it.
import { layer } from "@effect/vitest";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Effect, Layer, Schema } from "effect";
import { BrowserHost, Html } from "effect/ui/html";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { view } from "../page.ts";

const Page = Html.component({
  name: "Page",
  model: Schema.Struct({}),
  message: Schema.Never,
}).make({ init: () => ({}), update: ($) => $.model, view: (h) => view(h) });

// The element the page is drawn in, taken out when the test ends.
const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("main"))),
  (element) => Effect.sync(() => element.remove()),
);

// The host, which reads the page's pixels through Vitest's screenshots, and the statements the
// plugin serves: what the page's style modules state, read on each run.
const audited = Layer.mergeAll(Audit.layerVitest(page), Audit.layerStatementsServer());

// Each test builds the layer, and with it a recorder of motion, before it draws.
layer(audited, { buildPerTest: true })("the page", (it) => {
  it.effect("passes the audit", () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Page, {}, yield* container);

      yield* Audit.check();
    }),
  );

  it.effect("has no target a pointer misses at AA, as data", () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Page, {}, yield* container);

      expect(yield* Audit.run({ level: "AA", rules: ["Target"] })).toEqual([]);
    }),
  );
});
