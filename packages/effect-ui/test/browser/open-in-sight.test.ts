// Runs in every engine: a key on a trigger that is scrolled out of sight. Someone tabs to a button,
// scrolls on to read and presses Enter: the trigger comes back into view, and the popup shows beside
// it and takes the keys. Where the trigger is in view, nothing scrolls.

import { it } from "@effect/vitest";
import { Effect, type Scope } from "effect";
import { BrowserHost, HtmlHydrate, HtmlServer } from "effect/ui/html";
import { describe, expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { City } from "../app/city.ts";
import { Document } from "../app/document.ts";
import { Files } from "../app/files.ts";
import { Message as RegionMessage, Region } from "../app/region.ts";
import { Message as RowMessage, Row } from "../app/row.ts";
import { Share } from "../app/share.ts";
import { Tags } from "../app/tags.ts";
import { Tips } from "../app/tips.ts";
import { container, eventually, focusByKeyboard, settle } from "./page.ts";
import {
  far,
  focused,
  isInWindow,
  isSeen,
  isWithin,
  popupOf,
  popups,
  restPointer,
  scrollbox,
  tall,
  type Box,
  windowBox,
} from "./popups.ts";

const press = (key: string) => Effect.promise(() => userEvent.keyboard(key));

interface Scene {
  /** What the page of the popup is mounted in. */
  readonly block: Element;
  /** Scrolls the trigger out of sight. */
  readonly leave: (trigger: Element) => void;
  /** The part of the window that the scrolled box shows, where the trigger has to be in the end. */
  readonly shows: () => Box;
}

interface Place {
  readonly place: string;
  readonly scene: (root: Element) => Scene;
  /** Whether the box is drawn larger or smaller than it is laid out, and by what. */
  readonly drawnBy?: "zoom" | "scale";
  readonly dir?: "rtl";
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

// Which end of the box is in sight before the key is pressed, with the trigger past the other.
type End = "start" | "end";

const scrolledTo = (end: End, scroller: Element) => {
  scroller.scrollTo({ top: end === "end" ? scroller.scrollHeight : 0, behavior: "instant" });
};

const inWindow =
  (end: End) =>
  (root: Element): Scene => ({
    block: tall(root),
    leave: () => scrolledTo(end, document.documentElement),
    shows: windowBox,
  });

const inBox =
  (end: End, style = "") =>
  (root: Element): Scene => {
    const box = scrollbox(root);
    box.style.cssText += style;

    return {
      block: tall(box),
      leave: () => scrolledTo(end, box),
      shows: () => box.getBoundingClientRect(),
    };
  };

const stopAt = (align: End) => {
  const stop = document.createElement("div");
  stop.style.scrollSnapAlign = align;

  return stop;
};

// A box that snaps, and rests at the trigger.
const snapping =
  (end: End, style = "") =>
  (root: Element): Scene => {
    const scene = inBox(end, `scroll-snap-type: y mandatory; ${style}`)(root);

    return {
      ...scene,
      leave: (trigger) => {
        if (trigger instanceof HTMLElement) trigger.style.scrollSnapAlign = "center";

        // The two ends of the box, where it rests before the key is pressed.
        scene.block.before(stopAt("start"));
        scene.block.after(stopAt("end"));

        scene.leave(trigger);
      },
    };
  };

const headerHeight = 120;

// A header lies over the trigger, and the page says so with `scroll-padding`.
const underHeader = (root: Element): Scene => {
  const header = root.appendChild(document.createElement("div"));
  header.style.cssText = `position: sticky; top: 0; z-index: 1; block-size: ${headerHeight}px; background: Canvas`;

  return {
    block: tall(root),
    leave: (trigger) => {
      document.documentElement.style.scrollPaddingTop = `${headerHeight}px`;
      scrollBy({ top: trigger.getBoundingClientRect().top - 20, behavior: "instant" });
    },
    shows: () => ({ ...windowBox(), top: headerHeight }),
  };
};

// Scrolled along the line, whose start is at the right.
const pastTheLine = (root: Element): Scene => {
  const box = scrollbox(root);
  box.style.inlineSize = "18rem";
  const block = box.appendChild(document.createElement("div"));
  block.style.cssText = `inline-size: 18rem; padding-inline: ${far}px`;

  return {
    block,
    leave: () => box.scrollTo({ left: -box.scrollWidth, behavior: "instant" }),
    shows: () => box.getBoundingClientRect(),
  };
};

const ends = [
  { end: "end", side: "above" },
  { end: "start", side: "below" },
] as const;

const places: ReadonlyArray<Place> = [
  ...ends.flatMap(({ end, side }): ReadonlyArray<Place> => [
    { place: `${side} the window`, scene: inWindow(end) },
    { place: `${side} the part a scrolling box shows`, scene: inBox(end) },
    { place: `${side} what a box that snaps shows`, scene: snapping(end) },
    {
      place: `${side} what a box that snaps shows, at zoom 1.5`,
      scene: snapping(end, "zoom: 1.5"),
      drawnBy: "zoom",
    },
    // A box drawn larger or smaller than it is laid out: its rectangle and its scroll position are
    // then in other pixels.
    ...(["zoom", "scale"] as const).flatMap((property) =>
      [1.5, 0.75].map((factor) => ({
        place: `${side} what a box at ${property} ${factor} shows`,
        scene: inBox(end, `${property}: ${factor}; transform-origin: 0 0`),
        drawnBy: property,
      })),
    ),
  ]),
  {
    place: "above a scrolling box, itself below the window",
    scene: (root) => inBox("end")(tall(root)),
  },
  { place: "past the line a right-to-left box shows", scene: pastTheLine, dir: "rtl" },
  { place: "under a sticky header", scene: underHeader },
];

// effect/ui/kit 4.2.2 measures a popup under `zoom` in two kinds of pixels. One reaches past the
// edge of a window as narrow as a phone's, so those tests have a wider one. A Select laid over its
// trigger may cut its option off there, and in a right-to-left page it lies beside the trigger and
// past the window's edge, so it is tested in neither.
const placesOf = (name: string) =>
  places.filter(
    ({ drawnBy, dir }) =>
      name !== "a Select over its trigger" || (drawnBy !== "zoom" && dir === undefined),
  );

// The page's own element outlives a test.
const pageStyles = Effect.addFinalizer(() =>
  Effect.sync(() => document.documentElement.removeAttribute("style")),
);

describe.each(popups)("$name", ({ name, mount, trigger, opens, picks, picked, pick }) => {
  it.live.each(placesOf(name))(
    "opens in sight and takes the keys from $place",
    ({ scene, drawnBy, dir }) =>
      Effect.gen(function* () {
        const root = yield* container(dir);

        yield* restPointer;
        yield* pageStyles;
        yield* drawnBy === undefined ? Effect.void : wideWindow;

        const { block, leave, shows } = scene(root);

        yield* mount(block);
        yield* focusByKeyboard(trigger());
        leave(trigger());
        expect(isWithin(trigger().getBoundingClientRect(), shows())).toBe(false);

        yield* press(opens);
        yield* eventually(() => isSeen(popupOf(focused())) && isSeen(focused()), true);
        expect(isWithin(trigger().getBoundingClientRect(), shows())).toBe(true);
        expect(isInWindow(trigger())).toBe(true);

        yield* press(picks);
        yield* eventually(() => picked(block), pick);
      }),
  );
});

const city = (name: string, multiple: boolean, values: ReadonlyArray<string>) => ({
  name,
  arrow: "Show the cities",
  mount: (root: Element) =>
    BrowserHost.mountEffect(City, { open: false, values, text: "", multiple }, root),
});

const fields = [
  city("a Combobox", false, []),
  // Its input lies on the last line of the field, after the chips.
  city("a Combobox with chips", true, ["krakow", "poznan"]),
  {
    name: "an Autocomplete",
    arrow: "Show the tags",
    mount: (root: Element) => BrowserHost.mountEffect(Tags, { open: false, text: "" }, root),
  },
];

const sides: ReadonlyArray<Place> = ends.flatMap(({ end, side }) => [
  { place: `${side} the window`, scene: inWindow(end) },
  { place: `${side} the part a scrolling box shows`, scene: inBox(end) },
]);

const listOf = (trigger: Element) =>
  document.getElementById(trigger.getAttribute("aria-controls") ?? "");

// The list of these leaves the focus in the field, so what the key was pressed on is brought into
// view, and not the popup that holds the focus.
describe.each(fields)("$name", ({ mount, arrow }) => {
  const input = () => page.getByRole("combobox").element();
  const button = () => page.getByRole("button", { name: arrow }).element();

  const from = [
    { key: "{ArrowDown}", on: "the input", trigger: input },
    { key: "{ArrowUp}", on: "the input", trigger: input },
    { key: "{Enter}", on: "the arrow button", trigger: button },
  ];

  it.live.each(from.flatMap((opening) => sides.map((place) => ({ ...opening, ...place }))))(
    "opens in sight by $key on $on from $place",
    ({ key, trigger, scene }) =>
      Effect.gen(function* () {
        const root = yield* container();

        yield* restPointer;

        const { block, leave, shows } = scene(root);

        yield* mount(block);
        yield* focusByKeyboard(trigger());
        leave(trigger());
        expect(isWithin(trigger().getBoundingClientRect(), shows())).toBe(false);

        yield* press(key);
        yield* eventually(
          () => ({
            list: isSeen(popupOf(listOf(trigger()))),
            trigger: isWithin(trigger().getBoundingClientRect(), shows()),
          }),
          { list: true, trigger: true },
        );
        expect(isInWindow(trigger())).toBe(true);
        expect(focused()).toBe(trigger());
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

const inStickyHeader = (root: Element) => {
  tall(root);
  const header = root.insertAdjacentElement("afterbegin", document.createElement("div"));
  header?.setAttribute("style", `position: sticky; top: 0; block-size: ${headerHeight}px`);
  document.documentElement.style.scrollPaddingTop = `${headerHeight}px`;

  return { block: header ?? root, scroller: document.documentElement };
};

// A trigger that is in view, in a page or a box that a call to scroll it into view might move.
it.live.each([
  {
    place: "in a sticky header that the page has `scroll-padding` for",
    scene: inStickyHeader,
  },
  {
    place: "over a box that scrolls behind it",
    scene: (root: Element) => {
      const scroller = scrollbox(root);
      const block = tall(scroller).appendChild(document.createElement("div"));
      // Under the box, in the window: the box's own edge is no edge of it.
      block.style.cssText = "position: fixed; inset-block-start: 14rem";

      return { block, scroller };
    },
  },
  {
    place: "that takes no pointer",
    scene: (root: Element) => {
      const block = tall(root);
      block.style.paddingBlockStart = "700px";

      return { block, scroller: document.documentElement, takesNone: true };
    },
  },
])("scrolls nothing for a trigger $place", ({ scene }) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;
    yield* pageStyles;

    const { block, scroller, takesNone } = { takesNone: false, ...scene(root) };

    yield* BrowserHost.mountEffect(Row, { popup: "popover" }, block);

    const trigger = page.getByRole("button", { name: "Actions" }).element();

    if (takesNone) trigger.style.pointerEvents = "none";

    scroller.scrollTo({ top: 500, behavior: "instant" });
    yield* focusByKeyboard(trigger);
    expect(isInWindow(trigger)).toBe(true);

    yield* press("{Enter}");
    yield* eventually(() => isSeen(popupOf(focused())), true);
    expect(scroller.scrollTop).toBe(500);
  }),
);

// No hit test finds such a trigger. Chromium and WebKit then scroll as if the header had covered it.
it.live("may move the page by its `scroll-padding` for a trigger there that takes no pointer", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;
    yield* pageStyles;

    const { block } = inStickyHeader(root);

    yield* BrowserHost.mountEffect(Row, { popup: "popover" }, block);

    const trigger = page.getByRole("button", { name: "Actions" }).element();

    trigger.style.pointerEvents = "none";
    scrollTo({ top: 500, behavior: "instant" });
    yield* focusByKeyboard(trigger);
    yield* press("{Enter}");
    yield* eventually(() => isSeen(popupOf(focused())), true);
    expect(isInWindow(trigger)).toBe(true);
    expect(scrollY).toBeGreaterThanOrEqual(500 - headerHeight);
    expect(scrollY).toBeLessThanOrEqual(500);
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

interface Controlled {
  readonly popup: string;
  readonly trigger: () => HTMLElement | SVGElement;
  /** Mounts the page, with what the app opens and closes the popup by. */
  readonly show: (
    root: Element,
    declines?: boolean,
  ) => Effect.Effect<{ readonly open: () => void; readonly close: () => void }, never, Scope.Scope>;
}

/** A popup whose items the arrow keys move between. */
interface Navigated extends Controlled {
  /** What the first two items say. */
  readonly items: readonly [first: string, second: string];
}

const row = (popup: "menu" | "popover"): Pick<Controlled, "trigger" | "show"> => ({
  trigger: () => page.getByRole("button", { name: "Actions" }).element(),
  show: (root, declines) =>
    Effect.map(BrowserHost.mountEffect(Row, { popup, declines }, root), ({ send }) => ({
      open: () => send(RowMessage.Opened()),
      close: () => send(RowMessage.Closed()),
    })),
});

const navigated: ReadonlyArray<Navigated> = [
  { popup: "a Menu", ...row("menu"), items: ["Rename", "Delete"] },
  {
    popup: "a Select",
    trigger: () => page.getByRole("combobox", { name: "Region" }).element(),
    show: (root, declines) =>
      Effect.map(
        BrowserHost.mountEffect(
          Region,
          { open: false, value: null, aligned: false, declines },
          root,
        ),
        ({ send }) => ({
          open: () => send(RegionMessage.Opened()),
          close: () => send(RegionMessage.Closed()),
        }),
      ),
    items: ["Frankfurt", "Paris"],
  },
];

const controlled: ReadonlyArray<Controlled> = [
  ...navigated,
  { popup: "a Popover", ...row("popover") },
];

// The layer of a Popover is around its positioner.
const layerIn = (root: Element) =>
  root.querySelector(":popover-open [data-side], [data-side]:popover-open");

const isHiddenWithTrigger = (root: Element) => () =>
  layerIn(root)?.hasAttribute("data-anchor-hidden") ?? false;

// effect/ui/kit keeps where a popup was when it last showed, and opens the next one with that.
it.live.each(navigated)(
  "gives the keys to $popup that the app showed out of sight before",
  ({ show, trigger }) =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* restPointer;

      const { open, close } = yield* show(tall(root));

      open();
      yield* eventually(isHiddenWithTrigger(root), true);
      close();
      yield* eventually(() => layerIn(root), null);
      yield* focusByKeyboard(trigger());
      yield* press("{Enter}");
      yield* eventually(() => isSeen(popupOf(focused())) && isSeen(focused()), true);
    }),
);

// No hit test finds a trigger with this, wherever it is.
const takesNoPointer = (root: Element) => {
  const none = root.appendChild(document.createElement("style"));
  none.textContent = '[aria-expanded="true"] { pointer-events: none }';
};

it.live.each(navigated)(
  "gives the keys to $popup that showed out of sight before, whose open trigger takes no pointer",
  ({ show, trigger, items }) =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* restPointer;
      takesNoPointer(root);

      const { open, close } = yield* show(tall(root));

      open();
      yield* eventually(isHiddenWithTrigger(root), true);
      close();
      // effect/ui/kit takes the layer away as it emits `Settled`.
      yield* eventually(() => layerIn(root), null);

      trigger().scrollIntoView({ block: "center", behavior: "instant" });
      yield* focusByKeyboard(trigger());
      yield* press("{Enter}");
      yield* eventually(() => focused()?.textContent, items[0]);
      yield* press("{ArrowDown}");
      yield* eventually(() => focused()?.textContent, items[1]);
      yield* eventually(() => isSeen(focused()), true);
    }),
);

it.live("gives the keys to a ContextMenu whose area was scrolled away while it last showed", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;
    yield* BrowserHost.mountEffect(Document, { open: null }, tall(root));

    const area = page.getByLabelText("report.pdf").element();

    area.scrollIntoView({ block: "center", behavior: "instant" });
    yield* focusByKeyboard(area);
    yield* press("{Shift>}{F10}{/Shift}");
    yield* eventually(() => isSeen(popupOf(focused())) && isSeen(focused()), true);
    scrollTo({ top: 0, behavior: "instant" });
    yield* eventually(isHiddenWithTrigger(root), true);
    yield* press("{Escape}");
    yield* eventually(() => layerIn(root), null);

    yield* focusByKeyboard(area);
    expect(isInWindow(area)).toBe(false);
    yield* press("{Shift>}{F10}{/Shift}");
    yield* eventually(() => isSeen(popupOf(focused())) && isSeen(focused()), true);
  }),
);

