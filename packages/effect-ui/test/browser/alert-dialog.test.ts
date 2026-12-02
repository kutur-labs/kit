// Runs in Chromium: AlertDialog asks with a Dialog's surface and motion, focuses the answer that
// loses nothing, and stays until it is answered.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Discard } from "../app/discard.ts";
import {
  colorOf,
  container,
  eventually,
  fillOf,
  media,
  ringOf,
  settle,
  transitions,
} from "./page.ts";

const question = page.getByRole("heading", { name: "Discard this draft?" });

const popupOf = (root: Element) =>
  root.querySelector<HTMLElement>("[data-dialog-portal] [id$=-popup]");

const opened = Effect.gen(function* () {
  const root = yield* container();

  yield* BrowserHost.mountEffect(Discard, { open: false }, root);

  const trigger = page.getByRole("button", { name: "Discard draft…" }).element();

  yield* Effect.promise(() => page.elementLocator(trigger).click());
  yield* Effect.promise(() => expect.element(question).toBeVisible());
  yield* eventually(() => getComputedStyle(popupOf(root) ?? root).opacity, "1");

  return { root, trigger };
});

const closed = (root: Element) =>
  eventually(() => root.querySelector("[data-dialog-portal]"), null);

it.live(
  "opens as an alert dialog named by its title, focused on the answer that loses nothing",
  () =>
    Effect.gen(function* () {
      const { root } = yield* opened;
      const keep = page.getByRole("button", { name: "Keep editing" });

      yield* Effect.promise(() => expect.element(keep).toHaveFocus());
      expect(root.querySelector("[data-dialog-portal] [id$=-popup]")?.getAttribute("role")).toBe(
        "alertdialog",
      );
      // Opened by a pointer, so no ring until the keyboard moves.
      expect(root.querySelector("[aria-label=Close]")).toBeNull();
    }),
);

it.live("stays open after a press outside, and closes with Escape, focus back on its trigger", () =>
  Effect.gen(function* () {
    const { root, trigger } = yield* opened;

    yield* Effect.promise(() => userEvent.click(document.body, { position: { x: 4, y: 4 } }));
    yield* settle;
    expect(popupOf(root)?.hasAttribute("data-open")).toBe(true);
    expect(root.querySelector("output")?.textContent).toBe("Discarded 0");

    yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
    yield* closed(root);
    expect(document.activeElement).toBe(trigger);
  }),
);

it.live("closes with either answer, and only Discard discards", () =>
  Effect.gen(function* () {
    const first = yield* opened;

    yield* Effect.promise(() => page.getByRole("button", { name: "Keep editing" }).click());
    yield* closed(first.root);
    expect(first.root.querySelector("output")?.textContent).toBe("Discarded 0");
    first.root.remove();

    const second = yield* opened;

    yield* Effect.promise(() => page.getByRole("button", { name: "Discard", exact: true }).click());
    yield* closed(second.root);
    expect(second.root.querySelector("output")?.textContent).toBe("Discarded 1");
  }),
);

it.live("raises a small popup over a scrim, as a Dialog's, and fades it in and out", () =>
  Effect.gen(function* () {
    const { drain } = yield* transitions;
    const { root } = yield* opened;
    const popup = popupOf(root) ?? root;
    const { backgroundColor, borderTopWidth, color } = getComputedStyle(popup);

    expect(drain()(popup)).toEqual(
      media.reducedMotion ? ["opacity 0.22s"] : ["opacity 0.22s", "scale 0.22s"],
    );
    expect(backgroundColor).toBe(fillOf("raised"));
    expect(color).toBe(colorOf("fg"));
    expect(borderTopWidth).toBe("0px");
    expect(popup.getBoundingClientRect().width).toBe(Math.min(384, innerWidth - 32));

    // The keyboard's focus shows the library's ring on the answers.
    yield* Effect.promise(() => userEvent.keyboard("{Tab}"));
    expect(ringOf(document.activeElement ?? root)).toBe("outside");

    yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
    yield* closed(root);
  }),
);
