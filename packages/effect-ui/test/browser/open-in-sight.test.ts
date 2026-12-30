// Runs in every engine: a key on a trigger scrolled out of sight brings it into view so the popup
// shows beside it and takes keys; a trigger already in view does not scroll the page.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost, HtmlHydrate, HtmlServer } from "effect/ui/html";
import { describe, expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { City } from "../app/city.ts";
import { Document } from "../app/document.ts";
import { Files } from "../app/files.ts";
import { Region } from "../app/region.ts";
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
  readonly block: Element;
  readonly leave: (trigger: Element) => void;
  readonly shows: () => Box;
}

interface Place {
  readonly place: string;
  readonly scene: (root: Element) => Scene;
  readonly drawnBy?: "zoom" | "scale";
  readonly dir?: "rtl";
}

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

const snapping =
  (end: End, style = "") =>
  (root: Element): Scene => {
    const scene = inBox(end, `scroll-snap-type: y mandatory; ${style}`)(root);

    return {
      ...scene,
      leave: (trigger) => {
        if (trigger instanceof HTMLElement) trigger.style.scrollSnapAlign = "center";

        scene.block.before(stopAt("start"));
        scene.block.after(stopAt("end"));
        scene.leave(trigger);
      },
    };
  };

const headerHeight = 120;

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

const wideWindow = Effect.acquireRelease(
  Effect.gen(function* () {
    const { innerWidth, innerHeight } = window;

    yield* Effect.promise(() => page.viewport(1000, 1400));
    yield* settle;

    return { innerWidth, innerHeight };
  }),
  ({ innerWidth, innerHeight }) => Effect.promise(() => page.viewport(innerWidth, innerHeight)),
);

const pageStyles = Effect.addFinalizer(() =>
  Effect.sync(() => document.documentElement.removeAttribute("style")),
);

const runPlace = (popup: (typeof popups)[number], { scene, drawnBy, dir }: Place) =>
  Effect.gen(function* () {
    const root = yield* container(dir);

    yield* restPointer;
    yield* pageStyles;
    yield* drawnBy === undefined ? Effect.void : wideWindow;

    const { block, leave, shows } = scene(root);

    yield* popup.mount(block);
    yield* focusByKeyboard(popup.trigger());
    leave(popup.trigger());
    expect(isWithin(popup.trigger().getBoundingClientRect(), shows())).toBe(false);

    yield* press(popup.opens);
    yield* eventually(() => isSeen(popupOf(focused())) && isSeen(focused()), true);
    expect(isWithin(popup.trigger().getBoundingClientRect(), shows())).toBe(true);
    expect(isInWindow(popup.trigger())).toBe(true);

    yield* press(popup.picks);
    yield* eventually(() => popup.picked(block), popup.pick);
  });

const [menuPopup] = popups;

if (menuPopup === undefined) throw new Error("Missing menu popup fixture.");

describe("every popup family opens in sight and takes keys", () => {
  it.live.each(popups)("$name from above the window", (popup) =>
    runPlace(popup, { place: "above the window", scene: inWindow("end") }),
  );
});

describe("scroll containers, transforms, RTL and sticky headers", () => {
  it.live.each<Place>([
    { place: "below the window", scene: inWindow("start") },
    { place: "above a scrolling box", scene: inBox("end") },
    { place: "below a scrolling box", scene: inBox("start") },
    { place: "above a snapping box", scene: snapping("end") },
    {
      place: "above a snapping box at zoom 1.5",
      scene: snapping("end", "zoom: 1.5"),
      drawnBy: "zoom",
    },
    {
      place: "above a scaled box (0.75)",
      scene: inBox("end", "scale: 0.75; transform-origin: 0 0"),
      drawnBy: "scale",
    },
    {
      place: "above a scrolling box below the window",
      scene: (root) => inBox("end")(tall(root)),
    },
    { place: "past the line in RTL", scene: pastTheLine, dir: "rtl" },
    { place: "under a sticky header", scene: underHeader },
  ])("brings a Menu trigger into view from $place", (place) => runPlace(menuPopup, place));
});

const listOf = (trigger: Element) =>
  document.getElementById(trigger.getAttribute("aria-controls") ?? "");