const leave = () => scrollTo({ top: 0, behavior: "instant" });

// effect/ui/kit marks the button as it marks the area, and the button is nearer to the focus.
it.live("brings a ContextMenu's area into view from a button in it that has an open Tooltip", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;
    yield* BrowserHost.mountEffect(Document, { open: null }, tall(root), { key: "document" });

    const area = page.getByLabelText("report.pdf").element();
    const block = area.appendChild(document.createElement("div"));

    yield* BrowserHost.mountEffect(Tips, { open: null }, block, { key: "tips" });

    const bold = page.getByRole("button", { name: "Bold" }).element();

    yield* focusByKeyboard(bold);
    yield* eventually(() => bold.hasAttribute("data-popup-open"), true);
    scrolledTo("end", document.documentElement);
    yield* settle;
    expect(bold.hasAttribute("data-popup-open")).toBe(true);
    expect(isInWindow(area)).toBe(false);

    yield* press("{Shift>}{F10}{/Shift}");
    yield* eventually(() => isSeen(popupOf(focused())) && isSeen(focused()), true);
    expect(isInWindow(area)).toBe(true);
  }),
);

// Every area of a menu names it, and only the one it opens from is marked as active.
it.live(
  "brings the area that a key opens a ContextMenu from into view, not another area of that menu",
  () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* restPointer;
      // A menu is wider than its area, and this one has to fit in the narrowest window.
      root.style.inlineSize = "10rem";
      yield* BrowserHost.mountEffect(Files, {}, root);

      const first = page.getByLabelText("notes.txt").element();
      const second = page.getByLabelText("budget.csv").element();

      second.style.marginBlock = `${far}px`;
      yield* focusByKeyboard(second);
      leave();
      expect(isInWindow(first)).toBe(true);
      expect(isInWindow(second)).toBe(false);

      yield* press("{Shift>}{F10}{/Shift}");
      yield* eventually(() => isSeen(popupOf(focused())) && isSeen(focused()), true);
      expect(isInWindow(second)).toBe(true);
    }),
);

