// Runs in Chromium: the themed Popover's fade, which keys on the transition status and the
// `instant` @effect/ui-kit gives its popup, its arrow by side, and its trigger.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Share } from "../app/share.ts";
import { container, media, raised, surfaceOf, transitions } from "./page.ts";
import { arrowAt, facing } from "./popup.ts";

const title = page.getByRole("heading", { name: "Share this page" });

const trigger = page.getByRole("button", { name: "Share" });

const popupOf = (root: Element) => root.querySelector('[id$="-popup"]');

// At rest: the first frame's look is gone, and the fade and the scale have run.
const settled = (root: Element) =>
  Effect.promise(() =>
    expect
      .poll(() => {
        const { opacity, scale } = getComputedStyle(popupOf(root) ?? root);

        return `${opacity} ${scale}`;
      })
      .toBe("1 none"),
  );

// motion.fast on the way in and motion.instant on the way out. Under reduced motion the popup
// still fades and no longer scales.
const fadeAndScale = (duration: string) =>
  media.reducedMotion ? [`opacity ${duration}`] : [`opacity ${duration}`, `scale ${duration}`];

it.live("fades and scales the popup in, and out faster", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const { drain } = yield* transitions;

    yield* BrowserHost.mountEffect(Share, { side: "bottom", disabled: false }, root);
    yield* Effect.promise(() => trigger.click());
    yield* Effect.promise(() => expect.element(title).toBeVisible());
    yield* settled(root);

    const popup = popupOf(root);

    expect(drain()(popup)).toEqual(fadeAndScale("0.15s"));
    expect(surfaceOf(popup ?? root)).toEqual(raised());

    yield* Effect.promise(() => page.getByRole("button", { name: "Copy link" }).click());
    yield* Effect.promise(() => expect.element(title).not.toBeInTheDocument());

    expect(drain()(popup)).toEqual(fadeAndScale("0.1s"));
  }),
);

it.live("shows the popup at once when the keyboard opens it", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const { drain } = yield* transitions;

    yield* BrowserHost.mountEffect(Share, { side: "bottom", disabled: false }, root);
    trigger.element().focus();
    drain();
    yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
    yield* Effect.promise(() => expect.element(title).toBeVisible());
    yield* settled(root);

    // @effect/ui-kit marks the change as instant, and the popup takes no time for it.
    expect(drain()(popupOf(root))).toEqual([]);
  }),
);

for (const dir of ["ltr", "rtl"] as const) {
  for (const side of ["top", "bottom", "left", "right", "inline-start", "inline-end"] as const) {
    it.live(`points the arrow at the trigger from the ${side} side, ${dir}`, () =>
      Effect.gen(function* () {
        const root = yield* container(dir);

        yield* BrowserHost.mountEffect(Share, { side, disabled: false }, root);
        yield* Effect.promise(() => trigger.click());
        yield* Effect.promise(() => expect.element(title).toBeVisible());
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

it.live("dims a disabled trigger, which takes no pointer", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Share, { side: "bottom", disabled: true }, yield* container());

    const style = getComputedStyle(trigger.element());

    expect(style.opacity).toBe("0.5");
    expect(style.pointerEvents).toBe("none");
  }),
);

it.live("hides the popup while its trigger is scrolled out of view", () =>
  Effect.gen(function* () {
    const root = yield* container();

    // Room to scroll the trigger out of the window.
    root.style.paddingBlockEnd = "300vh";
    yield* BrowserHost.mountEffect(Share, { side: "bottom", disabled: false }, root);
    yield* Effect.promise(() => trigger.click());
    yield* Effect.promise(() => expect.element(title).toBeVisible());

    const positioner = root.querySelector('[id$="-positioner"]') ?? root;

    expect(getComputedStyle(positioner).visibility).toBe("visible");

    scrollTo(0, innerHeight * 2);
    yield* Effect.promise(() =>
      expect.poll(() => getComputedStyle(positioner).visibility).toBe("hidden"),
    );
    scrollTo(0, 0);
  }),
);

// The page gives the trigger an id. @effect/ui-kit numbers a trigger that has none, and counts on
// when the dialog inside the popover renders by itself, as it does once the popup has entered: the
// trigger then has another id than the one the popover opened for.
it.live("keeps the trigger marked as expanded once the popup has entered", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Share, { side: "bottom", disabled: false }, root);

    const id = trigger.element().id;

    yield* Effect.promise(() => trigger.click());
    yield* Effect.promise(() => expect.element(title).toBeVisible());
    yield* settled(root);

    expect(trigger.element().id).toBe(id);
    expect(trigger.element().getAttribute("aria-expanded")).toBe("true");
  }),
);
