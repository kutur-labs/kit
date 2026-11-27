// Runs in Chromium: the themed AlertDialog draws the Dialog's look, whose states
// test/browser/dialog.test.ts holds, so this file holds only that the look reaches its parts.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Draft } from "../app/discard.ts";
import { container, isClear, media, raised, surfaceOf, transitions } from "./page.ts";

const title = page.getByRole("heading", { name: "Discard the draft?" });

it.live("centres a popup that fades in over a dimmed page, and leaves faster", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const { drain } = yield* transitions;

    yield* BrowserHost.mountEffect(Draft, {}, root);
    yield* Effect.promise(() => page.getByRole("button", { name: "Discard draft" }).click());
    yield* Effect.promise(() => expect.element(title).toBeVisible());

    const popup = root.querySelector('[role="alertdialog"] h2')?.parentElement ?? root;
    const backdrop = root.querySelector("[data-dialog-backdrop]") ?? root;

    // At rest: the first frame's look is gone, and the fade and the scale have run.
    yield* Effect.promise(() =>
      expect
        .poll(() => `${getComputedStyle(popup).opacity} ${getComputedStyle(popup).scale}`)
        .toBe("1 none"),
    );

    const box = popup.getBoundingClientRect();

    expect(box.left + box.width / 2).toBeCloseTo(innerWidth / 2, 0);
    expect(box.top + box.height / 2).toBeCloseTo(innerHeight / 2, 0);
    expect(isClear(getComputedStyle(backdrop).backgroundColor)).toBe(false);
    expect(surfaceOf(popup)).toEqual(raised());

    // Under reduced motion the popup still fades and no longer scales.
    const entered = drain();

    expect(entered(popup)).toEqual(
      media.reducedMotion ? ["opacity 0.2s"] : ["opacity 0.2s", "scale 0.2s"],
    );
    expect(entered(backdrop)).toEqual(["opacity 0.2s"]);

    yield* Effect.promise(() => page.getByRole("button", { name: "Keep editing" }).click());
    yield* Effect.promise(() => expect.element(title).not.toBeInTheDocument());

    expect(drain()(popup)).toEqual(
      media.reducedMotion ? ["opacity 0.1s"] : ["opacity 0.1s", "scale 0.1s"],
    );
  }),
);
