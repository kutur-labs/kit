// Runs in every engine: what does not move the page or close a popup. The package scrolls for one
// thing alone, a key on a trigger out of sight (open-in-sight.test.ts). A popup that the app opens
// by its state scrolls nothing, and one that is open stays with the app, wherever its trigger goes.

import { it } from "@effect/vitest";
import { Effect, type Scope } from "effect";
import { BrowserHost, HtmlHydrate, HtmlServer } from "effect/ui/html";
import { describe, expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { City, Message as CityMessage } from "../app/city.ts";
import { Document } from "../app/document.ts";
import { Filters } from "../app/filters.ts";
import { Message as NoteMessage, Note } from "../app/note.ts";
import { Message as RegionMessage, Region } from "../app/region.ts";
import { Message, Row } from "../app/row.ts";
import { Share } from "../app/share.ts";
import { Message as TagsMessage, Tags } from "../app/tags.ts";
import { Tips } from "../app/tips.ts";
import { container, eventually, focusByKeyboard, media, settle } from "./page.ts";
import { far, focused, isInWindow, isSeen, popupOf, restPointer, tall } from "./popups.ts";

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

const row = (popup: (typeof kinds)[number]["popup"]) => ({
  popup,
  trigger: button,
  show: (root: Element) =>
    Effect.map(BrowserHost.mountEffect(Row, { popup }, root), ({ send }) => ({
      open: () => send(Message.Opened()),
      close: () => send(Message.Closed()),
    })),
});

const select = {
  popup: "select",
  trigger: () => page.getByRole("combobox", { name: "Region" }).element(),
  show: (root: Element) =>
    Effect.map(
      BrowserHost.mountEffect(Region, { open: false, value: null, aligned: false }, root),
      ({ send }) => ({
        open: () => send(RegionMessage.Opened()),
        close: () => send(RegionMessage.Closed()),
      }),
    ),
};

const bringsOption = (root: Element) =>
  eventually(() => {
    const option = popupIn(root)?.querySelector('[role="option"]') ?? null;

    return scrollY > reading && option !== null && isInWindow(option);
  }, true);

// The exception is effect/ui/kit's, and not this package's: a Select keeps the option that had the
// focus until its trigger loses the focus, and brings it into view as it opens.
describe.each([
  { ...row("menu"), leaves: false, scrolls: false },
  { ...row("popover"), leaves: false, scrolls: false },
  { ...select, leaves: false, scrolls: true },
  { ...select, leaves: true, scrolls: false },
])("a $popup the app opens by its state", ({ show, trigger, leaves, scrolls }) => {
  it.live(
    `scrolls ${scrolls ? "to its option" : "nothing"} after a key opened it before${leaves ? " and the focus left its trigger" : ""}`,
    () =>
      Effect.gen(function* () {
        const root = yield* container();

        yield* restPointer;

        const { open, close } = yield* show(tall(root));
        const next = root.appendChild(document.createElement("button"));

        yield* focusByKeyboard(trigger());
        yield* press("{Enter}");
        yield* eventually(() => isSeen(popupOf(focused())), true);
        close();
        // effect/ui/kit takes the layer away as it emits `Settled`.
        yield* eventually(() => popupIn(root), null);
        expect(focused()).toBe(trigger());

        if (leaves) next.focus({ preventScroll: true });
        yield* settle;

        scrollTo({ top: reading, behavior: "instant" });
        open();
        yield* eventually(() => popupIn(root) !== null, true);

        yield* scrolls ? bringsOption(root) : stays;
      }),
  );
});

const fields = [
  {
    popup: "Combobox",
    show: (root: Element) =>
      Effect.map(
        BrowserHost.mountEffect(City, { open: false, values: [], text: "" }, root),
        ({ send }) => ({
          open: () => send(CityMessage.Opened()),
          close: () => send(CityMessage.Closed()),
        }),
      ),
  },
  {
    popup: "Autocomplete",
    show: (root: Element) =>
      Effect.map(BrowserHost.mountEffect(Tags, { open: false, text: "" }, root), ({ send }) => ({
        open: () => send(TagsMessage.Opened()),
        close: () => send(TagsMessage.Closed()),
      })),
  },
];

// effect/ui/kit reports the key as what opens each list after it, so only the focus tells.
describe.each(fields)("$popup that the app opens by its state after a key", ({ show }) => {
  it.live.each([
    { rests: "is still in the input", scrolls: true },
    { rests: "has left the input", scrolls: false },
  ])("scrolls ($scrolls) if the focus $rests", ({ scrolls }) =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* restPointer;

      const { open, close } = yield* show(tall(root));
      const next = root.appendChild(document.createElement("button"));
      const input = page.getByRole("combobox").element();

      input.scrollIntoView({ block: "center", behavior: "instant" });
      yield* focusByKeyboard(input);
      yield* press("{ArrowDown}");
      yield* eventually(() => isSeen(popupIn(root)), true);
      close();
      // effect/ui/kit takes the layer away as it emits `Settled`, and forgets the option the keys
      // were on, which it would scroll to.
      yield* eventually(() => popupIn(root), null);
      expect(focused()).toBe(input);

      if (!scrolls) next.focus({ preventScroll: true });
      yield* settle;

      scrollTo({ top: reading, behavior: "instant" });
      open();
      yield* eventually(() => popupIn(root) !== null, true);

      yield* scrolls ? eventually(() => isInWindow(input), true) : stays;
    }),
  );
});

