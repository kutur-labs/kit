// Runs in every engine: a popup opened from the keyboard while its trigger is scrolled out of
// sight. Someone tabs to a button, scrolls on to read and presses Enter: the trigger comes back
// into sight, and the popup shows beside it and takes the keys.

import { it } from "@effect/vitest";
import { Effect, type Scope } from "effect";
import { BrowserHost } from "effect/ui/html";
import { describe, expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { City } from "../app/city.ts";
import { Document } from "../app/document.ts";
import { Profile } from "../app/profile.ts";
import { Region } from "../app/region.ts";
import { Share } from "../app/share.ts";
import { Tags } from "../app/tags.ts";
import { Trip } from "../app/trip.ts";
import { container, eventually, focusByKeyboard, settle } from "./page.ts";

interface Popup {
  readonly name: string;
  readonly mount: (root: Element) => Effect.Effect<void, never, Scope.Scope>;
  readonly trigger: () => HTMLElement | SVGElement;
  readonly key: string;
  /** What the keys go to once the popup shows: an item of its list, a day or a button. */
  readonly active: () => Element | null;
  /** What the page says once the item after the active one is picked. */
  readonly picked: (root: Element) => string | null | undefined;
  readonly pick: string | null;
}

const focused = () => document.activeElement;

// The option the focused input names: a combobox's focus stays in its input, and its keys go there.
const named = () => document.getElementById(focused()?.getAttribute("aria-activedescendant") ?? "");

const region = (aligned: boolean): Popup => ({
  name: aligned ? "a Select over its trigger" : "a Select beside its trigger",
  mount: (root) =>
    Effect.asVoid(BrowserHost.mountEffect(Region, { open: false, value: null, aligned }, root)),
  trigger: () => page.getByRole("combobox", { name: "Region" }).element(),
  key: "{Enter}",
  active: focused,
  picked: (root) => root.querySelector("[data-select-value]")?.textContent,
  pick: "Paris",
});

const popups: ReadonlyArray<Popup> = [
  {
    name: "a Menu",
    mount: (root) => Effect.asVoid(BrowserHost.mountEffect(Document, { open: null }, root)),
    trigger: () => page.getByRole("button", { name: "Actions" }).element(),
    key: "{Enter}",
    active: focused,
    picked: (root) => root.querySelector("output")?.textContent,
    pick: "Chose Duplicate.",
  },
  {
    name: "a ContextMenu",
    mount: (root) => Effect.asVoid(BrowserHost.mountEffect(Document, { open: null }, root)),
    trigger: () => page.getByLabelText("report.pdf").element(),
    key: "{Shift>}{F10}{/Shift}",
    active: focused,
    picked: (root) => root.querySelector("output")?.textContent,
    pick: "Chose Delete.",
  },
  region(true),
  region(false),
  {
    name: "a Combobox",
    mount: (root) =>
      Effect.asVoid(BrowserHost.mountEffect(City, { open: false, values: [], text: "" }, root)),
    trigger: () => page.getByRole("combobox", { name: "City" }).element(),
    key: "{ArrowDown}",
    active: named,
    picked: (root) => root.querySelector("input")?.value,
    pick: "Szczecin",
  },
  {
    name: "an Autocomplete",
    mount: (root) => Effect.asVoid(BrowserHost.mountEffect(Tags, { open: false, text: "" }, root)),
    trigger: () => page.getByRole("combobox", { name: "Tag" }).element(),
    // The first press opens the list with no suggestion active: free text is as good as any.
    key: "{ArrowDown}{ArrowDown}",
    active: named,
    picked: (root) => root.querySelector("input")?.value,
    pick: "prose",
  },
  {
    name: "a DatePicker",
    mount: (root) =>
      Effect.asVoid(BrowserHost.mountEffect(Trip, { back: null, due: null, open: false }, root)),
    trigger: () => page.getByRole("button", { name: "Choose the due date" }).element(),
    key: "{Enter}",
    active: focused,
    picked: (root) => root.querySelector("output")?.textContent,
    pick: "2026-11-15",
  },
  {
    name: "a Popover",
    mount: (root) => Effect.asVoid(BrowserHost.mountEffect(Share, { open: false }, root)),
    trigger: () => page.getByRole("button", { name: "Share…" }).element(),
    key: "{Enter}",
    active: focused,
    // Its first button closes it.
    picked: () => page.getByRole("dialog").query()?.textContent ?? null,
    pick: null,
  },
];

// Far more than a window's height, so whatever is scrolled past is wholly out of sight.
const far = 3000;

const tall = (root: Element) => {
  const block = root.appendChild(document.createElement("div"));
  block.style.paddingBlock = `${far}px`;

  return block;
};

const scrollbox = (root: Element) => {
  const box = root.appendChild(document.createElement("div"));
  // Short, so that a phone has room for a calendar under it.
  box.style.blockSize = "12rem";
  box.style.overflow = "auto";

  return box;
};

const isWithin = (inner: DOMRect, outer: { readonly top: number; readonly bottom: number }) =>
  Math.round(inner.top) >= Math.round(outer.top) &&
  Math.round(inner.bottom) <= Math.round(outer.bottom);

const isInWindow = (element: Element) =>
  isWithin(element.getBoundingClientRect(), {
    top: 0,
    bottom: document.documentElement.clientHeight,
  });

/** Whether a person sees all of an element: it is drawn, and in the window. */
const isSeen = (element: Element | null) =>
  element !== null && element.checkVisibility({ visibilityProperty: true }) && isInWindow(element);

// effect/ui/kit says on the popup which side of its trigger it is on.
const popupOf = (item: Element | null) => item?.closest("[data-side]") ?? null;

interface Place {
  readonly place: string;
  readonly scene: (root: Element) => { readonly block: Element; readonly scroller: Element };
  /** Which end of the scroller is in sight before the key is pressed. */
  readonly to: "start" | "end";
  /** Where the scroller comes to rest, once the trigger is drawn. */
  readonly stops?: (trigger: Element, scroller: Element) => void;
}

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

const places: ReadonlyArray<Place> = [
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

describe.each(popups)("$name", ({ mount, trigger, key, active, picked, pick }) => {
  it.live.each(places)("opens in sight and takes the keys from $place", ({ scene, to, stops }) =>
    Effect.gen(function* () {
      const root = yield* container();

      // A list that opens under a resting pointer goes on from the item there. A test before may
      // have left it anywhere, so it rests in the corner, which no popup covers.
      yield* Effect.promise(() =>
        userEvent.hover(document.documentElement, { position: { x: 0, y: 0 } }),
      );

      const { block, scroller } = scene(root);

      yield* mount(block);
      yield* Effect.acquireRelease(
        Effect.sync(() => stops?.(trigger(), scroller)),
        // The page's own element outlives the test.
        () => Effect.sync(() => document.documentElement.style.removeProperty("scroll-snap-type")),
      );
      yield* focusByKeyboard(trigger());
      scroller.scrollTo({ top: to === "end" ? scroller.scrollHeight : 0, behavior: "instant" });

      const shows = () =>
        scroller === document.documentElement
          ? { top: 0, bottom: scroller.clientHeight }
          : scroller.getBoundingClientRect();

      expect(isWithin(trigger().getBoundingClientRect(), shows())).toBe(false);

      yield* Effect.promise(() => userEvent.keyboard(key));
      yield* eventually(() => isSeen(popupOf(active())), true);
      expect(isWithin(trigger().getBoundingClientRect(), shows())).toBe(true);
      expect(isInWindow(trigger())).toBe(true);
      expect(isSeen(active())).toBe(true);

      yield* Effect.promise(() => userEvent.keyboard("{ArrowDown}"));
      yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
      yield* eventually(() => picked(block), pick);
    }),
  );
});

// Places nothing scrolls a trigger into sight from.
const unreachable = [
  {
    place: "the part a box cuts off for good",
    scene: (root: Element) => {
      const box = scrollbox(root);
      box.style.overflow = "clip";
      const block = box.appendChild(document.createElement("div"));
      block.style.paddingBlockStart = "13rem";

      return block;
    },
  },
  {
    place: "above the window for good",
    scene: (root: Element) => {
      const block = root.appendChild(document.createElement("div"));
      block.style.cssText = `position: fixed; inset-block-start: -${far}px`;

      return block;
    },
  },
  {
    place: "beside the window for good",
    scene: (root: Element) => {
      const block = root.appendChild(document.createElement("div"));
      block.style.cssText = `position: fixed; inset-block-start: 0; inset-inline-start: -${far}px`;

      return block;
    },
  },
] as const;

/** Whether the focus is where the next key still does something. */
const isFocusSafe = () => focused() !== null && focused() !== document.body;

describe.each(popups)("$name", ({ mount, trigger, key, active, picked, pick }) => {
  it.live.each(unreachable)("shows in the window from $place", ({ scene }) =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* Effect.promise(() =>
        userEvent.hover(document.documentElement, { position: { x: 0, y: 0 } }),
      );

      const block = scene(root);

      yield* mount(block);
      yield* focusByKeyboard(trigger());
      yield* Effect.promise(() => userEvent.keyboard(key));
      yield* eventually(() => isSeen(popupOf(active())), true);
      expect(isSeen(active())).toBe(true);

      yield* Effect.promise(() => userEvent.keyboard("{ArrowDown}"));
      yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
      yield* eventually(() => picked(block), pick);
      yield* eventually(isFocusSafe, true);
    }),
  );

  it.live.each([
    { from: "the window", scene: inWindow },
    { from: "a scrolling box", scene: inBox },
  ])("keeps the keys while it is scrolled out of $from", ({ scene }) =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* Effect.promise(() =>
        userEvent.hover(document.documentElement, { position: { x: 0, y: 0 } }),
      );

      const { block, scroller } = scene(root);

      yield* mount(block);
      yield* focusByKeyboard(trigger());
      yield* Effect.promise(() => userEvent.keyboard(key));
      yield* eventually(() => isSeen(popupOf(active())), true);

      const holder = focused();
      scroller.scrollTo({ top: scroller.scrollHeight, behavior: "instant" });
      // effect/ui/kit has placed the popup again and said that its trigger is out of sight.
      yield* settle;
      yield* settle;
      expect(focused()).toBe(holder);
      expect(active()?.checkVisibility({ visibilityProperty: true })).toBe(true);

      yield* Effect.promise(() => userEvent.keyboard("{ArrowDown}"));
      yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
      yield* eventually(() => picked(block), pick);
    }),
  );
});

// The one popup beside a tooltip that hides once its trigger is out of sight.
it.live("hides a PreviewCard scrolled out of sight, but not one that holds the focus", () =>
  Effect.gen(function* () {
    const block = tall(yield* container());

    yield* BrowserHost.mountEffect(Profile, { open: false }, block);

    const name = page.getByRole("link", { name: "Ada Lovelace" }).element();
    const text = page.getByText("Wrote the first program for Babbage's Analytical Engine.");

    name.scrollIntoView();
    yield* focusByKeyboard(name);
    yield* eventually(() => text.query() !== null, true);

    const card = text.element();
    const link = document.createElement("a");
    link.href = "#notes";
    link.textContent = "Her notes";
    card.append(link);

    const isDrawn = () => card.checkVisibility({ visibilityProperty: true });
    const scrollAway = () => scrollTo({ top: document.body.scrollHeight, behavior: "instant" });

    yield* eventually(isDrawn, true);
    scrollAway();
    yield* eventually(isDrawn, false);
    name.scrollIntoView();
    yield* eventually(isDrawn, true);

    link.focus();
    scrollAway();
    yield* settle;
    yield* settle;
    expect(focused()).toBe(link);
    expect(isDrawn()).toBe(true);
  }),
);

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
