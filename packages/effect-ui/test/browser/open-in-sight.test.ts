// Runs in every engine: a popup opened from the keyboard while its trigger is scrolled out of
// sight. Someone tabs to a button, scrolls on to read and presses Enter: the trigger comes back
// into sight, and the popup shows beside it and takes the keys.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { describe, expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Region } from "../app/region.ts";
import { container, eventually, focusByKeyboard, settle } from "./page.ts";
import {
  far,
  isInWindow,
  isSeen,
  isWithin,
  popupOf,
  popups,
  restPointer,
  scrollbox,
  tall,
  type Popup,
  windowBox,
} from "./popups.ts";

interface Place {
  readonly place: string;
  readonly scene: (root: Element) => { readonly block: Element; readonly scroller: Element };
  /** Which end of the scroller is in sight before the key is pressed. */
  readonly to: "start" | "end";
  /** Where the scroller comes to rest, once the trigger is drawn. */
  readonly stops?: (trigger: Element, scroller: Element) => void;
  /** Whether the box is drawn larger or smaller than it is laid out, and by what. */
  readonly drawnBy?: "zoom" | "scale";
}

const wideWindow = Effect.acquireRelease(
  Effect.gen(function* () {
    const { innerWidth, innerHeight } = window;

    yield* Effect.promise(() => page.viewport(1000, 1400));
    // The event of the resize closes a list that lies over its trigger, so it comes first.
    yield* settle;

    return { innerWidth, innerHeight };
  }),
  ({ innerWidth, innerHeight }) => Effect.promise(() => page.viewport(innerWidth, innerHeight)),
);

const inWindow = (root: Element) => ({ block: tall(root), scroller: document.documentElement });

const inBox = (root: Element) => {
  const scroller = scrollbox(root);

  return { block: tall(scroller), scroller };
};

// A box that rests at three places: one shows the trigger whole, `past` has it 8px out of sight,
// and the last is where the box is before the key is pressed. `past` is the closer one to where
// the trigger would lie just inside the box's edge.
const snapping = (to: "start" | "end") => (trigger: Element, scroller: Element) => {
  const height = trigger.getBoundingClientRect().height;

  const start = scroller === document.documentElement ? 0 : scroller.getBoundingClientRect().top;
  const top = trigger.getBoundingClientRect().top - start + scroller.scrollTop;

  const [whole, past, away] =
    to === "end"
      ? [top - (scroller.clientHeight - height - 4), top + height + 8, top + far / 2]
      : [top - 4, top - scroller.clientHeight - 8, top - far / 2];

  if (!(scroller instanceof HTMLElement)) return;

  // The page's own element holds what is placed against no other.
  const holder =
    scroller === document.documentElement ? (trigger.closest("[dir]") ?? scroller) : scroller;

  if (holder === scroller) scroller.style.position = "relative";

  scroller.style.scrollSnapType = "y mandatory";

  for (const at of [whole, past, away]) {
    const stop = holder.appendChild(document.createElement("div"));
    stop.style.cssText = `position: absolute; inset-block-start: ${at}px; block-size: 1px; inline-size: 1px; scroll-snap-align: start`;
  }
};

// A box drawn larger or smaller than it is laid out: its rectangle and its scroll position are
// then in other pixels.
const drawnAt = (property: "zoom" | "scale", factor: number) => (root: Element) => {
  const found = inBox(root);
  found.scroller.style.setProperty(property, String(factor));
  found.scroller.style.transformOrigin = "0 0";

  return found;
};

const drawn = (
  [
    ["zoom", 1.5],
    ["zoom", 0.75],
    ["scale", 1.5],
    ["scale", 0.75],
  ] as const
).flatMap(([property, factor]) =>
  (["above", "below"] as const).map((side): Place => ({
    place: `${side} what a box at ${property} ${factor} shows`,
    scene: drawnAt(property, factor),
    to: side === "above" ? "end" : "start",
    drawnBy: property,
  })),
);

// The places it rests at are laid out first, and zoomed with it.
const snappingZoomed = (to: "start" | "end") => (trigger: Element, scroller: Element) => {
  snapping(to)(trigger, scroller);

  if (scroller instanceof HTMLElement) scroller.style.setProperty("zoom", "1.5");
};

const places: ReadonlyArray<Place> = [
  ...drawn,
  {
    place: "above what a box that snaps shows, at zoom 1.5",
    scene: inBox,
    to: "end",
    stops: snappingZoomed("end"),
    drawnBy: "zoom",
  },
  {
    place: "below what a box that snaps shows, at zoom 1.5",
    scene: inBox,
    to: "start",
    stops: snappingZoomed("start"),
    drawnBy: "zoom",
  },
  {
    place: "above the window",
    scene: inWindow,
    to: "end",
  },
  {
    place: "below the window",
    scene: inWindow,
    to: "start",
  },
  {
    place: "above the part a scrolling box shows",
    scene: inBox,
    to: "end",
  },
  {
    place: "below the part a scrolling box shows",
    scene: inBox,
    to: "start",
  },
  {
    place: "above what a box that snaps shows",
    scene: inBox,
    to: "end",
    stops: snapping("end"),
  },
  {
    place: "below what a box that snaps shows",
    scene: inBox,
    to: "start",
    stops: snapping("start"),
  },
  {
    place: "above the window of a page that snaps",
    scene: inWindow,
    to: "end",
    stops: snapping("end"),
  },
  {
    place: "above what a box that snaps shows, itself below the window",
    scene: (root) => inBox(tall(root)),
    to: "end",
    stops: snapping("end"),
  },
];

