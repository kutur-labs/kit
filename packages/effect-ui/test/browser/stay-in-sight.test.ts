// Runs in every engine: a popup whose trigger leaves sight while it shows, or never came into it.
// It goes on beside its trigger while the window shows it whole. Then it closes as if Escape were
// pressed, and the focus goes back to the trigger: no key goes to a popup nobody sees.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { describe, expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Document } from "../app/document.ts";
import { Profile } from "../app/profile.ts";
import { Message as Asked, Project } from "../app/project.ts";
import { Message, Rows } from "../app/rows.ts";
import { container, eventually, focusByKeyboard, media, settle } from "./page.ts";
import {
  far,
  focused,
  isDrawn,
  isInWindow,
  isSeen,
  isWithin,
  popupOf,
  popups,
  restPointer,
  scrollbox,
  tall,
  type Popup,
} from "./popups.ts";

const press = (key: string) => Effect.promise(() => userEvent.keyboard(key));

/** Opens the popup with its key, and gives it once a person sees it and what the keys go to. */
const opened = ({ trigger, key, active }: Popup) =>
  Effect.gen(function* () {
    yield* focusByKeyboard(trigger());
    yield* press(key);
    yield* eventually(() => isSeen(popupOf(active())) && isSeen(active()), true);

    const popup = popupOf(active());

    if (popup === null) throw new Error("No popup shows.");

    return popup;
  });

/** Records whether a popup had a part in the window in any frame from now on. */
const watchPopups = Effect.acquireRelease(
  Effect.sync(() => {
    const seen: Array<Element> = [];
    let frame = 0;

    const look = () => {
      for (const popup of document.querySelectorAll(
        '[role="menu"], [role="listbox"], [role="dialog"]',
      )) {
        const { top, bottom, left, right } = popup.getBoundingClientRect();

        if (
          isDrawn(popup) &&
          bottom > 0 &&
          right > 0 &&
          top < document.documentElement.clientHeight &&
          left < document.documentElement.clientWidth
        ) {
          seen.push(popup);
        }
      }

      frame = requestAnimationFrame(look);
    };

    look();

    return { seen, stop: () => cancelAnimationFrame(frame) };
  }),
  ({ stop }) => Effect.sync(stop),
);

const lost = popups.filter(({ follows }) => follows !== "to the edge");

describe.each(lost)("$name", (popup) => {
  it.live.each([
    { from: "the window", box: false },
    { from: "a scrolling box", box: true },
  ])("closes and gives the focus back once it is scrolled out of $from", ({ box }) =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* restPointer;

      const scroller = box ? scrollbox(root) : document.documentElement;
      const block = tall(box ? scroller : root);

      yield* popup.mount(block);

      const drawn = yield* opened(popup);
      scroller.scrollTo({ top: scroller.scrollHeight, behavior: "instant" });
      yield* eventually(() => isDrawn(drawn), false);
      yield* eventually(focused, popup.trigger());

      // The keys go on from the trigger: the next press opens the popup beside it again.
      yield* opened(popup);
      expect(isInWindow(popup.trigger())).toBe(true);
    }),
  );

  // Nothing scrolls a trigger into sight from these.
  it.live.each([
    { place: "above", style: `position: fixed; inset-block-start: -${far}px` },
    {
      place: "beside",
      style: `position: fixed; inset-block-start: 0; inset-inline-start: -${far}px`,
    },
  ])("does not stay open for a trigger that waits $place the window", ({ style }) =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* restPointer;

      const block = root.appendChild(document.createElement("div"));
      block.style.cssText = style;

      yield* popup.mount(block);
      yield* focusByKeyboard(popup.trigger());

      const { seen } = yield* watchPopups;

      yield* press(popup.key);
      yield* settle;
      yield* eventually(() => block.querySelector("[data-side]:popover-open"), null);
      yield* eventually(focused, popup.trigger());
      expect(seen).toEqual([]);
    }),
  );
});

// The popup is open, and its trigger has just left the box it scrolls in, by its upper edge. The
// window goes on over the box.
const pastEdge = (popup: Popup) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;

    const box = scrollbox(root);
    box.style.marginBlockStart = "8rem";
    const block = tall(box);

    yield* popup.mount(block);
    yield* focusByKeyboard(popup.trigger());
    popup.trigger().scrollIntoView({ block: "start" });
    scrollTo({ top: 0, behavior: "instant" });

    const drawn = yield* opened(popup);

    box.scrollBy({
      top: popup.trigger().getBoundingClientRect().height + 10,
      behavior: "instant",
    });
    expect(popup.trigger().getBoundingClientRect().bottom < box.getBoundingClientRect().top).toBe(
      true,
    );

    return { block, drawn };
  });

