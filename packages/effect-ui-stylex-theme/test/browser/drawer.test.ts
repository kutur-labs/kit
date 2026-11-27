// Runs in Chromium: the themed Drawer's sheet by the edge it swipes to, its slide, which keys on
// the transition status @effect/ui-kit gives the popup, how it follows a swipe, and the page a
// DrawerProvider steps back.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Filters } from "../app/filters.ts";
import { container, media, raised, surfaceOf, transitions } from "./page.ts";

const title = page.getByRole("heading", { name: "Filters" });

const popupOf = (root: Element) => root.querySelector("[data-drawer-popup]") ?? root;

const backdropOf = (root: Element) => root.querySelector("[data-drawer-backdrop]") ?? root;

const indentOf = (root: Element) => root.querySelector('[id$="-indent"]') ?? root;

// How far each of the sheet's edges is from the same edge of the window, rounded.
const gaps = (element: Element) => {
  const box = element.getBoundingClientRect();

  return {
    top: Math.round(box.top),
    bottom: Math.round(innerHeight - box.bottom),
    left: Math.round(box.left),
    right: Math.round(innerWidth - box.right),
  };
};

const open = (root: Element) =>
  Effect.gen(function* () {
    // Found before the drawer opens, which hides the page behind it from role queries.
    const trigger = page.getByRole("button", { name: "Filters" }).element();

    yield* Effect.promise(() => page.elementLocator(trigger).click());
    yield* Effect.promise(() => expect.element(title).toBeVisible());
    // At rest: the slide, or under reduced motion the fade, has run.
    yield* Effect.promise(() =>
      expect
        .poll(() => {
          const { opacity, translate } = getComputedStyle(popupOf(root));

          return `${opacity} ${translate}`;
        })
        .toMatch(/^1 (none|0px( 0px)?)$/),
    );
  });

// Where an element's running `translate` transition takes it, as a direction: the sign of the
// last keyframe's offset along the axis it moves on. `none` while no such transition runs.
const heading = (element: Element) => {
  const running = element
    .getAnimations()
    .find(
      (animation) =>
        animation instanceof CSSTransition && animation.transitionProperty === "translate",
    );

  const frames = running?.effect instanceof KeyframeEffect ? running.effect.getKeyframes() : [];
  // `translate` is one offset, across, or two. With no transition there is none to read.
  const [x = "", y = ""] = String(frames.at(-1)?.["translate"] ?? "").split(" ");
  const across = Number.parseFloat(x) || 0;
  const down = Number.parseFloat(y) || 0;

  if (down !== 0) {
    return down > 0 ? "down" : "up";
  }

  if (across !== 0) {
    return across > 0 ? "right" : "left";
  }

  return "none";
};

// The edges of the window a sheet touches, by the direction a swipe dismisses it in.
const touching = {
  down: ["bottom", "left", "right"],
  up: ["top", "left", "right"],
  left: ["top", "bottom", "left"],
  right: ["top", "bottom", "right"],
} as const;

for (const swipeDirection of ["down", "up", "left", "right"] as const) {
  it.live(`rests the sheet at the edge it swipes ${swipeDirection} to, and slides it there`, () =>
    Effect.gen(function* () {
      const root = yield* container();
      const { drain } = yield* transitions;

      yield* BrowserHost.mountEffect(Filters, { swipeDirection, resizable: false }, root);
      yield* open(root);

      const popup = popupOf(root);
      const backdrop = backdropOf(root);
      const resting = gaps(popup);

      expect(
        (["top", "bottom", "left", "right"] as const).filter((edge) => resting[edge] === 0),
      ).toEqual(touching[swipeDirection]);
      expect(surfaceOf(popup)).toEqual(raised());

      // Twice motion.slow on the way in and motion.slow on the way out. Under reduced motion the
      // sheet fades where it rests and does not move.
      const slide = (duration: string) =>
        media.reducedMotion ? [`opacity ${duration}`] : [`translate ${duration}`];

      const entered = drain();

      expect(entered(popup)).toEqual(slide("0.4s"));
      expect(entered(backdrop)).toEqual(["opacity 0.4s"]);

      yield* Effect.promise(() => page.getByRole("button", { name: "Done" }).click());

      // It leaves the way it came: where its slide is headed, read while it runs, lies off the
      // edge it rests at. Under reduced motion it has no slide.
      yield* Effect.promise(() =>
        expect.poll(() => heading(popup)).toBe(media.reducedMotion ? "none" : swipeDirection),
      );
      yield* Effect.promise(() => expect.element(title).not.toBeInTheDocument());

      const left = drain();

      expect(left(popup)).toEqual(slide("0.2s"));
      expect(left(backdrop)).toEqual(["opacity 0.2s"]);
    }),
  );
}