const outOfSight = Effect.gen(function* () {
  const root = yield* container();

  yield* restPointer;
  yield* BrowserHost.mountEffect(Document, { open: null }, tall(root));

  const area = page.getByLabelText("report.pdf").element();

  expect(isInWindow(area)).toBe(false);

  return { root, area };
});

// The Pointer Events specification has this type for an event that no pointing device made, and the
// event need not move the focus first.
it.live("opens a ContextMenu in sight for a `contextmenu` event with an empty `pointerType`", () =>
  Effect.gen(function* () {
    const { area } = yield* outOfSight;

    area.dispatchEvent(
      new PointerEvent("contextmenu", { bubbles: true, cancelable: true, pointerType: "" }),
    );
    yield* eventually(() => isSeen(popupOf(focused())) && isSeen(focused()), true);
    expect(isInWindow(area)).toBe(true);
  }),
);

// effect/ui/kit reads such an event as a pointer's.
it.live("scrolls nothing for a `contextmenu` event without a `pointerType`", () =>
  Effect.gen(function* () {
    const { root, area } = yield* outOfSight;
    const at = scrollY;

    area.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    yield* eventually(() => layerIn(root) !== null, true);
    yield* settle;
    yield* settle;
    expect(scrollY).toBe(at);
    expect(isInWindow(area)).toBe(false);
  }),
);

