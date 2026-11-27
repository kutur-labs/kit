// Runs in Chromium: the themed Tooltip's fade, which has no transition status to key on, its
// arrow by side, and what `instant` and a hidden trigger do to it.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Formatting } from "../app/formatting.ts";
import { container, media, raised, surfaceOf, transitions } from "./page.ts";
import { animations, arrowAt, facing } from "./popup.ts";

const trigger = page.getByRole("button", { name: "Bold" });

// The positioner is the popover, and the popup the one element in it.
const positionerOf = (root: Element) => root.querySelector("[popover]");

const popupOf = (root: Element) => positionerOf(root)?.firstElementChild;

const shows = (root: Element) => positionerOf(root)?.matches(":popover-open") ?? false;

// At rest: the popover shows and the popup's entry has played.
const settled = (root: Element) =>
  Effect.promise(() =>
    expect
      .poll(() => {
        const { opacity, scale } = getComputedStyle(popupOf(root) ?? root);

        return `${shows(root)} ${opacity} ${scale}`;
      })
      .toBe("true 1 none"),
  );

// The entry is an animation over motion.fast, in milliseconds as the browser reports it, and the
// exit a transition over motion.instant. Under reduced motion the popup still fades and no longer
// scales.
const entry = media.reducedMotion ? ["opacity 150"] : ["opacity 150", "scale 150"];

const exit = media.reducedMotion ? ["opacity 0.1s"] : ["opacity 0.1s", "scale 0.1s"];

it.live("fades the popup in, and out while the positioner stays shown", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const entered = yield* animations;
    const { drain } = yield* transitions;

    yield* BrowserHost.mountEffect(Formatting, { side: "bottom" }, root);
    yield* Effect.promise(() => trigger.hover());
    yield* settled(root);

    const popup = popupOf(root);
    const positioner = positionerOf(root);

    expect(entered.drain()(popup)).toEqual(entry);
    expect(surfaceOf(popup ?? root)).toEqual(raised());
    drain();

    yield* Effect.promise(() => userEvent.unhover(trigger));
    yield* Effect.promise(() => expect.poll(() => shows(root)).toBe(false));
    // The exit has ended: the positioner, which stayed for it, is gone.
    yield* Effect.promise(() =>
      expect.poll(() => getComputedStyle(positioner ?? root).display).toBe("none"),
    );

    const left = drain();

    expect(left(popup)).toEqual(exit);
    // The browser hides a closed popover at once. The positioner outlasts that by the popup's
    // exit, or the popup would be gone before it could fade.
    expect(left(positioner)).toEqual(["display 0.1s", "overlay 0.1s"]);
  }),
);

it.live("shows the popup at once when keyboard focus opens it", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Formatting, { side: "bottom" }, root);
    yield* Effect.promise(() => userEvent.tab());
    yield* Effect.promise(() => expect.element(trigger).toHaveFocus());
    yield* settled(root);

    // @effect/ui-kit marks the change as instant, and the popup's entry, which takes motion.fast
    // under the pointer, takes no time.
    expect(getComputedStyle(popupOf(root) ?? root).animationDuration).toBe("0s");
  }),
);

for (const dir of ["ltr", "rtl"] as const) {
  for (const side of ["top", "bottom", "left", "right", "inline-start", "inline-end"] as const) {
    it.live(`points the arrow at the trigger from the ${side} side, ${dir}`, () =>
      Effect.gen(function* () {
        const root = yield* container(dir);

        yield* BrowserHost.mountEffect(Formatting, { side }, root);
        yield* Effect.promise(() => trigger.hover());
        yield* settled(root);

        const popup = popupOf(root) ?? root;
        const arrow = root.querySelector('[id$="-arrow"]') ?? root;

        // Where the popup fits, it is on the side asked for, so every side's arrow is measured.
        // A narrow screen flips or shifts it, and the arrow follows the side it ended up on.
        if (innerWidth >= 1000) {
          expect(popup.getAttribute("data-side")).toBe(side);
        }

        // @effect/ui-kit places the arrow along the edge in the browser, a frame after it shows.
        yield* Effect.promise(() =>
          expect
            .poll(() => arrowAt(arrow, popup))
            .toEqual({ edges: [facing(popup)], tip: facing(popup) }),
        );
      }),
    );
  }
}

it.live("hides the popup while its trigger is scrolled out of view", () =>
  Effect.gen(function* () {
    const root = yield* container();

    // Room to scroll the trigger out of the window.
    root.style.paddingBlockEnd = "300vh";
    yield* BrowserHost.mountEffect(Formatting, { side: "bottom" }, root);
    yield* Effect.promise(() => userEvent.tab());
    yield* settled(root);

    const positioner = positionerOf(root) ?? root;

    expect(getComputedStyle(positioner).visibility).toBe("visible");

    scrollTo(0, innerHeight * 2);
    yield* Effect.promise(() =>
      expect.poll(() => getComputedStyle(positioner).visibility).toBe("hidden"),
    );
    scrollTo(0, 0);
  }),
);
