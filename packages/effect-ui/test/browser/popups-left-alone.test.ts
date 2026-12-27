// Runs in every engine: what does not move the page or close a popup. The package scrolls for one
// thing alone, a key on a trigger out of sight (open-in-sight.test.ts). A popup that the app opens
// by its state scrolls nothing, and one that is open stays with the app, wherever its trigger goes.

import { it } from "@effect/vitest";
import { Effect, type Scope } from "effect";
import { BrowserHost, HtmlHydrate, HtmlServer } from "effect/ui/html";
import { describe, expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { City } from "../app/city.ts";
import { Document } from "../app/document.ts";
import { Filters } from "../app/filters.ts";
import { Region } from "../app/region.ts";
import { Message, Row } from "../app/row.ts";
import { Share } from "../app/share.ts";
import { container, eventually, focusByKeyboard, media, settle } from "./page.ts";
import { far, focused, isSeen, popupOf, restPointer, tall } from "./popups.ts";

const press = (key: string) => Effect.promise(() => userEvent.keyboard(key));

// Where the reader is, and the popup's trigger is not.
const reading = 300;

const stays = Effect.gen(function* () {
  for (let round = 0; round < 5; round += 1) {
    yield* settle;
    expect(scrollY).toBe(reading);
  }
});

// The popup that shows in `root`, whether or not it is hidden with its trigger.
const popupIn = (root: Element) =>
  Array.from(root.querySelectorAll('[id$="-popup"]')).find((popup) =>
    root.contains(popup.closest(":popover-open")),
  ) ?? null;

// A DatePicker is not among them: effect/ui/kit focuses a day in it, and the browser scrolls there.
const openers: ReadonlyArray<{
  readonly popup: string;
  readonly mount: (root: Element) => Effect.Effect<unknown, never, Scope.Scope>;
}> = [
  {
    popup: "Menu",
    mount: (root) => BrowserHost.mountEffect(Document, { open: "actions" }, root),
  },
  {
    popup: "Select",
    mount: (root) =>
      BrowserHost.mountEffect(Region, { open: true, value: null, aligned: false }, root),
  },
  {
    popup: "Combobox",
    mount: (root) => BrowserHost.mountEffect(City, { open: true, values: [], text: "" }, root),
  },
  { popup: "Popover", mount: (root) => BrowserHost.mountEffect(Share, { open: true }, root) },
];

describe.each(openers)("a page that starts with a $popup open", ({ mount }) => {
  it.live("stays where the reader is", () =>
    Effect.gen(function* () {
      const root = yield* container();
      const block = tall(root);

      scrollTo({ top: reading, behavior: "instant" });
      yield* mount(block);
      yield* eventually(() => popupIn(root) !== null, true);
      yield* stays;
    }),
  );
});

it.live("stays where the reader is as a page with an open Popover hydrates", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const block = tall(root);
    const { html, state } = yield* HtmlServer.renderToHtml(Share, { open: true });
    // oxlint-disable-next-line kit/no-unsafe-html -- mounts server-rendered HTML to test hydration
    block.innerHTML = html;
    scrollTo({ top: reading, behavior: "instant" });

    const instance = yield* HtmlHydrate.hydrateEffect(Share, { open: true }, block, state);

    yield* instance.adopted;
    yield* eventually(() => popupIn(root) !== null, true);
    yield* stays;
  }),
);

const kinds = [{ popup: "menu" }, { popup: "popover" }] as const;

const button = () => page.getByRole("button", { name: "Actions" }).element();

describe.each(kinds)("a $popup the app opens by its state", ({ popup }) => {
  it.live("scrolls nothing, also after a key opened it before", () =>
    Effect.gen(function* () {
      const root = yield* container();
      const row = yield* BrowserHost.mountEffect(Row, { popup }, tall(root));

      yield* focusByKeyboard(button());
      yield* press("{Enter}");
      yield* eventually(() => isSeen(popupOf(focused())), true);
      row.send(Message.Closed());
      yield* eventually(() => popupIn(root), null);

      scrollTo({ top: reading, behavior: "instant" });
      row.send(Message.Opened());
      yield* eventually(() => popupIn(root) !== null, true);
      yield* stays;
    }),
  );

  it.live("leaves the page to a modal dialog in a shadow root", () =>
    Effect.gen(function* () {
      const root = yield* container();
      const row = yield* BrowserHost.mountEffect(Row, { popup }, tall(root));
      const shadow = root.appendChild(document.createElement("div")).attachShadow({ mode: "open" });
      const dialog = shadow.appendChild(document.createElement("dialog"));
      const cancel = dialog.appendChild(document.createElement("button"));

      scrollTo({ top: reading, behavior: "instant" });
      dialog.showModal();
      cancel.focus();
      row.send(Message.Opened());
      yield* eventually(() => popupIn(root) !== null, true);
      yield* stays;
      expect(row.model()).toMatchObject({ open: true, closed: 0 });
    }),
  );
});