describe("input-anchored popups keep focus in the field", () => {
  it.live.each([
    {
      name: "Combobox",
      key: "{ArrowDown}",
      place: "window",
      scene: inWindow("end"),
      mount: (root: Element) =>
        BrowserHost.mountEffect(City, { open: false, values: [], text: "", multiple: false }, root),
      trigger: () => page.getByRole("combobox").element(),
    },
    {
      name: "Combobox with chips",
      key: "{Enter}",
      place: "scrollbox",
      scene: inBox("start"),
      mount: (root: Element) =>
        BrowserHost.mountEffect(
          City,
          { open: false, values: ["krakow", "poznan"], text: "", multiple: true },
          root,
        ),
      trigger: () => page.getByRole("button", { name: "Show the cities" }).element(),
    },
    {
      name: "Autocomplete",
      key: "{ArrowUp}",
      place: "window",
      scene: inWindow("start"),
      mount: (root: Element) => BrowserHost.mountEffect(Tags, { open: false, text: "" }, root),
      trigger: () => page.getByRole("combobox").element(),
    },
  ])("$name opens in sight by $key in $place", ({ key, scene, mount, trigger }) =>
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

it.live("moves the page no further than needed, and instantly under smooth scrolling", () =>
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

    const record = () => {
      if (scrollY !== at) steps.push(Math.round(scrollY - at));
    };

    yield* Effect.acquireRelease(
      Effect.sync(() => addEventListener("scroll", record)),
      () => Effect.sync(() => removeEventListener("scroll", record)),
    );
    yield* press("{Enter}");
    yield* isOpen(trigger);
    yield* eventually(() => steps, [height - 10]);
  }),
);

it.live("scrolls nothing for a trigger already in view in a sticky header or by pointer", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;
    yield* pageStyles;

    tall(root);
    const header = root.insertAdjacentElement("afterbegin", document.createElement("div"));
    header?.setAttribute("style", `position: sticky; top: 0; block-size: ${headerHeight}px`);
    document.documentElement.style.scrollPaddingTop = `${headerHeight}px`;

    yield* BrowserHost.mountEffect(Row, { popup: "popover" }, header ?? root);

    const trigger = page.getByRole("button", { name: "Actions" }).element();

    scrollTo({ top: 500, behavior: "instant" });
    yield* focusByKeyboard(trigger);
    expect(isInWindow(trigger)).toBe(true);

    yield* press("{Enter}");
    yield* eventually(() => isSeen(popupOf(focused())), true);
    expect(scrollY).toBe(500);
  }),
);

it.live("keeps the page still under a pointer click on a peeking trigger", () =>
  Effect.gen(function* () {
    const { trigger, at } = yield* peeking;

    yield* Effect.promise(() => userEvent.click(trigger, { position: { x: 20, y: 5 } }));
    yield* isOpen(trigger);
    expect(scrollY).toBe(at);
  }),
);

const layerIn = (root: Element) =>
  root.querySelector(":popover-open [data-side], [data-side]:popover-open");

const isHiddenWithTrigger = (root: Element) => () =>
  layerIn(root)?.hasAttribute("data-anchor-hidden") ?? false;

const slowExit = (root: Element) => {
  const slow = root.appendChild(document.createElement("style"));
  slow.textContent = "[data-side] > [data-closed] { transition-duration: 2s !important }";
};

const menuRow = (root: Element, declines?: boolean) =>
  Effect.map(BrowserHost.mountEffect(Row, { popup: "menu", declines }, root), ({ send }) => ({
    open: () => send(RowMessage.Opened()),
    close: () => send(RowMessage.Closed()),
  }));

const isAllThere = () => {
  const popup = popupOf(focused());

  return popup !== null && getComputedStyle(popup).opacity === "1";
};

it.live("reopens a closing Menu in sight and accepts arrow navigation", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;
    slowExit(root);
    yield* menuRow(tall(root));

    const trigger = page.getByRole("button", { name: "Actions" }).element();

    yield* focusByKeyboard(trigger);
    yield* press("{Enter}");
    yield* eventually(isAllThere, true);
    yield* press("{Escape}");
    yield* eventually(() => focused() === trigger, true);
    scrollTo({ top: 0, behavior: "instant" });
    yield* eventually(isHiddenWithTrigger(root), true);

    yield* press("{Enter}");
    yield* eventually(() => focused()?.textContent, "Rename");
    expect(isInWindow(trigger)).toBe(true);
    yield* press("{ArrowDown}");
    yield* eventually(() => focused()?.textContent, "Delete");
  }),
);

