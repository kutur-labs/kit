// What the tests of the anchored popups share: how an arrow sits, as the browser lays it out, and
// the CSS animations that start, for the popups that enter through one.
import { Effect } from "effect";

type Edge = "top" | "bottom" | "left" | "right";

const opposite = { top: "bottom", bottom: "top", left: "right", right: "left" } as const;

/**
 * The physical side of its trigger a popup is on, from the `data-side` @effect/ui-kit writes on
 * it, which is logical for the two inline sides.
 */
export const sideOf = (popup: Element): Edge => {
  const side = popup.getAttribute("data-side");
  const rtl = getComputedStyle(popup).direction === "rtl";

  if (side === "inline-start") {
    return rtl ? "right" : "left";
  }

  if (side === "inline-end") {
    return rtl ? "left" : "right";
  }

  return side === "top" || side === "left" || side === "right" ? side : "bottom";
};

/** The popup's edge that faces its trigger, where an arrow belongs and where it points away from. */
export const facing = (popup: Element): Edge => opposite[sideOf(popup)];

/**
 * Where an arrow is: the edge of `popup` its centre lies on, to within 2px, and the way its
 * corner between the two sides the theme draws an edge on, the top and the left, points once the
 * arrow is turned.
 */
export const arrowAt = (arrow: Element, popup: Element) => {
  const box = arrow.getBoundingClientRect();
  const around = popup.getBoundingClientRect();
  const x = box.left + box.width / 2;
  const y = box.top + box.height / 2;

  const edges = (
    [
      ["top", Math.abs(y - around.top)],
      ["bottom", Math.abs(y - around.bottom)],
      ["left", Math.abs(x - around.left)],
      ["right", Math.abs(x - around.right)],
    ] as const
  ).flatMap(([edge, distance]) => (distance <= 2 ? [edge] : []));

  // The corner at (-1, -1) from the centre, turned clockwise by the computed `rotate`.
  const turn = (Number.parseFloat(getComputedStyle(arrow).rotate) || 0) * (Math.PI / 180);
  const tipX = Math.round(-Math.cos(turn) + Math.sin(turn));
  const tipY = Math.round(-Math.sin(turn) - Math.cos(turn));
  const tip = tipY < 0 ? "top" : tipY > 0 ? "bottom" : tipX < 0 ? "left" : "right";

  return { edges, tip: tipX !== 0 && tipY !== 0 ? "a corner" : tip };
};

type Started = Readonly<{ target: EventTarget | null; changes: ReadonlyArray<string> }>;

// What a keyframe holds beside the properties it sets.
const timing = new Set(["offset", "computedOffset", "easing", "composite"]);

/**
 * Every CSS animation that starts in the page while a test runs. `drain` takes the ones since the
 * last call and returns a function that gives those of one element, as each property their
 * keyframes change with the animation's duration in milliseconds: `opacity 150`.
 */
export const animations = Effect.acquireRelease(
  Effect.sync(() => {
    const started: Array<Started> = [];

    const record = (event: AnimationEvent) => {
      const running =
        event.target instanceof Element
          ? event.target
              .getAnimations()
              .filter(
                (animation) =>
                  animation instanceof CSSAnimation &&
                  animation.animationName === event.animationName,
              )
          : [];

      started.push({
        target: event.target,
        changes: running.flatMap((animation) => {
          const effect = animation.effect instanceof KeyframeEffect ? animation.effect : null;
          const duration = effect?.getTiming().duration;

          return [
            ...new Set(
              (effect?.getKeyframes() ?? []).flatMap((keyframe) =>
                Object.keys(keyframe).filter((key) => !timing.has(key)),
              ),
            ),
          ].map((property) => `${property} ${String(duration)}`);
        }),
      });
    };

    document.addEventListener("animationstart", record);

    return {
      drain: () => {
        const taken = started.splice(0);

        return (element: Element | null | undefined) =>
          taken
            .filter(({ target }) => target === element)
            .flatMap(({ changes }) => changes)
            .sort();
      },
      stop: () => {
        document.removeEventListener("animationstart", record);
      },
    };
  }),
  ({ stop }) => Effect.sync(stop),
);
