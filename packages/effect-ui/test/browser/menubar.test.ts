// Runs in Chromium: Menubar's bar, as tall as a control with small quiet triggers in it, and how
// its menus open and move.

import { it } from "@effect/vitest";
import { Effect } from "effect";
import { BrowserHost, HtmlServer } from "effect/ui/html";
import { expect } from "vitest";
import { page, userEvent } from "vitest/browser";

import { EditorBar } from "../app/editor-bar.ts";
import {
  colorOf,
  container,
  eventually,
  focusByKeyboard,
  isClear,
  media,
  ringOf,
  settle,
  heightOf,
  radiusOf,
  cornerOf,
} from "./page.ts";

const trigger = (name: string) => page.getByRole("menuitem", { name, exact: true });

const openMenu = () =>
  [...document.querySelectorAll<HTMLElement>("[role=menu]")].find((menu) => menu.checkVisibility());

const mounted = (orientation?: "horizontal" | "vertical") =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(EditorBar, { open: null, orientation }, root);

    return root;
  });

it.live("is a medium control tall, its triggers small, quiet and concentric with it", () =>
  Effect.gen(function* () {
    const root = yield* mounted();
    const bar = root.querySelector<HTMLElement>("[role=menubar]") ?? root;
    const file = trigger("File").element();
    const box = bar.getBoundingClientRect();
    const inner = file.getBoundingClientRect();

    // 4px around a small control: a medium control's height under a mouse.
    expect(inner.height).toBe(heightOf("sm"));
    expect(box.height).toBe(heightOf("sm") + 8);

    if (!media.coarse) expect(box.height).toBe(heightOf("md"));

    expect(inner.top - box.top).toBe(4);
    expect(inner.left - box.left).toBe(4);
    // The bar's corner is its triggers' 4px out, and square where theirs is.
    const small = radiusOf("sm", bar);

    expect(getComputedStyle(file).borderTopLeftRadius).toBe(cornerOf(small));
    expect(getComputedStyle(bar).borderTopLeftRadius).toBe(
      parseFloat(getComputedStyle(file).borderTopLeftRadius) + 4 + "px",
    );
    expect(isClear(getComputedStyle(file).backgroundColor)).toBe(true);
    expect(getComputedStyle(bar).borderTopWidth).toBe("0px");
    expect(getComputedStyle(bar).boxShadow === "none").toBe(media.forcedColors);
  }),
);

it.live("opens a menu with a press, holds its trigger, and reports the item picked", () =>
  Effect.gen(function* () {
    const root = yield* mounted();

    yield* Effect.promise(() => trigger("Edit").click());
    yield* Effect.promise(() =>
      expect.element(page.getByRole("menuitem", { name: /^Undo/ })).toBeVisible(),
    );

    // Under the pointer the fill eases in. Forced colors keep a ghost button clear.
    yield* media.forcedColors
      ? Effect.void
      : eventually(
          () => isClear(getComputedStyle(trigger("Edit").element()).backgroundColor),
          false,
        );

    yield* Effect.promise(() => page.getByRole("menuitem", { name: /^Redo/ }).click());
    yield* eventually(() => openMenu(), undefined);
    expect(root.querySelector("output")?.textContent).toBe("Picked redo.");
  }),
);

it.live("opens the menu under the pointer once one is open, and none before", () =>
  Effect.gen(function* () {
    yield* mounted();

    yield* Effect.promise(() => trigger("View").hover());
    yield* settle;
    expect(openMenu()).toBeUndefined();

    yield* Effect.promise(() => trigger("File").click());
    yield* Effect.promise(() =>
      expect.element(page.getByRole("menuitem", { name: /^New/ })).toBeVisible(),
    );
    yield* Effect.promise(() => trigger("View").hover());
    yield* Effect.promise(() =>
      expect.element(page.getByRole("menuitem", { name: "Zoom in" })).toBeVisible(),
    );
    yield* eventually(
      () => page.getByRole("menuitem", { name: /^New/ }).query()?.checkVisibility() ?? false,
      false,
    );
  }),
);

it.live("moves between the triggers with the arrow keys, and into a menu with ArrowDown", () =>
  Effect.gen(function* () {
    yield* mounted();

    trigger("File").element().focus();
    yield* Effect.promise(() => userEvent.keyboard("{ArrowRight}"));
    yield* Effect.promise(() => expect.element(trigger("Edit")).toHaveFocus());
    yield* Effect.promise(() => userEvent.keyboard("{ArrowDown}"));
    yield* Effect.promise(() =>
      expect.element(page.getByRole("menuitem", { name: /^Undo/ })).toHaveFocus(),
    );
    yield* Effect.promise(() => userEvent.keyboard("{Escape}"));
    yield* eventually(() => openMenu(), undefined);
    expect(document.activeElement).toBe(trigger("Edit").element());
    expect(colorOf("fg")).not.toBe("");
  }),
);

it.live("closes the open menu with a press outside the bar", () =>
  Effect.gen(function* () {
    const root = yield* mounted();

    yield* Effect.promise(() => trigger("File").click());
    yield* Effect.promise(() =>
      expect.element(page.getByRole("menuitem", { name: /^New/ })).toBeVisible(),
    );
    yield* Effect.promise(() =>
      userEvent.click(root.querySelector("main") ?? root, { position: { x: 8, y: 8 } }),
    );
    yield* eventually(() => openMenu(), undefined);
  }),
);

it.live("stands a vertical bar's triggers under each other, and opens their menus beside it", () =>
  Effect.gen(function* () {
    const root = yield* mounted("vertical");
    const bar = root.querySelector<HTMLElement>("[role=menubar]") ?? root;
    const file = trigger("File").element().getBoundingClientRect();
    const edit = trigger("Edit").element().getBoundingClientRect();

    expect(edit.top).toBeGreaterThanOrEqual(file.bottom);
    expect(edit.left).toBe(file.left);

    yield* Effect.promise(() => trigger("File").click());
    yield* Effect.promise(() =>
      expect.element(page.getByRole("menuitem", { name: /^New/ })).toBeVisible(),
    );
    // Beside the trigger: its padding hangs back over the trigger's end.
    expect(openMenu()?.getBoundingClientRect().left ?? 0).toBeGreaterThanOrEqual(
      trigger("File").element().getBoundingClientRect().right - 4,
    );
    expect(bar.getBoundingClientRect().width).toBeLessThan(innerWidth);
  }),
);

// Before it has found its triggers, as the server draws it, the bar is the tab stop.
it.live("rings the bar while it is the tab stop, before it has found its triggers", () =>
  Effect.gen(function* () {
    const root = yield* container();
    const { html } = yield* HtmlServer.renderToHtml(EditorBar, { open: null });

    // oxlint-disable-next-line kit/no-unsafe-html -- mounts server-rendered HTML to test pre-hydration focus
    root.innerHTML = html;

    const bar = root.querySelector<HTMLElement>("[role=menubar]") ?? root;

    expect(bar.tabIndex).toBe(0);
    yield* focusByKeyboard(bar);
    // The bar's edge is the focusable surface's: its ring is outside it, on the page.
    expect(ringOf(bar)).toBe("outside");
  }),
);