// The trigger lies past the lower edge of a box that never scrolls.
const cutOff = (popup: Popup) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;

    const box = scrollbox(root);
    box.style.overflow = "clip";
    const block = box.appendChild(document.createElement("div"));
    block.style.paddingBlockStart = "13rem";

    yield* popup.mount(block);

    return block;
  });

describe.each(popups.filter(({ follows }) => follows !== "never"))("$name", (popup) => {
  it.live("goes on past a box's edge with its trigger while the window shows it whole", () =>
    Effect.gen(function* () {
      const { block } = yield* pastEdge(popup);

      yield* settle;
      yield* settle;
      yield* settle;
      expect(isSeen(popupOf(popup.active()))).toBe(true);
      expect(isSeen(popup.active())).toBe(true);

      yield* press(popup.picks);
      yield* eventually(() => popup.picked(block), popup.pick);
    }),
  );

  it.live("shows where its trigger is behind the edge of a box that cuts it off", () =>
    Effect.gen(function* () {
      const block = yield* cutOff(popup);

      yield* opened(popup);
      yield* press(popup.picks);
      yield* eventually(() => popup.picked(block), popup.pick);
    }),
  );
});

// It stays where it opened, and would lie over nothing.
describe.each(popups.filter(({ follows }) => follows === "never"))("$name", (popup) => {
  it.live("closes once its trigger is past a box's edge", () =>
    Effect.gen(function* () {
      const { drawn } = yield* pastEdge(popup);

      yield* eventually(() => isDrawn(drawn), false);
      yield* eventually(focused, popup.trigger());
    }),
  );

  it.live("does not stay open for a trigger that a box cuts off", () =>
    Effect.gen(function* () {
      const block = yield* cutOff(popup);

      yield* focusByKeyboard(popup.trigger());
      yield* press(popup.key);
      yield* settle;
      yield* eventually(() => block.querySelector("[data-side]:popover-open"), null);
      yield* eventually(focused, popup.trigger());
    }),
  );
});

// effect/ui/kit keeps a context menu, as any popup that is `sticky`, at the window's edge.
describe.each(popups.filter(({ follows }) => follows === "to the edge"))("$name", (popup) => {
  it.live.each([
    { place: "scrolled out of the window", style: "", away: far * 2 },
    {
      place: "that waits above the window",
      style: `position: fixed; padding: 0; top: -${far}px`,
      away: 0,
    },
    {
      place: "that waits beside the window",
      style: `position: fixed; padding: 0; left: -${far}px`,
      away: 0,
    },
  ])("keeps the keys in the window for a trigger $place", ({ style, away }) =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* restPointer;

      const block = tall(root);
      block.style.cssText += style;

      yield* popup.mount(block);
      yield* focusByKeyboard(popup.trigger());
      yield* press(popup.key);
      yield* eventually(() => isSeen(popup.active()) && popupOf(popup.active()) !== null, true);
      scrollBy({ top: away, behavior: "instant" });
      yield* settle;
      yield* settle;
      yield* settle;
      expect(isInWindow(popup.trigger())).toBe(false);
      expect(isSeen(popupOf(popup.active()))).toBe(true);
      expect(isSeen(popup.active())).toBe(true);

      yield* press(popup.picks);
      yield* eventually(() => popup.picked(block), popup.pick);
      yield* eventually(focused, popup.trigger());
    }),
  );
});

// By its id: a modal menu hides the rows, but its own, from assistive technology.
const row = (name: "first" | "second") => {
  const element = document.getElementById(name);

  if (element === null) throw new Error(`No row ${name}.`);

  return element;
};

const kinds = [{ popup: "menu" }, { popup: "popover" }] as const;