// A mouse held down, as the swipe's mount reads one: pressed on the title, moved over the page.
const pointer = (target: EventTarget | null, type: string, y: number) =>
  target?.dispatchEvent(
    new PointerEvent(type, {
      bubbles: true,
      cancelable: true,
      composed: true,
      pointerId: 7,
      pointerType: "mouse",
      isPrimary: true,
      button: type === "pointermove" ? -1 : 0,
      buttons: type === "pointerup" ? 0 : 1,
      clientX: 20,
      clientY: y,
    }),
  );

it.live("moves the sheet with a swipe, and fades the backdrop by how far it went", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Filters, { swipeDirection: "down", resizable: false }, root);
    yield* open(root);

    const popup = popupOf(root);
    const backdrop = backdropOf(root);
    const heading = title.element();
    const top = heading.getBoundingClientRect().top;
    const height = popup.getBoundingClientRect().height;

    expect(getComputedStyle(backdrop).opacity).toBe("1");

    pointer(heading, "pointerdown", top + 5);
    pointer(document, "pointermove", top + 20);
    pointer(document, "pointermove", top + 35);

    // 30px down, with the pointer: @effect/ui-kit stops the sheet's transition while it swipes.
    yield* Effect.promise(() => expect.poll(() => gaps(popup).bottom).toBe(-30));
    // @effect/ui-kit marks the backdrop as swiped on its next render, and from then on its fade
    // follows the pointer without a transition.
    yield* Effect.promise(() =>
      expect.poll(() => getComputedStyle(backdrop).transitionDuration).toBe("0s"),
    );
    yield* Effect.promise(() =>
      expect.poll(() => Number(getComputedStyle(backdrop).opacity)).toBeCloseTo(1 - 30 / height, 2),
    );

    pointer(document, "pointerup", top + 35);

    // Let go short of a dismissal, the sheet settles back.
    yield* Effect.promise(() => expect.poll(() => gaps(popup).bottom).toBe(0));
    expect(getComputedStyle(backdrop).opacity).toBe("1");
  }),
);

it.live("steps the page back from an open drawer, over a dimmed background", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Filters, { swipeDirection: "down", resizable: false }, root);

    const indent = indentOf(root);
    const background = indent.previousElementSibling ?? root;
    const width = indent.getBoundingClientRect().width;

    expect(getComputedStyle(background).opacity).toBe("0");

    yield* open(root);
    yield* Effect.promise(() => expect.poll(() => getComputedStyle(background).opacity).toBe("1"));

    // The page shrinks by a twenty-fifth. Under reduced motion it stays as it is, and the
    // background still dims.
    yield* Effect.promise(() =>
      expect
        .poll(() => indent.getBoundingClientRect().width / width)
        .toBeCloseTo(media.reducedMotion ? 1 : 0.96, 2),
    );
  }),
);

it.live("lays a swipe area along the edge the drawer comes from", () =>
  Effect.gen(function* () {
    for (const [swipeDirection, edges] of [
      ["down", ["bottom", "left", "right"]],
      ["up", ["top", "left", "right"]],
      ["left", ["top", "bottom", "left"]],
      ["right", ["top", "bottom", "right"]],
    ] as const) {
      const root = yield* container();

      yield* BrowserHost.mountEffect(Filters, { swipeDirection, resizable: false }, root);

      const area = root.querySelector("[data-swipe-direction]") ?? root;
      const at = gaps(area);
      const box = area.getBoundingClientRect();

      expect(
        (["top", "bottom", "left", "right"] as const).filter((edge) => at[edge] === 0),
        swipeDirection,
      ).toEqual(edges);
      // As thick as a pointer target: 24px under a mouse, 44px under a finger.
      expect(Math.min(box.width, box.height), swipeDirection).toBe(
        matchMedia("(pointer: coarse)").matches ? 44 : 24,
      );
      root.remove();
    }
  }),
);

it.live("dims the snap trigger of a drawer with nowhere to snap to", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Filters, { swipeDirection: "left", resizable: true }, root);
    yield* open(root);

    const style = getComputedStyle(page.getByRole("button", { name: "Resize" }).element());

    expect(style.opacity).toBe("0.5");
    expect(style.pointerEvents).toBe("none");
  }),
);
