// Runs in every engine: popups opened by state, hydration, or inside drawers/dialogs do not
// unexpectedly scroll the page or close.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost, HtmlHydrate, HtmlServer } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { City } from "../app/city.ts";
import { Document } from "../app/document.ts";
import { Filters } from "../app/filters.ts";
import { Message as NoteMessage, Note } from "../app/note.ts";
import { Message as RegionMessage, Region } from "../app/region.ts";
import { Message, Row } from "../app/row.ts";
import { Share } from "../app/share.ts";
import { container, eventually, focusByKeyboard, media, settle } from "./page.ts";
import { far, focused, isInWindow, isSeen, popupOf, restPointer, tall } from "./popups.ts";

const press = (key: string) => Effect.promise(() => userEvent.keyboard(key));

const reading = 300;

const stays = Effect.gen(function* () {
  for (let round = 0; round < 3; round += 1) {
    yield* settle;
    expect(scrollY).toBe(reading);
  }
});

const popupIn = (root: Element) =>
  Array.from(root.querySelectorAll('[id$="-popup"]')).find((popup) =>
    root.contains(popup.closest(":popover-open")),
  ) ?? null;

it.live.each([
  {
    popup: "Menu",
    mount: (root: Element) => BrowserHost.mountEffect(Document, { open: "actions" }, root),
  },
  {
    popup: "Popover",
    mount: (root: Element) => BrowserHost.mountEffect(Share, { open: true }, root),
  },
])("keeps scroll position when starting with an open $popup", ({ mount }) =>
  Effect.gen(function* () {
    const root = yield* container();
    const block = tall(root);

    scrollTo({ top: reading, behavior: "instant" });
    yield* mount(block);
    yield* eventually(() => popupIn(root) !== null, true);
    yield* stays;
  }),
);

it.live("keeps scroll position when hydrating a page with an open Popover", () =>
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

it.live("scrolls a controlled Select to its focused option only while trigger holds focus", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;

    const { send } = yield* BrowserHost.mountEffect(
      Region,
      { open: false, value: null, aligned: false },
      tall(root),
    );
    const trigger = page.getByRole("combobox", { name: "Region" }).element();
    const other = root.appendChild(document.createElement("button"));

    yield* focusByKeyboard(trigger);
    yield* press("{Enter}");
    yield* eventually(() => isSeen(popupOf(focused())), true);
    send(RegionMessage.Closed());
    yield* eventually(() => popupIn(root), null);

    scrollTo({ top: reading, behavior: "instant" });
    send(RegionMessage.Opened());
    yield* eventually(() => popupIn(root) !== null, true);
    yield* eventually(() => {
      const option = popupIn(root)?.querySelector('[role="option"]') ?? null;

      return scrollY > reading && option !== null && isInWindow(option);
    }, true);

    send(RegionMessage.Closed());
    yield* eventually(() => popupIn(root), null);
    other.focus({ preventScroll: true });
    yield* settle;

    scrollTo({ top: reading, behavior: "instant" });
    send(RegionMessage.Opened());
    yield* eventually(() => popupIn(root) !== null, true);
    yield* stays;
  }),
);

it.live("does not scroll a triggerless popup to another open popup trigger", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;

    const { send } = yield* BrowserHost.mountEffect(Note, { popup: "popover" }, root, {
      key: "note",
    });
    const block = tall(root);

    yield* BrowserHost.mountEffect(Row, { popup: "popover" }, block, { key: "other" });
    const trigger = page.getByRole("button", { name: "Actions" }).element();
    yield* focusByKeyboard(trigger);
    yield* press("{Enter}");
    yield* eventually(() => popupIn(block) !== null, true);
    yield* focusByKeyboard(trigger);
    scrollTo({ top: reading, behavior: "instant" });
    yield* settle;

    send(NoteMessage.Pressed());
    yield* eventually(() => page.getByText("Remember the milk.").query() !== null, true);
    yield* stays;
  }),
);

it.live("leaves the page to a modal dialog in a shadow root when opening by state", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const row = yield* BrowserHost.mountEffect(Row, { popup: "popover" }, tall(root));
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

it.live("keeps a popup open inside a sliding Drawer without moving the drawer", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const slow = root.appendChild(document.createElement("style"));
    slow.textContent = "[role=dialog] { transition-duration: 1s !important }";

    yield* restPointer;
    yield* BrowserHost.mountEffect(Filters, { open: null }, root, { key: "drawers" });
    yield* Effect.promise(() => page.getByRole("button", { name: "Filters" }).click());
    yield* eventually(() => page.getByRole("dialog", { name: "Filters" }).query() !== null, true);

    const panel = page.getByRole("dialog", { name: "Filters" }).element();
    const block = document.createElement("div");
    panel.prepend(block);

    const hasArrived = () => Math.round(panel.getBoundingClientRect().bottom) <= innerHeight;

    expect(hasArrived()).toBe(media.reducedMotion);
    yield* BrowserHost.mountEffect(Share, { open: false }, block);
    const trigger = page.getByRole("button", { name: "Share…" }).element();

    yield* focusByKeyboard(trigger);
    yield* press("{Enter}");
    yield* eventually(hasArrived, true);
    yield* eventually(() => isSeen(popupIn(block)), true);
    expect(Math.round(panel.getBoundingClientRect().bottom)).toBe(innerHeight);
    expect(isSeen(trigger)).toBe(true);
  }),
);

it.live("leaves the value of a Combobox in a scrolled-away Popover", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;

    const row = yield* BrowserHost.mountEffect(Row, { popup: "popover" }, tall(root), {
      key: "row",
    });
    const button = page.getByRole("button", { name: "Actions" }).element();

    yield* focusByKeyboard(button);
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

    scrollTo({ top: document.body.scrollHeight, behavior: "instant" });
    yield* eventually(() => root.querySelector("[data-anchor-hidden]") !== null, true);
    yield* settle;
    expect(input?.value).toBe("Kraków");
    expect(row.model()).toMatchObject({ open: true, closed: 0 });
  }),
);

it.live("leaves a Combobox open as its window shrinks and a tall ContextMenu unscrolled", () =>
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
    yield* Effect.promise(() => page.viewport(innerWidth, 380));
    yield* settle;
    yield* settle;
    expect(input.getAttribute("aria-expanded")).toBe("true");

    const menuRoot = yield* container();
    yield* BrowserHost.mountEffect(Document, { open: null }, tall(menuRoot));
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