describe.each(kinds)("a $popup in place, in a box that cuts it off", ({ popup }) => {
  const role = popup === "menu" ? "menu" : "dialog";

  const boxed = Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;

    const box = root.appendChild(document.createElement("div"));
    box.style.cssText = "position: relative; overflow: clip; inline-size: 18rem; block-size: 20rem";
    const block = box.appendChild(document.createElement("div"));

    return { box, block };
  });

  it.live("shows in the box, beside its trigger", () =>
    Effect.gen(function* () {
      const { box, block } = yield* boxed;

      yield* BrowserHost.mountEffect(Rows, { popup, topLayer: false }, block);
      yield* focusByKeyboard(row("first"));
      yield* press("{Enter}");
      yield* eventually(() => isSeen(focused()) && focused() !== row("first"), true);
      expect(
        isWithin(
          page.getByRole(role).element().getBoundingClientRect(),
          box.getBoundingClientRect(),
        ),
      ).toBe(true);
    }),
  );

  it.live("never leaves the box, and does not stay open past its edge", () =>
    Effect.gen(function* () {
      const { block } = yield* boxed;
      block.style.paddingBlockStart = `${far}px`;

      yield* BrowserHost.mountEffect(Rows, { popup, topLayer: false }, block);
      yield* focusByKeyboard(row("first"));

      const { seen } = yield* watchPopups;

      yield* press("{Enter}");
      yield* settle;
      yield* eventually(() => row("first").getAttribute("aria-expanded"), "false");
      yield* eventually(focused, row("first"));
      expect(seen).toEqual([]);
    }),
  );
});

// A dialog of the browser's own, and one of this package's.
const dialogs = [
  {
    dialog: "a native dialog",
    show: (root: Element) =>
      Effect.sync(() => {
        const dialog = root.appendChild(document.createElement("dialog"));
        const button = dialog.appendChild(document.createElement("button"));
        button.textContent = "Cancel";
        dialog.showModal();
        button.focus();
      }),
  },
  {
    dialog: "a Dialog",
    show: (root: Element) =>
      BrowserHost.mountEffect(Project, { open: true }, root, { key: "dialog" }).pipe(
        Effect.andThen(
          eventually(() => page.getByRole("dialog").element().contains(focused()), true),
        ),
      ),
  },
];

describe.each(kinds)("a $popup the app opens behind a modal", ({ popup }) => {
  it.live.each(
    dialogs.flatMap(({ dialog, show }) => [
      { dialog, show, place: "in the window", start: 0 },
      { dialog, show, place: "down the page", start: far },
    ]),
  )("closes, and leaves the focus and the page to $dialog, from $place", ({ show, start }) =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* restPointer;

      const block = root.appendChild(document.createElement("div"));
      block.style.paddingBlock = `${start}px ${far}px`;

      const rows = yield* BrowserHost.mountEffect(Rows, { popup }, block, { key: "rows" });

      yield* show(root);

      const holder = focused();
      const at = scrollY;

      rows.send(Message.Opened({ row: "first" }));
      yield* eventually(() => rows.model()?.asked, 1);
      yield* eventually(() => rows.model()?.row, null);
      yield* eventually(focused, holder);
      expect(isSeen(holder)).toBe(true);
      expect(scrollY).toBe(at);
    }),
  );
});

describe.each(kinds)("a $popup the app opens inside a modal", ({ popup }) => {
  it.live.each(dialogs)("shows and takes the keys in $dialog", ({ show }) =>
    Effect.gen(function* () {
      const root = yield* container();

      yield* restPointer;
      yield* show(root);

      const block = document.createElement("div");
      focused()?.closest('dialog, [role="dialog"]')?.append(block);

      const rows = yield* BrowserHost.mountEffect(Rows, { popup }, block, { key: "rows" });

      rows.send(Message.Opened({ row: "first" }));
      yield* eventually(() => isSeen(popupOf(focused())), true);
      yield* settle;
      yield* settle;
      yield* settle;
      expect(isSeen(focused())).toBe(true);
      expect(rows.model()).toMatchObject({ row: "first", asked: 0 });
    }),
  );
});