// Long enough that a busy machine finds the popup on its way out.
const slowExit = (root: Element) => {
  const slow = root.appendChild(document.createElement("style"));
  slow.textContent = "[data-side] > [data-closed] { transition-duration: 2s !important }";
};

// A popup that leaves before it is all there is gone as soon.
const isAllThere = () => {
  const popup = popupOf(focused());

  return popup !== null && getComputedStyle(popup).opacity === "1";
};

// It opens with where it was, too, where a key reopens it before it is gone.
describe.each(navigated)("$popup that a key reopens while it is closing", (popup) => {
  const { show, trigger, items } = popup;

  it.live.each([
    { closer: "Escape", byEscape: true, pointer: "a pointer" },
    { closer: "the app's state", byEscape: false, pointer: "a pointer" },
    { closer: "the app's state", byEscape: false, pointer: "no pointer" },
  ])("takes the arrow keys after $closer closed it, its trigger takes $pointer", (test) =>
    Effect.gen(function* () {
      const { byEscape, pointer } = test;
      const root = yield* container();

      yield* restPointer;
      slowExit(root);

      if (pointer === "no pointer") takesNoPointer(root);

      const { close } = yield* show(tall(root));

      yield* focusByKeyboard(trigger());
      yield* press("{Enter}");
      yield* eventually(isAllThere, true);

      const hides = Effect.andThen(Effect.sync(leave), eventually(isHiddenWithTrigger(root), true));

      const closes = Effect.andThen(
        byEscape ? press("{Escape}") : Effect.sync(close),
        eventually(() => focused() === trigger(), true),
      );

      // Escape does not close a Select that is out of sight.
      yield* byEscape ? Effect.andThen(closes, hides) : Effect.andThen(hides, closes);
      expect(trigger().getAttribute("aria-expanded")).toBe("false");
      expect(isHiddenWithTrigger(root)()).toBe(true);
      yield* press("{Enter}");
      yield* eventually(() => focused()?.textContent, items[0]);
      expect(isInWindow(trigger())).toBe(true);
      yield* press("{ArrowDown}");
      yield* eventually(() => focused()?.textContent, items[1]);
      yield* eventually(() => isSeen(focused()), true);
    }),
  );

  it.live("stays hidden while a box in the window cuts its trigger off", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* restPointer;
      slowExit(root);

      const box = root.appendChild(document.createElement("div"));
      box.style.cssText = "block-size: 12rem; overflow: clip";

      const block = box.appendChild(document.createElement("div"));
      const { close } = yield* show(block);

      yield* focusByKeyboard(trigger());
      yield* press("{Enter}");
      yield* eventually(isAllThere, true);
      block.style.paddingBlockStart = "20rem";
      yield* eventually(isHiddenWithTrigger(root), true);
      close();
      yield* eventually(() => focused() === trigger(), true);
      expect(isInWindow(trigger())).toBe(true);

      yield* press("{Enter}");
      yield* eventually(() => trigger().getAttribute("aria-expanded"), "true");
      yield* settle;
      yield* settle;
      expect(isHiddenWithTrigger(root)()).toBe(true);
    }),
  );

  // No part of it shows, and no scroll brings it nearer. No hit test says so of a trigger that takes
  // no pointer.
  it.live("stays hidden while its trigger, taller than the window, ends at the window's edge", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* restPointer;
      slowExit(root);
      takesNoPointer(root);

      const { close } = yield* show(root);

      yield* focusByKeyboard(trigger());
      yield* press("{Enter}");
      yield* eventually(isAllThere, true);
      trigger().style.cssText += "; position: fixed; block-size: 200vh; inset-block: auto 100%";
      yield* eventually(isHiddenWithTrigger(root), true);
      close();
      yield* eventually(() => focused() === trigger(), true);
      expect(trigger().getBoundingClientRect().bottom).toBe(0);

      yield* press("{Enter}");
      yield* eventually(() => trigger().getAttribute("aria-expanded"), "true");
      expect(isHiddenWithTrigger(root)()).toBe(true);
      yield* settle;
      yield* settle;
      expect(focused()).toBe(trigger());
    }),
  );
});

