// The guide's page drawn in Vitest browser mode, and the audit run on it.
import { layer } from "@effect/vitest";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Effect, Schema } from "effect";
import { BrowserHost, Html } from "effect/ui/html";
import { expect } from "vitest";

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

// Each test builds the layer, and with it a recorder of motion, before it draws.
layer(Audit.layerVitest, { buildPerTest: true, excludeTestServices: true })("the page", (it) => {
  it.effect("passes the audit", () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Page, {}, yield* container);

      yield* Audit.check();
    }),
  );

  it.effect("has no target a pointer misses at AA, as data", () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Page, {}, yield* container);

      const findings = yield* Audit.run({ level: "AA", rules: ["Target"] });

      expect(findings.filter(Audit.is(["Target"]))).toEqual([]);
    }),
  );
});