describe.each(kinds)("a $popup that rows share", ({ popup }) => {
  const role = popup === "menu" ? "menu" : "dialog";

  // The rows lie a window apart, so only one of them shows.
  const apart = Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;

    const block = tall(root);

    const rows = yield* BrowserHost.mountEffect(Rows, { popup }, block);
    const gap = row("second").closest("p");

    if (gap !== null) gap.style.marginBlockStart = `${far}px`;

    return rows;
  });

  it.live("brings a row into view as the app moves the open popup to it", () =>
    Effect.gen(function* () {
      const rows = yield* apart;

      yield* focusByKeyboard(row("first"));
      yield* press("{Enter}");
      yield* eventually(() => isSeen(page.getByRole(role).query()), true);
      expect(isInWindow(row("second"))).toBe(false);

      rows.send(Message.Opened({ row: "second" }));
      yield* eventually(() => isInWindow(row("second")), true);
      yield* eventually(() => isSeen(page.getByRole(role).query()) && isSeen(focused()), true);
      expect(row("second").getAttribute("aria-expanded")).toBe("true");
      expect(rows.model()?.asked).toBe(0);
    }),
  );

  // effect/ui/kit goes on saying that a pointer opened it.
  it.live("brings it into view also after a pointer opened the popup", () =>
    Effect.gen(function* () {
      const rows = yield* apart;

      row("first").scrollIntoView({ block: "center" });
      yield* Effect.promise(() => userEvent.click(row("first")));
      yield* eventually(() => isSeen(page.getByRole(role).query()), true);

      rows.send(Message.Opened({ row: "second" }));
      yield* eventually(() => isInWindow(row("second")), true);
      yield* eventually(() => isSeen(page.getByRole(role).query()), true);
      expect(rows.model()?.row).toBe("second");
    }),
  );
});

it.live.each(kinds)("leaves a $popup that is `sticky` open at the window's edge", ({ popup }) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;

    const rows = yield* BrowserHost.mountEffect(Rows, { popup, sticky: true }, tall(root));

    yield* focusByKeyboard(row("first"));
    yield* press("{Enter}");
    yield* eventually(() => isSeen(focused()) && focused() !== row("first"), true);
    scrollTo({ top: document.body.scrollHeight, behavior: "instant" });
    yield* settle;
    yield* settle;
    yield* settle;
    expect(isInWindow(row("first"))).toBe(false);
    expect(isSeen(focused())).toBe(true);
    expect(rows.model()).toMatchObject({ row: "first", asked: 0 });
  }),
);

it.live("shows a popover's arrow while there is a trigger to point at", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;

    const box = scrollbox(root);
    box.style.marginBlockStart = "8rem";

    yield* BrowserHost.mountEffect(Rows, { popup: "popover" }, tall(box));

    const arrow = () =>
      page.getByRole("dialog").element().querySelector("[aria-hidden][data-side]");

    row("first").scrollIntoView({ block: "start" });
    scrollTo({ top: 0, behavior: "instant" });
    yield* focusByKeyboard(row("first"));
    yield* press("{Enter}");
    // Forced colors draw no fill for it, so it is never drawn there.
    yield* eventually(() => isDrawn(arrow()), !media.forcedColors);
    box.scrollBy({
      top: row("first").getBoundingClientRect().height + 10,
      behavior: "instant",
    });
    yield* eventually(() => isDrawn(arrow()), false);
    expect(isSeen(page.getByRole("dialog").element())).toBe(true);
    row("first").scrollIntoView({ block: "start" });
    yield* eventually(() => isDrawn(arrow()), !media.forcedColors);
  }),
);

it.live("leaves a popover taller than the window open until its focus is scrolled out", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;

    const rows = yield* BrowserHost.mountEffect(Rows, { popup: "popover" }, tall(root));
    const button = page.getByRole("button", { name: "Rename" });

    row("first").scrollIntoView({ block: "start" });
    yield* focusByKeyboard(row("first"));
    yield* press("{Enter}");
    yield* eventually(() => focused(), button.element());

    // What a person scrolls down to read.
    const text = page.getByRole("dialog").element().appendChild(document.createElement("p"));
    text.style.blockSize = "200vh";
    row("first").scrollIntoView({ block: "start" });

    const { bottom } = row("first").getBoundingClientRect();
    scrollBy({ top: bottom + 4, behavior: "instant" });
    yield* settle;
    yield* settle;
    yield* settle;
    expect(isInWindow(row("first"))).toBe(false);
    expect(isSeen(focused())).toBe(true);
    expect(rows.model()?.row).toBe("first");

    scrollBy({ top: button.element().getBoundingClientRect().bottom, behavior: "instant" });
    yield* eventually(() => rows.model()?.row, null);
    yield* eventually(focused, row("first"));
  }),
);

it.live("closes a popover also while a tooltip in it takes Escape first", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;

    const rows = yield* BrowserHost.mountEffect(Rows, { popup: "popover" }, tall(root));

    yield* focusByKeyboard(row("first"));
    yield* press("{Enter}");
    // The focus that a key moved into the popover opens the tooltip of its button.
    yield* eventually(() => rows.model()?.hint, true);
    scrollTo({ top: document.body.scrollHeight, behavior: "instant" });
    yield* eventually(() => rows.model()?.row, null);
    yield* eventually(focused, row("first"));
  }),
);

