// Runs in Chromium: the themed Menubar's look, as the browser computes it: the menus in a row or
// a column, and their triggers drawn as items of the bar, which the root tells the themed Menu's
// triggers inside it.
import { BrowserHost } from "@effect/ui/html";
import { it } from "@effect/vitest";
import { Effect } from "effect";
import { expect } from "vitest";
import { page } from "vitest/browser";

import { Actions } from "../app/actions.ts";
import { Workspace } from "../app/workspace.ts";
import { container, isClear, media } from "./page.ts";

// A menubar's triggers are its menu items.
const file = page.getByRole("menuitem", { name: "File" });

const edit = page.getByRole("menuitem", { name: "Edit" });

it.live("stands the menus side by side, and under each other in a vertical bar", () =>
  Effect.gen(function* () {
    const root = yield* container();

    yield* BrowserHost.mountEffect(Workspace, { orientation: "horizontal" }, root);

    const first = file.element().getBoundingClientRect();
    const second = edit.element().getBoundingClientRect();

    expect(second.top).toBe(first.top);
    expect(second.left - first.right).toBe(4);
  }),
);

it.live("stands the menus of a vertical bar under each other, each as wide as its label", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(Workspace, { orientation: "vertical" }, yield* container());

    const bar = page.getByRole("menubar").element().getBoundingClientRect();
    const first = file.element().getBoundingClientRect();
    const second = edit.element().getBoundingClientRect();

    expect(second.left).toBe(first.left);
    expect(second.top - first.bottom).toBe(4);
    expect(first.width).toBeLessThan(bar.width);
  }),
);

it.live(
  "draws a trigger as an item of the bar: its label alone, filled while its menu is open",
  () =>
    Effect.gen(function* () {
      yield* BrowserHost.mountEffect(Workspace, { orientation: "horizontal" }, yield* container());

      const item = () => getComputedStyle(file.element());

      expect(isClear(item().backgroundColor)).toBe(true);
      expect(item().boxShadow).toBe("none");
      // Forced colors drop fills, so there an item keeps the edge a button has.
      expect(item().borderTopWidth).toBe(media.forcedColors ? "1px" : "0px");

      yield* Effect.promise(() => file.click());
      yield* Effect.promise(() => expect.element(file).toHaveAttribute("aria-expanded", "true"));
      // The fill eases in under the pointer, and stays while the menu is open. Forced colors keep
      // a color's alpha.
      yield* Effect.promise(() => expect.poll(() => isClear(item().backgroundColor)).toBe(false));
      expect(isClear(getComputedStyle(edit.element()).backgroundColor)).toBe(true);

      // The pointer leaves the item, whose menu stays open: the fill is the open item's own.
      yield* Effect.promise(() => page.getByRole("menuitem", { name: "Save" }).hover());
      yield* Effect.promise(() =>
        expect
          .element(page.getByRole("menuitem", { name: "Save" }))
          .toHaveAttribute("data-highlighted"),
      );
      expect(file.element().matches(":hover")).toBe(false);
      expect(isClear(item().backgroundColor)).toBe(false);
    }),
);

it.live("leaves a menu's trigger outside a bar the button it is", () =>
  Effect.gen(function* () {
    yield* BrowserHost.mountEffect(
      Actions,
      { disabled: false, detachedOpen: false },
      yield* container(),
    );

    const trigger = getComputedStyle(page.getByRole("button", { name: "Edit" }).element());

    expect(isClear(trigger.backgroundColor)).toBe(false);
    expect(trigger.borderTopWidth).toBe("1px");
  }),
);
