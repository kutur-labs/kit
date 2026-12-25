// WCAG 2.3.1 across the boxes on screen together. The build counts each animation by its stops
// and adds up the rows that repeat over the app (`owed.ts`); it does not see durations a view
// writes inline, `element.animate()`, or where on screen flashing boxes are. Here every animation
// still running in scope after the page settled (CSS animations, transitions and Web Animations)
// is paused and sought through one second in steps of 1000/60 ms, all at once, and what each
// animated box shows is read at each step: at 9 points across it, the fills of the box and of
// what it holds there, through their opacities, over what is behind it. For each field of
// 341×256 CSS px (WCAG's 10° of view at 1024×768), the boxes that change in it are averaged by
// area: more than three flashes in the second (8 changes, by the build's own definition in
// `flash.ts`) over more than a quarter of the field is a finding, of luminance (`General`) or of
// a saturated red (`Red`). A box that changes as often through a filter or a background image,
// whose pixels no computed style gives, is `Unmeasured`. Every animation is put back as it was,
// its time and its play state, when the rule ends.

import type { Page, Rgba } from "../dom.ts";

import * as Effect from "effect/Effect";

import { luminance } from "../../../color.ts";
import { bright, redness, tooMany, turnsOf } from "../../../flash.ts";
import { Flashes, FlashesReason } from "../../finding.ts";
import { Subject } from "../../protocol.ts";
import { ancestry, Dom, faded, located, over, style } from "../dom.ts";
import { alphaOf, behind } from "../paint.ts";
import { unmeasuredFlashes } from "./unmeasured.ts";

const steps = 60;

const field = { width: 341, height: 256 } as const;

// A quarter of the field: WCAG's 0.006 steradian at a viewing distance of 1024×768.
const quarter = 21_824;

const transparent: Rgba = [0, 0, 0, 0];

interface Held {
  readonly animation: Animation;
  readonly time: CSSNumberish | null;
  readonly paused: boolean;
}

/** What an animated box shows at one step. */
interface Shown {
  /** Relative luminance, averaged over the points read. */
  readonly light: number;
  /** Redness, as `redness` scales it, averaged over the points read. */
  readonly red: number;
  /** The box's opacity and its ancestors', as it shows. */
  readonly alpha: number;
  /** The filters and background images on the way to each point read: what is not measured. */
  readonly unread: string;
  /** The first element that holds one of them. */
  readonly by: { readonly element: Element; readonly kind: "filter" | "image" } | undefined;
}

const points = [1 / 6, 1 / 2, 5 / 6];

// The color at a point of an animated box: the fills of the box and of each box inside it that
// holds the point, nearest last, each through the opacities between it and the box, all through
// the box's own opacity over what is behind it.
const shownBy = (page: Page, target: Element, held: ReadonlyArray<Element>): Shown => {
  const parent = target.parentElement;
  const backdrop = parent === null ? page.pageCanvas : behind(page, parent);
  const below = backdrop instanceof Element ? page.pageCanvas : backdrop;
  const alpha = alphaOf(target);
  const rect = target.getBoundingClientRect();
  const boxes = held.map((element) => ({ element, rect: element.getBoundingClientRect() }));
  const unread = new Map<Element, string>();
  let by: Shown["by"];

  const colors = points.flatMap((x) =>
    points.map((y) => {
      const pointX = rect.left + rect.width * x;
      const pointY = rect.top + rect.height * y;

      const [nearest = target] = boxes
        .flatMap(({ element, rect: box }) =>
          box.left <= pointX && pointX < box.right && box.top <= pointY && pointY < box.bottom
            ? [element]
            : [],
        )
        .reverse();

      const chain = ancestry(nearest);
      const path = chain.slice(0, chain.indexOf(target) + 1).reverse();
      let group = transparent;
      let through = 1;

      for (const element of path) {
        const computed = style(element);

        through *= element === target ? 1 : Number.parseFloat(computed.opacity);

        const kind =
          computed.filter === "none"
            ? computed.backgroundImage === "none"
              ? undefined
              : "image"
            : "filter";

        if (kind !== undefined) {
          by ??= { element, kind };
          unread.set(element, `${computed.filter} ${computed.backgroundImage}`);
        }

        group = over(faded(page.rgba(computed.backgroundColor), through), group);
      }

      return over(faded(group, alpha), below);
    }),
  );

  const mean = (read: (color: Rgba) => number) =>
    colors.reduce((sum, color) => sum + read(color), 0) / colors.length;

  return {
    light: mean(luminance),
    red: mean(redness),
    alpha,
    unread: [...unread.values()].join("|"),
    by,
  };
};

// How many times a series of values changes, a run of changes from one step to the next being one.
const runsOf = (values: ReadonlyArray<string>): number =>
  values.filter(
    (value, index) =>
      index > 0 &&
      value !== values[index - 1] &&
      (index < 2 || values[index - 1] === values[index - 2]),
  ).length;

