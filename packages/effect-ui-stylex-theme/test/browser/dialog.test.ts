// Runs in Chromium: the themed Dialog's transitions, which key on the transition status
// @effect/ui-kit gives its parts, and the corner button the theme draws.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Project } from "../app/project.ts";
import { container, isClear, media, raised, surfaceOf, transitions } from "./page.ts";

const title = page.getByRole("heading", { name: "Delete the project?" });

// The parts as the page holds them: the popup is the title's parent in the README's view.
const popupOf = (root: Element) => root.querySelector("dialog h2")?.parentElement;

const backdropOf = (root: Element) => root.querySelector("[data-dialog-backdrop]");

const open = (root: Element) =>
  Effect.gen(function* () {
    // Found before the dialog opens, which hides the page behind it from role queries.
    const trigger = page.getByRole("button", { name: "Delete project" }).element();

    yield* Effect.promise(() => page.elementLocator(trigger).click());
    yield* Effect.promise(() => expect.element(title).toBeVisible());
    // At rest: the first frame's look is gone, and the fade and the scale have run.
    yield* Effect.promise(() =>
      expect
        .poll(() => {
          const { opacity, scale } = getComputedStyle(popupOf(root) ?? root);

          return `${opacity} ${scale}`;
        })
        .toBe("1 none"),
    );
  });

// motion.slow on the way in and motion.instant on the way out. Under reduced motion the parts
// still fade and no longer scale.
const fade = (duration: string) => [`opacity ${duration}`];

const fadeAndScale = (duration: string) =>
  media.reducedMotion ? fade(duration) : [`opacity ${duration}`, `scale ${duration}`];

it.live("fades and scales the popup in and out faster, and fades the backdrop with it", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const { drain } = yield* transitions;

    yield* BrowserHost.mountEffect(Project, {}, root);
    yield* open(root);

    const popup = popupOf(root);
    const backdrop = backdropOf(root);
    const entered = drain();

    expect(entered(popup)).toEqual(fadeAndScale("0.2s"));
    expect(entered(backdrop)).toEqual(fade("0.2s"));
    expect(surfaceOf(popup ?? root)).toEqual(raised());

    const pressed = performance.now();

    yield* Effect.promise(() => page.getByRole("button", { name: "Cancel" }).click());
    yield* Effect.promise(() => expect.element(title).not.toBeInTheDocument());

    const left = drain();

    expect(left(popup)).toEqual(fadeAndScale("0.1s"));
    expect(left(backdrop)).toEqual(fade("0.1s"));
    // @effect/ui-kit kept the dialog in the page until the popup's exit had played.
    expect(performance.now() - pressed).toBeGreaterThanOrEqual(90);
  }),
);

it.live("draws the corner button quiet, in the popup's top corner at its end", () =>
  Effect.gen(function* () {
    for (const dir of ["ltr", "rtl"] as const) {
      const root = yield* container(dir);

      yield* BrowserHost.mountEffect(Project, {}, root);
      yield* open(root);

      const corner = page.getByRole("button", { name: "Close" }).element();
      const cancel = page.getByRole("button", { name: "Cancel" }).element();
      const box = corner.getBoundingClientRect();
      const around = (popupOf(root) ?? root).getBoundingClientRect();
      // From the popup's end edge to the button's, on the side the direction puts the end.
      const fromEnd = dir === "ltr" ? around.right - box.right : box.left - around.left;

      expect(box.top - around.top, dir).toBeGreaterThan(0);
      expect(box.top - around.top, dir).toBeLessThan(24);
      expect(fromEnd, dir).toBeGreaterThan(0);
      expect(fromEnd, dir).toBeLessThan(24);
      // Quiet, with no fill, beside the dialog's other close button, which has the Button's.
      // Forced colors keep a color's alpha.
      expect(isClear(getComputedStyle(corner).backgroundColor), dir).toBe(true);
      expect(isClear(getComputedStyle(cancel).backgroundColor), dir).toBe(false);

      yield* Effect.promise(() => page.elementLocator(corner).click());
      yield* Effect.promise(() => expect.element(title).not.toBeInTheDocument());
      root.remove();
    }
  }),
);
