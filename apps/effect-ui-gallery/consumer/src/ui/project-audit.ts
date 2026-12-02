// The components README's dialog, mounted in Chromium and audited: the installed components draw
// @effect/ui-kit's Dialog with the app's own builders, styled by the CSS their modules insert.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { audit, inlineOverrides, recordMotion } from "@kutur-kit/effect-ui-stylex/testing";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import "@kutur-kit/effect-ui-stylex/reset.css";

import { Project } from "./project.ts";
import { bodyClass, htmlClass } from "./theme.ts";

recordMotion();

// As the README's Setup has it, so the colors follow each variation's scheme.
document.documentElement.className = htmlClass("system");

document.body.className = bodyClass;

const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) => Effect.sync(() => element.remove()),
);

it.live("the delete dialog, drawn by the installed components", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Project, { open: false }, yield* container);

    const title = page.getByRole("heading", { name: "Delete the project?" });
    // Found before the dialog opens, which hides the page behind it from role queries.
    const trigger = page.getByRole("button", { name: "Delete project…" }).element();

    yield* Effect.promise(() => page.elementLocator(trigger).click());
    yield* Effect.promise(() => expect.element(title).toBeVisible());

    // The look has loaded, so the audit measures it and not bare markup: the popup is padded.
    const popup = document.querySelector('[data-dialog-portal] [id$="-popup"]') ?? document.body;

    expect(getComputedStyle(popup).paddingTop).not.toBe("0px");
    expect(yield* Effect.promise(() => audit({ root: "[data-dialog-portal]" }))).toEqual([]);
    expect(inlineOverrides()).toEqual([]);
  }),
);
