// The wait for the page to rest: no finite animation running, and no element carrying an
// attribute of `settling`. Infinite animations, such as a spinner, never settle, and a closed
// panel that is `hidden="until-found"` may keep a settling attribute as the look a find-in-page
// reveal starts from.

import type { Scoped } from "./dom.ts";

import * as Effect from "effect/Effect";

import { AuditError, AuditErrorReason } from "../error.ts";
import { describe, nextFrame } from "./dom.ts";

const limit = 5000;

export const targetOf = (animation: Animation) =>
  animation.effect instanceof KeyframeEffect ? animation.effect.target : null;

/**
 * Whether a finite animation runs. An animation on a scroll or a view timeline is at rest where
 * the page is scrolled to; one on no timeline never runs (round keys1: Firefox reported a
 * scroll-driven one as running).
 */
export const isRunning = (animation: Animation) =>
  animation.timeline === document.timeline &&
  (animation.playState === "running" || animation.pending) &&
  Number.isFinite(Number(animation.effect?.getComputedTiming().endTime));

const pending = (scoped: Scoped) => {
  const isSettling = (animation: Animation) => {
    const target = targetOf(animation);

    return isRunning(animation) && (target === null || !scoped.isExcluded(target));
  };

  const animation = document.getAnimations().find(isSettling);

  if (animation !== undefined) {
    const target = targetOf(animation);

    return {
      element: target ?? document.documentElement,
      by: "animating",
      attribute: null,
    } as const;
  }

  for (const attribute of scoped.options.settling ?? []) {
    const marked = [...document.querySelectorAll(`[${attribute}]`)].find(
      (element) => !scoped.isExcluded(element) && element.getAttribute("hidden") !== "until-found",
    );

    if (marked !== undefined) return { element: marked, by: "marked", attribute } as const;
  }

  return undefined;
};

/** Waits a frame at a time until the page rests, and fails with `NotSettled` after 5 seconds. */
export const settle = Effect.fn("Audit.settle")(function* (scoped: Scoped) {
  const deadline = performance.now() + limit;

  // ResizeObserver runs after animation frame callbacks. Let it size newly
  // mounted content and start any resulting transition before we check for rest.
  yield* nextFrame;
  yield* nextFrame;

  for (;;) {
    const found = pending(scoped);

    if (found === undefined) return;

    yield* performance.now() > deadline
      ? Effect.fail(
          new AuditError({
            reason: AuditErrorReason.cases.NotSettled.make({
              at: describe(found.element),
              by: found.by,
              attribute: found.attribute,
            }),
          }),
        )
      : nextFrame;
  }
});
