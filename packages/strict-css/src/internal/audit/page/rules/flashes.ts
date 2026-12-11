// WCAG 2.3.1 across the boxes on screen together. The build counts each animation by its stops
// and adds up the rows that repeat over the app (`owed.ts`); it does not see durations a view
// writes inline, `element.animate()`, or where on screen flashing boxes are. Here every animation
// still running in scope after the page settled (CSS animations, transitions and Web Animations)
// is paused and sought through one second in steps of 1000/60 ms, all at once, and each animated
// box's fill over what is behind it, through its opacity, is read at each step. For each field of
// 341×256 CSS px (WCAG's 10° of view at 1024×768), the boxes that change in it are averaged by
// area: more than three flashes in the second (8 changes, by the build's own definition in
// `flash.ts`) over more than a quarter of the field is a finding. Every animation is put back
// as it was, its time and its play state, when the rule ends.

import type { Page } from "../dom.ts";

import * as Effect from "effect/Effect";

import { luminance } from "../../../color.ts";
import { bright, tooMany, turnsOf } from "../../../flash.ts";
import { Flashes, FlashesReason } from "../../finding.ts";
import { describe, Dom, faded, over } from "../dom.ts";
import { alphaOf, behind } from "../paint.ts";

const steps = 60;

const field = { width: 341, height: 256 } as const;

// A quarter of the field: WCAG's 0.006 steradian at a viewing distance of 1024×768.
const quarter = 21_824;

interface Held {
  readonly animation: Animation;
  readonly time: CSSNumberish | null;
  readonly paused: boolean;
}

// What a box shows, as a relative luminance: its fill over what is behind it, through its
// opacity and its ancestors'.
const lightOf = (page: Page, element: Element): number => {
  const parent = element.parentElement;
  const backdrop = parent === null ? page.pageCanvas : behind(page, parent);
  const below = backdrop instanceof Element ? page.pageCanvas : backdrop;
  const fill = page.rgba(getComputedStyle(element).backgroundColor);

  return luminance(over(faded(fill, alphaOf(element)), below));
};

interface Box {
  readonly element: Element;
  readonly rect: DOMRect;
  readonly lights: ReadonlyArray<number>;
}

const overlap = (rect: DOMRect, x: number, y: number): number =>
  Math.max(0, Math.min(rect.right, x + field.width) - Math.max(rect.left, x)) *
  Math.max(0, Math.min(rect.bottom, y + field.height) - Math.max(rect.top, y));

export const flashes = Effect.fn("Audit.rule.Flashes")(function* () {
  const page = yield* Dom;

  const running = page.regions
    .flatMap((region) => region.getAnimations({ subtree: true }))
    .filter((animation) => {
      const target = animation.effect instanceof KeyframeEffect ? animation.effect.target : null;

      // An animation a scroll drives is sought by its progress, which no time steps through.
      return (
        animation.timeline === document.timeline &&
        animation.playState === "running" &&
        target !== null &&
        page.isInScope(target) &&
        page.isLive(target)
      );
    });

  if (running.length === 0) return [];

  const boxes = yield* Effect.acquireUseRelease(
    Effect.sync(() =>
      running.map((animation): Held => {
        const held = {
          animation,
          time: animation.currentTime,
          paused: animation.playState === "paused",
        };

        animation.pause();

        return held;
      }),
    ),
    (held) =>
      Effect.sync(() => {
        const targets = [
          ...new Set(
            held.flatMap(({ animation }) =>
              animation.effect instanceof KeyframeEffect && animation.effect.target !== null
                ? [animation.effect.target]
                : [],
            ),
          ),
        ];

        const lights = new Map(targets.map((target) => [target, Array.of<number>()]));

        for (let step = 0; step <= steps; step += 1) {
          for (const { animation, time } of held) {
            animation.currentTime = Number(time ?? 0) + (step * 1000) / steps;
          }

          for (const target of targets) lights.get(target)?.push(lightOf(page, target));
        }

        return targets.flatMap((element): ReadonlyArray<Box> => {
          const series = lights.get(element) ?? [];

          return turnsOf(series, true, bright) === 0
            ? []
            : [{ element, rect: element.getBoundingClientRect(), lights: series }];
        });
      }),
    (held) =>
      Effect.sync(() => {
        for (const { animation, time, paused } of held) {
          animation.currentTime = time;

          if (!paused) animation.play();
        }
      }),
  );

  // The fields worth reading: one at each corner a changing box gives.
  const fields = boxes.flatMap(({ rect }) =>
    [rect.left, rect.right - field.width].flatMap((x) =>
      [rect.top, rect.bottom - field.height].map((y) => ({ x, y })),
    ),
  );

  const found = fields.flatMap(({ x, y }) => {
    const inside = boxes.flatMap((box) => {
      const area = overlap(box.rect, x, y);

      return area > 0 ? [{ box, area }] : [];
    });

    const area = inside.reduce((sum, each) => sum + each.area, 0);

    if (area <= quarter) return [];

    const mean = Array.from(
      { length: steps + 1 },
      (_, step) =>
        inside.reduce((sum, { box, area: part }) => sum + (box.lights[step] ?? 0) * part, 0) / area,
    );

    const changes = turnsOf(mean, true, bright);

    return changes < tooMany ? [] : [{ x, y, area, changes, inside }];
  });

  // The busiest field, one finding: what lies in it is what to slow.
  const [worst] = [...found].sort((a, b) => b.changes * b.area - a.changes * a.area);

  if (worst === undefined) return [];
  const [first] = worst.inside;
  const at = first === undefined ? "the page" : describe(first.box.element);
  const elements = worst.inside.map(({ box }) => describe(box.element));

  return [
    new Flashes({
      at,
      pseudo: null,
      wcag: ["2.3.1"],
      reason: FlashesReason.cases.General.make({
        changes: worst.changes,
        area: worst.area,
        field: { x: worst.x, y: worst.y, ...field },
        elements,
      }),
      message: `${elements.join(", ")} change ${worst.changes} times in one second together, over ${Math.round(worst.area)} CSS px² of one field of 341×256 px, which is more than three flashes over more than a quarter of it (WCAG 2.3.1). Slow them, or make them change less.`,
    }),
  ];
});