// The panel is out of the window for a while as it slides in, and so is all that is in it.
describe.each([
  { edge: "bottom", drawer: "Filters" },
  { edge: "end", drawer: "Outline" },
])("in a Drawer that slides in from the $edge", ({ edge, drawer }) => {
  const slidingIn = Effect.gen(function* () {
    const root = yield* container();

    // Slow enough that a busy machine finds the panel on its way.
    const slow = root.appendChild(document.createElement("style"));
    slow.textContent = "[role=dialog] { transition-duration: 1s !important }";

    yield* restPointer;
    yield* BrowserHost.mountEffect(Filters, { open: null }, root, { key: "drawers" });
    yield* Effect.promise(() => page.getByRole("button", { name: drawer }).click());
    yield* eventually(() => page.getByRole("dialog", { name: drawer }).query() !== null, true);

    const panel = page.getByRole("dialog", { name: drawer }).element();
    const block = document.createElement("div");
    panel.prepend(block);

    return { panel, block };
  });

  const hasArrived = (panel: Element) => () => {
    const { bottom, right } = panel.getBoundingClientRect();

    return edge === "bottom" ? Math.round(bottom) <= innerHeight : Math.round(right) <= innerWidth;
  };

  it.live.each(openers)("a $popup that opens with it stays open", ({ mount }) =>
    Effect.gen(function* () {
      const { panel, block } = yield* slidingIn;

      // Under reduced motion it fades in where it is.
      expect(hasArrived(panel)()).toBe(media.reducedMotion);
      yield* mount(block);
      yield* eventually(hasArrived(panel), true);
      yield* eventually(() => isSeen(popupIn(block)), true);
    }),
  );

  it.live("a key opens a popup without moving the drawer", () =>
    Effect.gen(function* () {
      const { panel, block } = yield* slidingIn;

      yield* BrowserHost.mountEffect(Share, { open: false }, block);

      const trigger = page.getByRole("button", { name: "Share…" }).element();

      yield* focusByKeyboard(trigger);
      yield* press("{Enter}");
      yield* eventually(hasArrived(panel), true);
      yield* eventually(() => isSeen(popupIn(block)), true);

      const { bottom, right } = panel.getBoundingClientRect();

      expect(Math.round(edge === "bottom" ? bottom : right)).toBe(
        edge === "bottom" ? innerHeight : innerWidth,
      );
      expect(isSeen(trigger)).toBe(true);
    }),
  );
});

it.live("leaves the value of a Combobox in a Popover that is scrolled away", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;

    const row = yield* BrowserHost.mountEffect(Row, { popup: "popover" }, tall(root), {
      key: "row",
    });

    yield* focusByKeyboard(button());
    yield* press("{Enter}");
    yield* eventually(() => isSeen(popupOf(focused())), true);

    const block = document.createElement("div");
    popupOf(focused())?.append(block);
    yield* BrowserHost.mountEffect(
      City,
      { open: false, values: ["krakow"], text: "Kraków" },
      block,
      { key: "city" },
    );
    const input = block.querySelector("input");
    input?.focus();
    expect(focused()).toBe(input);

    scrollTo({ top: document.body.scrollHeight, behavior: "instant" });
    yield* eventually(() => root.querySelector("[data-anchor-hidden]") !== null, true);
    yield* settle;
    yield* settle;
    expect(input?.value).toBe("Kraków");
    expect(row.model()).toMatchObject({ open: true, closed: 0 });
  }),
);

it.live("leaves a Combobox open as its window shrinks", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;
    yield* Effect.acquireRelease(
      Effect.promise(async () => {
        const { innerWidth, innerHeight } = window;
        await page.viewport(innerWidth, 720);

        return { innerWidth, innerHeight };
      }),
      ({ innerWidth, innerHeight }) => Effect.promise(() => page.viewport(innerWidth, innerHeight)),
    );

    const block = root.appendChild(document.createElement("div"));
    block.style.paddingBlockStart = "500px";
    yield* BrowserHost.mountEffect(City, { open: false, values: [], text: "" }, block);

    const input = page.getByRole("combobox", { name: "City" }).element();

    yield* focusByKeyboard(input);
    yield* press("{ArrowDown}");
    yield* eventually(() => isSeen(popupIn(root)), true);
    // As an on-screen keyboard leaves it, where that resizes the page.
    yield* Effect.promise(() => page.viewport(innerWidth, 380));
    yield* settle;
    yield* settle;
    yield* settle;
    expect(input.getAttribute("aria-expanded")).toBe("true");
  }),
);

it.live("opens a ContextMenu on an area taller than the window without a scroll", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;
    yield* BrowserHost.mountEffect(Document, { open: null }, tall(root));

    const area = page.getByLabelText("report.pdf").element();
    area.style.blockSize = `${far}px`;
    scrollBy({ top: area.getBoundingClientRect().top - 300, behavior: "instant" });

    const at = scrollY;

    yield* focusByKeyboard(area);
    yield* press("{Shift>}{F10}{/Shift}");
    yield* eventually(() => isSeen(popupOf(focused())), true);
    expect(scrollY).toBe(at);
  }),
);