// What effect/ui/kit marks as open for another popup: each has the focus or, for the area, had it.
const others = [
  {
    other: "the trigger of an open Popover",
    mount: (root: Element) =>
      Effect.asVoid(BrowserHost.mountEffect(Row, { popup: "popover" }, root, { key: "other" })),
    trigger: button,
    opens: press("{Enter}"),
    // The popup takes the focus from it.
    back: true,
  },
  {
    // The box around the input has the mark too.
    other: "the input of an open Combobox",
    mount: (root: Element) =>
      Effect.asVoid(
        BrowserHost.mountEffect(City, { open: false, values: [], text: "" }, root, {
          key: "other",
        }),
      ),
    trigger: () => page.getByRole("combobox").element(),
    opens: press("{ArrowDown}"),
    back: false,
  },
  {
    // The focus alone opens it.
    other: "a button with an open Tooltip",
    mount: (root: Element) =>
      Effect.asVoid(BrowserHost.mountEffect(Tips, { open: null }, root, { key: "other" })),
    trigger: () => page.getByRole("button", { name: "Bold" }).element(),
    opens: Effect.void,
    back: false,
  },
  {
    other: "the area of an open ContextMenu",
    mount: (root: Element) =>
      Effect.asVoid(BrowserHost.mountEffect(Document, { open: null }, root, { key: "other" })),
    trigger: () => page.getByLabelText("report.pdf").element(),
    opens: press("{Shift>}{F10}{/Shift}"),
    back: false,
  },
];

const notes = [{ popup: "popover" }, { popup: "menu" }] as const;

describe.each(notes)("a $popup without a trigger that a key opens", ({ popup }) => {
  it.live.each(others)("does not scroll to $other", ({ mount, trigger, opens, back }) =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* restPointer;

      const { send } = yield* BrowserHost.mountEffect(Note, { popup }, root, { key: "note" });
      const block = tall(root);

      yield* mount(block);
      yield* focusByKeyboard(trigger());

      yield* opens;
      yield* eventually(() => popupIn(block) !== null, true);
      yield* back ? focusByKeyboard(trigger()) : Effect.void;
      yield* settle;
      scrollTo({ top: reading, behavior: "instant" });
      yield* settle;
      expect(trigger().hasAttribute("data-popup-open")).toBe(true);
      expect(isInWindow(trigger())).toBe(false);

      send(NoteMessage.Pressed());
      yield* eventually(() => page.getByText("Remember the milk.").query() !== null, true);
      yield* stays;
    }),
  );
});

describe.each(kinds)("a $popup the app opens by its state", ({ popup }) => {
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