// effect/ui/kit goes on reporting the key as what opens the popup, so the page scrolls as for one.
// It forgets the key once the popup before has closed, or once the trigger that the app gave no
// popup loses the focus.
describe.each(controlled)("$popup that the app opens by its state after a key", (popup) => {
  const { show, trigger } = popup;
  const reading = 300;

  it.live("scrolls to its trigger while the one before is closing", () =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* restPointer;
      slowExit(root);

      const { open, close } = yield* show(tall(root));

      yield* focusByKeyboard(trigger());
      yield* press("{Enter}");
      yield* eventually(isAllThere, true);
      close();
      yield* eventually(() => focused() === trigger(), true);
      expect(layerIn(root)).not.toBe(null);

      scrollTo({ top: reading, behavior: "instant" });
      open();
      yield* eventually(() => isInWindow(trigger()), true);
    }),
  );

  it.live.each([
    { rests: "is still on the trigger", scrolls: true },
    { rests: "has left the trigger", scrolls: false },
  ])("after it turned the key down, scrolls ($scrolls) if the focus $rests", ({ scrolls }) =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* restPointer;

      const { open } = yield* show(tall(root), true);
      const next = root.appendChild(document.createElement("button"));

      yield* focusByKeyboard(trigger());
      yield* press("{Enter}");
      yield* settle;

      if (!scrolls) next.focus({ preventScroll: true });
      yield* settle;
      expect(layerIn(root)).toBe(null);

      scrollTo({ top: reading, behavior: "instant" });
      open();
      yield* eventually(() => layerIn(root) !== null, true);
      yield* settle;
      yield* settle;
      expect(isInWindow(trigger())).toBe(scrolls);
      expect(scrollY === reading).toBe(!scrolls);
    }),
  );
});

