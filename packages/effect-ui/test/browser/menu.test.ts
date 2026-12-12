// Runs in Chromium: Menu's list of actions: the keyboard and the pointer, its items' looks and
// geometry, the checkbox and radio items, a submenu, a filter and a context menu.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { Document } from "../app/document.ts";
import {
  colorOf,
  container,
  eventually,
  fillOf,
  isClear,
  media,
  settle,
  systemColor,
  transitions,
  drawnOf,
} from "./page.ts";

const actions = page.getByRole("button", { name: "Actions" });

// An item's name runs on into its shortcut, as "RenameF2".
const item = (name: string) => page.getByRole("menuitem", { name: new RegExp(`^${name}\\b`) });

// The menu that shows: the page draws every menu's list, and the closed ones are hidden.
const menuOf = (root: Element) =>
  [...root.querySelectorAll<HTMLElement>("[role=menu]")].find((menu) => menu.checkVisibility()) ??
  null;

const said = (root: Element) => root.querySelector("output")?.textContent;

type Props = typeof Document.props.Type;

const mounted = (props: Props = { open: null }) =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Document, props, root);

    return root;
  });

const shown = (root: Element) =>
  eventually(() => {
    const menu = menuOf(root);

    return menu !== null && menu.checkVisibility() && getComputedStyle(menu).opacity === "1";
  }, true);

const hidden = (root: Element) => eventually(() => menuOf(root), null);

const opened = Effect.gen(function* () {
  const root = yield* mounted();

  yield* Effect.promise(() => actions.click());
  yield* shown(root);

  return root;
});

it.live(
  "opens under its trigger's start, at least 12rem wide, and reports the action pressed",
  () =>
    Effect.gen(function* () {
      const { drain } = yield* transitions;
      const root = yield* opened;
      const menu = menuOf(root) ?? root;
      const anchor = actions.element().getBoundingClientRect();
      const box = menu.getBoundingClientRect();

      expect(drain()(menu)).toEqual(
        media.reducedMotion ? ["opacity 0.15s"] : ["opacity 0.15s", "scale 0.15s"],
      );
      // Its padding hangs out of the trigger's start, so an item starts where the trigger does.
      expect(box.left).toBe(anchor.left - 4);
      expect(item("Rename").element().getBoundingClientRect().left).toBe(anchor.left);
      expect(box.top - anchor.bottom).toBe(6);
      expect(box.width).toBeGreaterThanOrEqual(192);
      expect(getComputedStyle(menu).backgroundColor).toBe(fillOf("raised"));
      expect(actions.element().getAttribute("aria-expanded")).toBe("true");

      yield* Effect.promise(() => item("Duplicate").click());
      yield* hidden(root);
      expect(said(root)).toBe("Chose Duplicate.");
    }),
);

it.live(
  "draws an item a control less the popup's padding tall, with a quiet shortcut at its end",
  () =>
    Effect.gen(function* () {
      const root = yield* opened;
      const rename = item("Rename").element();
      const shortcut = rename.querySelector("kbd") ?? rename;
      const box = rename.getBoundingClientRect();

      // The popup's padding is 4px, and a finger's target is the least height.
      expect(box.height).toBe(Math.max(drawnOf("md") - 4, media.coarse ? 44 : 0));
      expect(Math.round(shortcut.getBoundingClientRect().right)).toBe(
        Math.round(box.right - Number.parseFloat(getComputedStyle(rename).paddingRight)),
      );

      if (!media.forcedColors) expect(getComputedStyle(shortcut).color).toBe(colorOf("fgMuted"));
      // The trigger's chevron turns over while the menu shows.
      expect(getComputedStyle(actions.element().querySelector("span") ?? root).rotate).toBe(
        "180deg",
      );
    }),
);

