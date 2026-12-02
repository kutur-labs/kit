import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { audit, inlineOverrides, recordMotion } from "@kutur-kit/effect-ui-stylex/testing";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import "@kutur-kit/effect-ui-stylex/reset.css";

import { Project, styles } from "./dialog.ts";

recordMotion();

const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) => Effect.sync(() => element.remove()),
);

// Every class the popup had while it was in the page, in order and without repeats.
const popupClasses = Effect.acquireRelease(
  Effect.sync(() => {
    const seen: Array<string> = [];

    const observer = new MutationObserver(() => {
      const popup = document.querySelector("[data-dialog-portal] h2")?.parentElement;

      if (popup != null && seen.at(-1) !== popup.className) seen.push(popup.className);
    });

    observer.observe(document.body, { subtree: true, childList: true, attributeFilter: ["class"] });

    return { seen, observer };
  }),
  ({ observer }) => Effect.sync(() => observer.disconnect()),
);

it.live("the delete dialog", () =>
  Effect.gen(function* () {
    const { seen } = yield* popupClasses;
    yield* BrowserHost.mountEffect(Project, {}, yield* container);

    // The portal itself is an empty box: @effect/ui-kit draws the popup over it.
    const title = page.getByRole("heading", { name: "Delete the project?" });
    // Found before the dialog opens, which hides the page behind it from role queries.
    const trigger = page.getByRole("button", { name: "Delete project" }).element();

    yield* Effect.promise(() => page.elementLocator(trigger).click());
    yield* Effect.promise(() => expect.element(title).toBeVisible());

    // The look the app ships has loaded, so audit measures it rather than bare markup, and it
    // waits for the dialog's transition to end.
    expect(
      yield* Effect.promise(() => audit({ root: "[data-dialog-portal]", level: "AA" })),
    ).toEqual([]);
    // No class sets a property that @effect/ui-kit declares inline on the same element.
    expect(inlineOverrides()).toEqual([]);
    expect(trigger.getAttribute("class")).toBe(stylex.attrs(styles.button, styles.pressed).class);

    yield* Effect.promise(() => page.getByRole("button", { name: "Cancel" }).click());
    yield* Effect.promise(() => expect.element(title).not.toBeInTheDocument());

    // The popup entered from its first frame, rested, and left through its exit.
    expect(seen).toEqual([
      stylex.attrs(styles.popup, styles.away, styles.small, styles.roomy).class,
      stylex.attrs(styles.popup, styles.roomy).class,
      stylex.attrs(styles.popup, styles.away, styles.roomy).class,
    ]);
    expect(trigger.getAttribute("class")).toBe(stylex.attrs(styles.button).class);
  }),
);