it.live("asks an app that keeps the popup open no more than twice", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;

    const rows = yield* BrowserHost.mountEffect(Rows, { popup: "menu", stays: true }, tall(root));

    yield* focusByKeyboard(row("first"));
    yield* press("{Enter}");
    yield* eventually(() => isSeen(focused()), true);
    scrollTo({ top: document.body.scrollHeight, behavior: "instant" });
    yield* eventually(() => rows.model()?.asked, 2);
    yield* Effect.sleep("300 millis");
    expect(rows.model()?.asked).toBe(2);
  }),
);

it.live("closes a menu with its submenu", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;
    yield* BrowserHost.mountEffect(Document, { open: null }, tall(root));

    const trigger = page.getByRole("button", { name: "Actions" }).element();

    yield* focusByKeyboard(trigger);
    yield* press("{Enter}");
    yield* eventually(() => isSeen(focused()) && popupOf(focused()) !== null, true);
    // A letter goes to the item it starts, and the arrow into its submenu.
    yield* press("share");
    yield* press("{ArrowRight}");
    yield* eventually(() => isSeen(focused()) && focused()?.textContent === "Email", true);
    scrollTo({ top: document.body.scrollHeight, behavior: "instant" });
    yield* eventually(() => document.querySelector("[data-side]:popover-open"), null);
    yield* eventually(focused, trigger);
  }),
);

it.live("closes a popover out of sight once a dialog over it gives it the focus back", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* restPointer;

    const rows = yield* BrowserHost.mountEffect(Rows, { popup: "popover" }, tall(root), {
      key: "rows",
    });

    const project = yield* BrowserHost.mountEffect(Project, { open: false }, root, {
      key: "dialog",
    });

    // Else the dialog gives it to its own trigger.
    page.getByRole("button", { name: "Delete project…" }).element().style.display = "none";

    yield* focusByKeyboard(row("first"));
    yield* press("{Enter}");
    yield* eventually(() => focused()?.textContent, "Rename");
    project.send(Asked.Asked());
    yield* eventually(() => focused()?.textContent, "Cancel");
    scrollTo({ top: document.body.scrollHeight, behavior: "instant" });
    yield* settle;
    yield* settle;
    yield* settle;
    // The dialog has the keys, and Escape would close it.
    expect(isSeen(focused())).toBe(true);
    expect(rows.model()?.row).toBe("first");

    yield* press("{Escape}");
    yield* eventually(() => project.model()?.open, false);
    yield* eventually(() => rows.model()?.row, null);
    yield* eventually(focused, row("first"));
  }),
);

it.live("hides a PreviewCard scrolled out of sight while the focus is elsewhere", () =>
  Effect.gen(function* () {
    const block = tall(yield* container());

    yield* restPointer;
    yield* BrowserHost.mountEffect(Profile, { open: true }, block);

    const name = page.getByRole("link", { name: "Ada Lovelace" }).element();
    const text = page.getByText("Wrote the first program for Babbage's Analytical Engine.");

    name.scrollIntoView();
    yield* eventually(() => isSeen(text.query()), true);
    scrollTo({ top: document.body.scrollHeight, behavior: "instant" });
    yield* eventually(() => isDrawn(text.query()), false);
    expect(text.query()).not.toBeNull();
    name.scrollIntoView();
    yield* eventually(() => isSeen(text.query()), true);
  }),
);

it.live("closes a PreviewCard scrolled out of sight that holds the focus", () =>
  Effect.gen(function* () {
    const block = tall(yield* container());

    yield* restPointer;
    yield* BrowserHost.mountEffect(Profile, { open: false }, block);

    const name = page.getByRole("link", { name: "Ada Lovelace" }).element();
    const text = page.getByText("Wrote the first program for Babbage's Analytical Engine.");

    name.scrollIntoView();
    yield* focusByKeyboard(name);
    yield* eventually(() => isSeen(text.query()), true);

    const link = document.createElement("a");
    link.href = "#notes";
    link.textContent = "Her notes";
    text.element().append(link);
    link.focus();
    yield* settle;
    expect(isSeen(link)).toBe(true);

    scrollTo({ top: document.body.scrollHeight, behavior: "instant" });
    yield* eventually(() => text.query(), null);
    yield* eventually(focused, name);
  }),
);