it.live(
  "moves with the arrow keys and a typed letter, picks with Enter and closes with Escape",
  () =>
    Effect.gen(function* () {
      const root = yield* mounted();

      actions.element().focus();
      yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
      yield* shown(root);
      yield* Effect.promise(() => expect.element(item("Rename")).toHaveFocus());
      // Forced colors draw the highlight in the system's selection colors.

      if (!media.forcedColors) {
        expect(getComputedStyle(item("Rename").element()).backgroundColor).toBe(colorOf("bgHover"));
      }

      yield* Effect.promise(() => userEvent.keyboard("{ArrowDown}"));
      yield* Effect.promise(() => expect.element(item("Duplicate")).toHaveFocus());
      expect(isClear(getComputedStyle(item("Rename").element()).backgroundColor)).toBe(true);

      yield* Effect.promise(() => userEvent.keyboard("d"));
      yield* Effect.promise(() => expect.element(item("Delete")).toHaveFocus());
      yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
      yield* hidden(root);
      expect(document.activeElement).toBe(actions.element());

      yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
      yield* shown(root);
      yield* Effect.promise(() => userEvent.keyboard("{ArrowDown}{Enter}"));
      yield* hidden(root);
      expect(said(root)).toBe("Chose Duplicate.");
    }),
);

it.live("dims the disabled action, which neither Enter nor a press picks", () =>
  Effect.gen(function* () {
    const root = yield* opened;
    const print = item("Print");

    expect(getComputedStyle(print.element()).opacity).toBe("0.5");
    yield* Effect.promise(() => print.click({ force: true }));
    yield* settle;
    expect(said(root)).toBe("Nothing chosen.");

    print.element().focus();
    yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
    yield* settle;
    expect(said(root)).toBe("Nothing chosen.");
  }),
);

it.live("draws a destructive action in the danger color", () =>
  Effect.gen(function* () {
    yield* opened;

    if (!media.forcedColors) {
      expect(getComputedStyle(item("Delete").element()).color).toBe(
        colorOf("toneInk", item("Delete").element()),
      );
    }

    expect(getComputedStyle(item("Rename").element()).color).toBe(colorOf("fg"));
  }),
);

// The text color and the fill are read together: either alone against the other's default is
// what made the action unreadable.
it.live(
  "keeps a highlighted destructive action in its tone on the tone's tint, and in the system's selection colors under forced colors",
  () =>
    Effect.gen(function* () {
      const root = yield* mounted();

      actions.element().focus();
      yield* Effect.promise(() => userEvent.keyboard("{Enter}"));
      yield* shown(root);
      // From Duplicate, the next action that starts with the letter.
      yield* Effect.promise(() => userEvent.keyboard("{ArrowDown}d"));
      yield* Effect.promise(() => expect.element(item("Delete")).toHaveFocus());

      const remove = item("Delete").element();

      const drawn = () => {
        const { color, backgroundColor } = getComputedStyle(remove);

        return { color, backgroundColor };
      };

      yield* eventually(
        drawn,
        media.forcedColors
          ? { color: systemColor("HighlightText"), backgroundColor: systemColor("Highlight") }
          : { color: colorOf("toneInk", remove), backgroundColor: colorOf("toneSoft", remove) },
      );

      // The tint is the danger tone's, not the highlight every other item takes.
      if (!media.forcedColors) expect(colorOf("toneSoft", remove)).not.toBe(colorOf("bgHover"));
    }),
);

it.live("ticks its checkbox item and moves its radio, staying open for both", () =>
  Effect.gen(function* () {
    const root = yield* opened;
    const count = page.getByRole("menuitemcheckbox", { name: "Show word count" });
    const byDate = page.getByRole("menuitemradio", { name: "Sort by date" });

    expect(count.element().getAttribute("aria-checked")).toBe("true");
    expect(count.element().querySelector("svg")).not.toBeNull();

    yield* Effect.promise(() => count.click());
    yield* eventually(() => count.element().getAttribute("aria-checked"), "false");
    expect(count.element().querySelector("svg")).toBeNull();
    expect(menuOf(root)?.checkVisibility()).toBe(true);

    yield* Effect.promise(() => byDate.click());
    yield* eventually(() => byDate.element().getAttribute("aria-checked"), "true");
    expect(byDate.element().querySelector("svg")).not.toBeNull();
    expect(
      page.getByRole("menuitemradio", { name: "Sort by name" }).element().querySelector("svg"),
    ).toBeNull();
    expect(menuOf(root)?.checkVisibility()).toBe(true);
  }),
);