interface Box {
  readonly element: Element;
  readonly rect: DOMRect;
  readonly lights: ReadonlyArray<number>;
  readonly reds: ReadonlyArray<number>;
}

const overlap = (rect: DOMRect, x: number, y: number): number =>
  Math.max(0, Math.min(rect.right, x + field.width) - Math.max(rect.left, x)) *
  Math.max(0, Math.min(rect.bottom, y + field.height) - Math.max(rect.top, y));

const flashReason = {
  General: FlashesReason.cases.General,
  Red: FlashesReason.cases.Red,
} as const;

export const flashes = Effect.fn("Audit.rule.Flashes")(function* () {
  const page = yield* Dom;

  const running = page.regions
    .flatMap((region) => region.getAnimations({ subtree: true }))
    .filter((animation) => {
      const target = animation.effect instanceof KeyframeEffect ? animation.effect.target : null;

      // An animation a scroll drives is sought by its progress, which no time steps through.
      // A box that blinks may be at opacity 0 now, and a disabled one flashes as much.
      return (
        animation.timeline === document.timeline &&
        animation.playState === "running" &&
        target !== null &&
        page.isInScope(target) &&
        target.checkVisibility({ visibilityProperty: true })
      );
    });

  if (running.length === 0) return [];

  const { boxes, unmeasured } = yield* Effect.acquireUseRelease(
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

        // What each box holds, in the order its boxes paint in the flow.
        const inside = new Map(
          targets.map((target) => [
            target,
            [...target.querySelectorAll("*")].filter((element) => element.checkVisibility()),
          ]),
        );

        const shown = new Map(targets.map((target) => [target, Array.of<Shown>()]));

        for (let step = 0; step <= steps; step += 1) {
          for (const { animation, time } of held) {
            animation.currentTime = Number(time ?? 0) + (step * 1000) / steps;
          }

          for (const target of targets) {
            shown.get(target)?.push(shownBy(page, target, inside.get(target) ?? []));
          }
        }

        const read = targets.map((element) => {
          const series = shown.get(element) ?? [];

          return {
            element,
            rect: element.getBoundingClientRect(),
            lights: series.map(({ light }) => light),
            reds: series.map(({ red }) => red),
            series,
          };
        });

        return {
          boxes: read.filter(
            ({ lights, reds }) => turnsOf(lights, true, bright) > 0 || turnsOf(reds, true) > 0,
          ),
          // A large box that changes often where a filter or an image is on the way.
          unmeasured: read.flatMap(({ element, rect, series }) => {
            const [by] = series.flatMap((each) => each.by ?? []);

            const changes = Math.max(
              runsOf(series.map(({ unread }) => unread)),
              turnsOf(
                series.map(({ alpha }) => alpha),
                true,
              ),
            );

            return by === undefined || rect.width * rect.height <= quarter || changes < tooMany
              ? []
              : unmeasuredFlashes(page, element, by.element, by.kind, changes);
          }),
        };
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
    const within = boxes.flatMap((box) => {
      const area = overlap(box.rect, x, y);

      return area > 0 ? [{ box, area }] : [];
    });

    const area = within.reduce((sum, each) => sum + each.area, 0);

    if (area <= quarter) return [];

    const mean = (of: (box: Box) => ReadonlyArray<number>) =>
      Array.from(
        { length: steps + 1 },
        (_, step) =>
          within.reduce((sum, { box, area: part }) => sum + (of(box)[step] ?? 0) * part, 0) / area,
      );

    const general = turnsOf(
      mean((box) => box.lights),
      true,
      bright,
    );

    const red = turnsOf(
      mean((box) => box.reds),
      true,
    );

    return [
      ...(general < tooMany ? [] : [{ kind: "General" as const, changes: general }]),
      ...(red < tooMany ? [] : [{ kind: "Red" as const, changes: red }]),
    ].map(({ kind, changes }) => ({ kind, x, y, area, changes, within }));
  });

  // The busiest field, one finding: what lies in it is what to slow.
  const [worst] = [...found].sort((a, b) => b.changes * b.area - a.changes * a.area);

  if (worst === undefined) return unmeasured;
  const [first] = worst.within;
  const at = first === undefined ? "the page" : located(first.box.element);
  const elements = worst.within.map(({ box }) => located(box.element));
  const what = worst.kind === "Red" ? "between a saturated red and another color " : "";

  return [
    {
      element: null,
      subject: Subject.cases.Page.make({}),
      finding: new Flashes({
        at,
        pseudo: null,
        wcag: ["2.3.1"],
        reason: flashReason[worst.kind].make({
          changes: worst.changes,
          area: worst.area,
          field: { x: worst.x, y: worst.y, ...field },
          elements,
        }),
        message: `${elements.join(", ")} change ${worst.changes} times ${what}in one second together, over ${Math.round(worst.area)} CSS px² of one field of 341×256 px, which is more than three ${worst.kind === "Red" ? "red " : ""}flashes over more than a quarter of it (WCAG 2.3.1). Slow them, or make them change less.`,
      }),
    },
    ...unmeasured,
  ];
});
