// Runs in every engine: a key on a trigger that is scrolled out of sight. Someone tabs to a button,
// scrolls on to read and presses Enter: the trigger comes back into view, and the popup shows beside
// it and takes the keys. Where the trigger is in view, nothing scrolls.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost, HtmlHydrate, HtmlServer } from "effect/ui/html";
import { describe, expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Message as RegionMessage, Region } from "../app/region.ts";
import { Message as RowMessage, Row } from "../app/row.ts";
import { Share } from "../app/share.ts";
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

describe.each(popups)("$name", ({ name, mount, trigger, picks, picked, pick }) => {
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

        yield* press("{Enter}");
        yield* eventually(() => isSeen(popupOf(focused())) && isSeen(focused()), true);
        expect(isWithin(trigger().getBoundingClientRect(), shows())).toBe(true);
        expect(isInWindow(trigger())).toBe(true);

        yield* press(picks);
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

// A trigger that is in view, in a page or a box that a call to scroll it into view might move.
it.live.each([
  {
    place: "in a sticky header that the page has `scroll-padding` for",
    scene: (root: Element) => {
      tall(root);
      const header = root.insertAdjacentElement("afterbegin", document.createElement("div"));
      header?.setAttribute("style", `position: sticky; top: 0; block-size: ${headerHeight}px`);
      document.documentElement.style.scrollPaddingTop = `${headerHeight}px`;

      return { block: header ?? root, scroller: document.documentElement };
    },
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

it.live("keeps the page still under a pointer that presses what shows of the trigger", () =>
  Effect.gen(function* () {
    const { trigger, at } = yield* peeking;

    // At a place of the trigger that shows: a click at its middle would scroll there first.
    yield* Effect.promise(() => userEvent.click(trigger, { position: { x: 20, y: 5 } }));
    yield* isOpen(trigger);
    expect(scrollY).toBe(at);
  }),
);

// effect/ui/kit keeps where a popup was when it last showed, and opens the next one with that.
it.live.each([
  {
    popup: "a Menu",
    trigger: () => page.getByRole("button", { name: "Actions" }).element(),
    show: (root: Element) =>
      Effect.map(BrowserHost.mountEffect(Row, { popup: "menu" }, root), ({ send }) => ({
        open: () => send(RowMessage.Opened()),
        close: () => send(RowMessage.Closed()),
      })),
  },
  {
    popup: "a Select",
    trigger: () => page.getByRole("combobox", { name: "Region" }).element(),
    show: (root: Element) =>
      Effect.map(
        BrowserHost.mountEffect(Region, { open: false, value: null, aligned: false }, root),
        ({ send }) => ({
          open: () => send(RegionMessage.Opened()),
          close: () => send(RegionMessage.Closed()),
        }),
      ),
  },
])("gives the keys to $popup that the app showed out of sight before", ({ show, trigger }) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;

    const { open, close } = yield* show(tall(root));
    const layer = () => root.querySelector("[data-side]:popover-open");

    open();
    yield* eventually(() => layer()?.hasAttribute("data-anchor-hidden"), true);
    close();
    yield* eventually(layer, null);
    yield* focusByKeyboard(trigger());
    yield* press("{Enter}");
    yield* eventually(() => isSeen(popupOf(focused())) && isSeen(focused()), true);
  }),
);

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