it.live(
  "opens its submenu beside the item, keeps that item held, and closes whole after a pick",
  () =>
    Effect.gen(function* () {
      const root = yield* opened;
      const share = item("Share");

      yield* Effect.promise(() => share.hover());
      yield* Effect.promise(() => expect.element(item("Email")).toBeVisible());

      const parent = share.element().getBoundingClientRect();
      const submenu = item("Email").element().closest("[role=menu]")?.getBoundingClientRect();

      // Where there is room beside the menu; a narrow screen lays it over.
      if (innerWidth >= 640) expect(submenu?.left ?? 0).toBeGreaterThanOrEqual(parent.right - 12);
      // The item that opened it keeps its highlight while the pointer is in the submenu.
      yield* Effect.promise(() => item("Email").hover());

      if (!media.forcedColors) {
        expect(getComputedStyle(share.element()).backgroundColor).toBe(colorOf("bgHover"));
      }

      yield* Effect.promise(() => item("Copy link").click());
      yield* hidden(root);
      expect(said(root)).toBe("Chose Copy link.");
    }),
);

it.live("opens its submenu with ArrowRight, and closes it alone with ArrowLeft", () =>
  Effect.gen(function* () {
    const root = yield* opened;

    item("Share").element().focus();
    yield* Effect.promise(() => userEvent.keyboard("{ArrowRight}"));
    yield* Effect.promise(() => expect.element(item("Email")).toHaveFocus());
    yield* Effect.promise(() => userEvent.keyboard("{ArrowLeft}"));
    yield* Effect.promise(() => expect.element(item("Share")).toHaveFocus());
    expect(menuOf(root)?.checkVisibility()).toBe(true);
  }),
);

it.live("shows the commands its filter matches, says when none does, and empties it in place", () =>
  Effect.gen(function* () {
    const root = yield* mounted({ open: null });

    yield* Effect.promise(() => page.getByRole("button", { name: "Commands" }).click());

    const input = page.getByRole("searchbox", { name: "Filter commands" });

    yield* Effect.promise(() => expect.element(input).toBeVisible());
    // Measured once the popup has grown in: it scales up as it shows, and the input with it. It
    // holds its first frame's scale until effect/ui/kit removes the attribute, with no
    // animation running yet, so both are waited for. Reading the animations flushes the styles,
    // so the transition the attribute's removal starts is counted.
    yield* eventually(() => {
      const layer = input.element().closest("[popover]");

      return (
        layer !== null &&
        !layer.matches("[data-starting-style]") &&
        layer.querySelector("[data-starting-style]") === null &&
        layer.getAnimations({ subtree: true }).length === 0
      );
    }, true);

    const before = input.element().getBoundingClientRect();

    yield* Effect.promise(() => input.fill("save"));
    yield* eventually(
      () =>
        page
          .getByRole("menuitem")
          .elements()
          .map((element) => element.textContent),
      ["Save", "Save as"],
    );

    // The clear button lies over the input's end cap: the input keeps its size.
    const clear = menuOf(root)?.closest("[popover]")?.querySelector<HTMLElement>("button") ?? root;
    const after = input.element().getBoundingClientRect();

    expect([after.width, after.height]).toEqual([before.width, before.height]);
    expect(clear.getBoundingClientRect().right).toBeLessThanOrEqual(after.right);
    expect(clear.getBoundingClientRect().height).toBe(after.height);

    yield* Effect.promise(() => input.fill("zzz"));
    yield* Effect.promise(() =>
      expect.element(page.getByText("No command matches.")).toBeVisible(),
    );

    yield* Effect.promise(() => userEvent.click(clear));
    yield* eventually(() => {
      const field = input.element();

      return field instanceof HTMLInputElement ? field.value : undefined;
    }, "");
    yield* eventually(() => page.getByRole("menuitem").elements().length, 4);
  }),
);

it.live("opens the context menu where the pointer is, and reports the action pressed", () =>
  Effect.gen(function* () {
    const root = yield* mounted();
    const file = page.getByLabelText("report.pdf");
    const box = file.element().getBoundingClientRect();

    yield* Effect.promise(() =>
      userEvent.click(file.element(), { button: "right", position: { x: 20, y: 10 } }),
    );
    yield* shown(root);

    const menu = (menuOf(root) ?? root).getBoundingClientRect();

    expect(Math.abs(menu.left - (box.left + 20))).toBeLessThanOrEqual(6);
    expect(Math.abs(menu.top - (box.top + 10))).toBeLessThanOrEqual(6);

    yield* Effect.promise(() => item("Rename").click());
    yield* hidden(root);
    expect(said(root)).toBe("Chose Rename.");
  }),
);
