// A page's own check in Chromium, as the documentation shows it: the page answers, and its look
// passes the audit in each variation the config runs.

import { layer } from "@effect/vitest";
import * as EffectUiAudit from "@kutur-kit/effect-ui/audit";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { Effect, Layer } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page } from "vitest/browser";

import "@kutur-kit/effect-ui/reset.css";

import { Welcome } from "../guide/welcome.ts";

const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) => Effect.sync(() => element.remove()),
);

// The audit in the test's page, from the package's preset: its fields, the attributes
// effect/ui/kit marks an entry or a state with, and what it writes inline in some states only.
// The page is held to what its looks state, as the plugin serves it.
const audited = Layer.mergeAll(
  Audit.layerVitest,
  Audit.layerStatementsServer(),
  Audit.layerDefaults(EffectUiAudit.preset),
);

// Each test builds the layer, and with it a recorder of motion, before it draws.
layer(audited, { buildPerTest: true })("the welcome page", (it) => {
  it.effect("saves a name, and passes the audit", () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Welcome, {}, yield* container);

      yield* Effect.promise(() => page.getByRole("textbox", { name: "Name" }).fill("Ada"));
      yield* Effect.promise(() => page.getByRole("button", { name: "Save" }).click());
      yield* Effect.promise(() =>
        expect.element(page.getByRole("status")).toHaveTextContent("Saved as Ada."),
      );

      yield* Audit.check();
    }),
  );
});