const share = (root: Element) => BrowserHost.mountEffect(Share, { open: false }, root);

const shareButton = () => page.getByRole("button", { name: "Share…" }).element();

it.live("opens in sight in a page the server drew", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const block = tall(root);

    yield* restPointer;

    const { html, state } = yield* HtmlServer.renderToHtml(Share, { open: false });
    // oxlint-disable-next-line kit/no-unsafe-html -- mounts server-rendered HTML to test hydration
    block.innerHTML = html;
    const instance = yield* HtmlHydrate.hydrateEffect(Share, { open: false }, block, state);

    yield* instance.adopted;
    yield* focusByKeyboard(shareButton());
    expect(isInWindow(shareButton())).toBe(false);

    yield* press("{Enter}");
    yield* eventually(() => isSeen(popupOf(focused())), true);
    expect(isInWindow(shareButton())).toBe(true);
  }),
);

it.live("opens in sight in a frame that is itself scrolled out of sight", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;

    const frame = tall(root).appendChild(document.createElement("iframe"));
    frame.style.cssText = "block-size: 24rem; inline-size: 100%";

    const inner = frame.contentDocument;

    if (inner === null) throw new Error("The frame has no document.");

    for (const style of document.querySelectorAll("style"))
      inner.head.append(style.cloneNode(true));

    const block = tall(inner.body);

    yield* share(block);

    const trigger = block.querySelector("button");

    trigger?.focus({ preventScroll: true });
    expect(scrollY).toBe(0);
    yield* press("{Enter}");
    yield* eventually(
      () => popupOf(inner.activeElement)?.checkVisibility({ visibilityProperty: true }),
      true,
    );

    // The window's pixels: the frame's place in it, and the trigger's in the frame.
    const { top } = frame.getBoundingClientRect();
    const box = trigger?.getBoundingClientRect();

    expect(top + (box?.top ?? Infinity)).toBeLessThan(innerHeight);
    expect(box?.bottom).toBeLessThanOrEqual(frame.clientHeight);
  }),
);