it.live("scrolls a controlled Menu only if focus stays on its trigger after a declined key", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;

    const { open } = yield* menuRow(tall(root), true);
    const trigger = page.getByRole("button", { name: "Actions" }).element();
    const other = root.appendChild(document.createElement("button"));

    yield* focusByKeyboard(trigger);
    yield* press("{Enter}");
    yield* settle;
    other.focus({ preventScroll: true });
    yield* settle;

    scrollTo({ top: 300, behavior: "instant" });
    open();
    yield* eventually(() => layerIn(root) !== null, true);
    yield* settle;
    expect(scrollY).toBe(300);
    expect(isInWindow(trigger)).toBe(false);
  }),
);

it.live("opens a ContextMenu from the active area and handles empty vs missing pointerType", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;
    root.style.inlineSize = "10rem";
    yield* BrowserHost.mountEffect(Files, {}, root);

    const first = page.getByLabelText("notes.txt").element();
    const second = page.getByLabelText("budget.csv").element();

    second.style.marginBlock = `${far}px`;
    yield* focusByKeyboard(second);
    scrollTo({ top: 0, behavior: "instant" });
    expect(isInWindow(first)).toBe(true);
    expect(isInWindow(second)).toBe(false);

    yield* press("{Shift>}{F10}{/Shift}");
    yield* eventually(() => isSeen(popupOf(focused())) && isSeen(focused()), true);
    expect(isInWindow(second)).toBe(true);
  }),
);

it.live("brings a ContextMenu area into view from a nested button with an open Tooltip", () =>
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
    expect(isInWindow(area)).toBe(false);

    yield* press("{Shift>}{F10}{/Shift}");
    yield* eventually(() => isSeen(popupOf(focused())) && isSeen(focused()), true);
    expect(isInWindow(area)).toBe(true);
  }),
);

it.live("opens a ContextMenu in sight for empty pointerType but not missing pointerType", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;
    yield* BrowserHost.mountEffect(Document, { open: null }, tall(root));

    const area = page.getByLabelText("report.pdf").element();
    const at = scrollY;

    area.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true }));
    yield* eventually(() => layerIn(root) !== null, true);
    yield* settle;
    expect(scrollY).toBe(at);
    expect(isInWindow(area)).toBe(false);

    yield* press("{Escape}");
    yield* eventually(() => layerIn(root), null);

    area.dispatchEvent(
      new PointerEvent("contextmenu", { bubbles: true, cancelable: true, pointerType: "" }),
    );
    yield* eventually(() => isSeen(popupOf(focused())) && isSeen(focused()), true);
    expect(isInWindow(area)).toBe(true);
  }),
);

it.live("opens in sight after hydration and inside a scrolled-out iframe", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const block = tall(root);

    yield* restPointer;

    const { html, state } = yield* HtmlServer.renderToHtml(Share, { open: false });
    // oxlint-disable-next-line kit/no-unsafe-html -- mounts server-rendered HTML to test hydration
    block.innerHTML = html;
    const instance = yield* HtmlHydrate.hydrateEffect(Share, { open: false }, block, state);

    yield* instance.adopted;
    const button = page.getByRole("button", { name: "Share…" }).element();
    yield* focusByKeyboard(button);
    expect(isInWindow(button)).toBe(false);

    yield* press("{Enter}");
    yield* eventually(() => isSeen(popupOf(focused())), true);
    expect(isInWindow(button)).toBe(true);
    yield* press("{Escape}");

    const frameRoot = yield* container();
    const frame = tall(frameRoot).appendChild(document.createElement("iframe"));
    frame.style.cssText = "block-size: 24rem; inline-size: 100%";

    const inner = frame.contentDocument;

    if (inner === null) throw new Error("The frame has no document.");

    for (const style of document.querySelectorAll("style")) {
      inner.head.append(style.cloneNode(true));
    }

    const innerBlock = tall(inner.body);
    yield* BrowserHost.mountEffect(Share, { open: false }, innerBlock);

    const trigger = innerBlock.querySelector("button");
    trigger?.focus({ preventScroll: true });
    scrollTo({ top: 0, behavior: "instant" });
    yield* press("{Enter}");
    yield* eventually(
      () => popupOf(inner.activeElement)?.checkVisibility({ visibilityProperty: true }),
      true,
    );

    const { top } = frame.getBoundingClientRect();
    const box = trigger?.getBoundingClientRect();

    expect(top + (box?.top ?? Infinity)).toBeLessThan(innerHeight);
    expect(box?.bottom).toBeLessThanOrEqual(frame.clientHeight);
  }),
);
