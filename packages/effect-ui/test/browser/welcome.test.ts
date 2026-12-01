// A page's own check in Chromium, as the documentation shows it: the page answers, and its look
// passes the audit in each variation the config runs.

import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { audit, inlineOverrides, recordMotion } from "@kutur-kit/effect-ui-stylex/testing";
import { hairline } from "@kutur-kit/effect-ui/testing";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import "@kutur-kit/effect-ui-stylex/reset.css";

import { Welcome } from "../guide/welcome.ts";

// Before the app renders: it logs what moves, for the audit's `motion` rule.
recordMotion();

const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) => Effect.sync(() => element.remove()),
);

it.live("the welcome page saves a name, and passes the audit", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Welcome, {}, yield* container);

    yield* Effect.promise(() => page.getByRole("textbox", { name: "Name" }).fill("Ada"));
    yield* Effect.promise(() => page.getByRole("button", { name: "Save" }).click());
    yield* Effect.promise(() =>
      expect.element(page.getByRole("status")).toHaveTextContent("Saved as Ada."),
    );

    // `hairline` names the package's fields, which rest at a faint edge on a fill of their own.
    expect(yield* Effect.promise(() => audit({ hairline }))).toEqual([]);
    // No class sets a property that @effect/ui-kit declares inline on the same element.
    expect(inlineOverrides()).toEqual([]);
  }),
);
