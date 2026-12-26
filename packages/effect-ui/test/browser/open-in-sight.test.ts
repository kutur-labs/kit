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
import { Region } from "../app/region.ts";
import { Share } from "../app/share.ts";
import { Tags } from "../app/tags.ts";
import { Trip } from "../app/trip.ts";
import { container, eventually, focusByKeyboard } from "./page.ts";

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

const places = [
  {
    place: "above the window",
    scene: (root: Element) => ({ block: tall(root), scroller: document.documentElement }),
    to: "end",
  },
  {
    place: "below the window",
    scene: (root: Element) => ({ block: tall(root), scroller: document.documentElement }),
    to: "start",
  },
  {
    place: "above the part a scrolling box shows",
    scene: (root: Element) => {
      const scroller = scrollbox(root);

      return { block: tall(scroller), scroller };
    },
    to: "end",
  },
  {
    place: "below the part a scrolling box shows",
    scene: (root: Element) => {
      const scroller = scrollbox(root);

      return { block: tall(scroller), scroller };
    },
    to: "start",
  },
] as const;

describe.each(popups)("$name", ({ mount, trigger, key, active, picked, pick }) => {
  it.live.each(places)("opens in sight and takes the keys from $place", ({ scene, to }) =>
    Effect.gen(function* () {
      const root = yield* container();

      // A list that opens under a resting pointer goes on from the item there. A test before may
      // have left it anywhere, so it rests in the corner, which no popup covers.
      yield* Effect.promise(() =>
        userEvent.hover(document.documentElement, { position: { x: 0, y: 0 } }),
      );

      const { block, scroller } = scene(root);

      yield* mount(block);
      yield* focusByKeyboard(trigger());
      scroller.scrollTo({ top: to === "end" ? scroller.scrollHeight : 0, behavior: "instant" });

      const shows =
        scroller === document.documentElement
          ? { top: 0, bottom: scroller.clientHeight }
          : scroller.getBoundingClientRect();

      expect(isWithin(trigger().getBoundingClientRect(), shows)).toBe(false);

      yield* Effect.promise(() => userEvent.keyboard(key));
      yield* eventually(() => isSeen(popupOf(active())), true);
      expect(isWithin(trigger().getBoundingClientRect(), shows)).toBe(true);
      expect(isSeen(active())).toBe(true);

      yield* Effect.promise(() => userEvent.keyboard("{ArrowDown}"));
      yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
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

it.live("keeps the page still under a pointer that presses what shows of the trigger", () =>
  Effect.gen(function* () {
    const { trigger, at } = yield* peeking;

    // At a place of the trigger that shows: a click at its middle would scroll there first.
    yield* Effect.promise(() => userEvent.click(trigger, { position: { x: 20, y: 5 } }));
    yield* isOpen(trigger);
    expect(scrollY).toBe(at);
  }),
);