// effect/ui/kit 4.2.2 measures a popup under `zoom` in two kinds of pixels. One reaches past the
// edge of a window as narrow as a phone's, so those tests have a wider one, and a Select laid over
// its trigger may cut its option off, so it is not tested there.
const placesOf = ({ follows }: Popup) =>
  places.filter(({ drawnBy }) => follows !== "never" || drawnBy !== "zoom");

describe.each(popups)("$name", (popup) => {
  const { mount, trigger, key, active, picks, picked, pick } = popup;

  it.live.each(placesOf(popup))(
    "opens in sight and takes the keys from $place",
    ({ scene, to, stops, drawnBy }) =>
      Effect.gen(function* () {
        const root = yield* container();

        yield* restPointer;

        yield* drawnBy === undefined ? Effect.void : wideWindow;

        const { block, scroller } = scene(root);

        yield* mount(block);
        yield* Effect.acquireRelease(
          Effect.sync(() => stops?.(trigger(), scroller)),
          // The page's own element outlives the test.
          () =>
            Effect.sync(() => document.documentElement.style.removeProperty("scroll-snap-type")),
        );
        yield* focusByKeyboard(trigger());
        scroller.scrollTo({ top: to === "end" ? scroller.scrollHeight : 0, behavior: "instant" });

        const shows = () =>
          scroller === document.documentElement ? windowBox() : scroller.getBoundingClientRect();

        expect(isWithin(trigger().getBoundingClientRect(), shows())).toBe(false);

        yield* Effect.promise(() => userEvent.keyboard(key));
        yield* eventually(() => isSeen(popupOf(active())), true);
        expect(isWithin(trigger().getBoundingClientRect(), shows())).toBe(true);
        expect(isInWindow(trigger())).toBe(true);
        expect(isSeen(active())).toBe(true);

        yield* Effect.promise(() => userEvent.keyboard(picks));
        yield* eventually(() => picked(block), pick);
      }),
  );
});

// The window's edge lies 10px into the trigger, so most of it is out of sight, under the edge.
const peeking = Effect.gen(function* () {
  const root = yield* container();
  const block = tall(root);

  yield* BrowserHost.mountEffect(Region, { open: false, value: null, aligned: false }, block);

  const trigger = page.getByRole("combobox", { name: "Region" }).element();
  const { top } = trigger.getBoundingClientRect();
  scrollTo({ top: scrollY + top + 10 - innerHeight, behavior: "instant" });

  return { trigger, at: scrollY };
});

const isOpen = (trigger: Element) =>
  eventually(() => {
    const list = document.getElementById(trigger.getAttribute("aria-controls") ?? "");

    return list?.checkVisibility({ visibilityProperty: true }) ?? false;
  }, true);

it.live(
  "moves the page no further than the trigger needs, and at once where it scrolls smoothly",
  () =>
    Effect.gen(function* () {
      const { trigger, at } = yield* peeking;
      const { height } = trigger.getBoundingClientRect();

      yield* Effect.acquireRelease(
        Effect.sync(() => {
          document.documentElement.style.scrollBehavior = "smooth";
        }),
        () => Effect.sync(() => document.documentElement.style.removeProperty("scroll-behavior")),
      );
      yield* focusByKeyboard(trigger);

      const steps: Array<number> = [];

      // The event of the scroll before may still come: the page is then where that left it.
      const record = () => {
        if (scrollY !== at) steps.push(Math.round(scrollY - at));
      };

      yield* Effect.acquireRelease(
        Effect.sync(() => addEventListener("scroll", record)),
        () => Effect.sync(() => removeEventListener("scroll", record)),
      );
      yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
      yield* isOpen(trigger);
      yield* eventually(() => steps, [height - 10]);
    }),
);

it.live("leaves alone a box that scrolls behind the trigger", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const { block, scroller } = inBox(root);
    const fixed = block.appendChild(document.createElement("div"));
    // Under the box, in the window: the box's own edge is no edge of it.
    fixed.style.cssText = "position: fixed; inset-block-start: 14rem";

    yield* BrowserHost.mountEffect(Region, { open: false, value: null, aligned: false }, fixed);
    scroller.scrollTo({ top: 500, behavior: "instant" });

    const trigger = page.getByRole("combobox", { name: "Region" }).element();
    yield* focusByKeyboard(trigger);
    yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
    yield* isOpen(trigger);
    expect(scroller.scrollTop).toBe(500);
  }),
);

it.live("keeps the page still under a pointer that presses what shows of the trigger", () =>
  Effect.gen(function* () {
    const { trigger, at } = yield* peeking;

    // At a place of the trigger that shows: a click at its middle would scroll there first.
    yield* Effect.promise(() => userEvent.click(trigger, { position: { x: 20, y: 5 } }));
    yield* isOpen(trigger);
    expect(scrollY).toBe(at);
  }),
);
