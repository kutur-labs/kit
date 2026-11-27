import type { Locator } from "playwright";

import { describe, expect, it } from "vitest";

import { isFocused, schemes, settled, useGallery } from "./gallery.ts";

const { open } = useGallery();

// A menu of the bar, by its trigger's name: the trigger is an item of the bar.
const trigger = (bar: Locator, name: string) =>
  bar.locator("[data-menubar-trigger]").filter({ hasText: name });

// The names of the menus that are open, by the triggers that say so.
const expanded = (bar: Locator) =>
  bar.locator('[data-menubar-trigger][aria-expanded="true"]').allTextContents();

// The open menu's popup, once it is in place and has faded in.
const opened = async (bar: Locator) => {
  const popup = bar.locator("[data-menu-popup][data-open]:not([data-starting-style])");

  await popup.waitFor();
  await settled(popup);

  return popup;
};

describe.each(schemes)("Menubar in the $colorScheme scheme", (scheme) => {
  it("opens a menu with a press, named by its trigger, and reports the item picked", async () => {
    const { page } = await open("/menubar", scheme);
    const demo = page.locator("#demo");
    const bar = demo.getByRole("menubar", { name: "Editor" });

    expect(await expanded(bar)).toEqual([]);
    await trigger(bar, "File").click();

    const popup = await opened(bar);

    expect(await bar.getByRole("menu", { name: "File" }).count()).toBe(1);
    expect(await popup.getByRole("menuitem").allTextContents()).toEqual([
      "New poem",
      "Save",
      "Archive",
      "Restore",
    ]);

    await popup.getByRole("menuitem", { name: "Save" }).click();
    await expect.poll(() => demo.locator("output").textContent()).toBe("Picked Save");
    await expect.poll(() => expanded(bar)).toEqual([]);
  });

  it("opens the menu under the pointer once one is open, and none before", async () => {
    const { page } = await open("/menubar", scheme);
    const bar = page.locator("#demo").getByRole("menubar");

    await trigger(bar, "Edit").hover();
    await trigger(bar, "File").click();
    await opened(bar);
    // The hover before the press opened nothing.
    expect(await expanded(bar)).toEqual(["File"]);

    await trigger(bar, "Edit").hover();
    await expect.poll(() => expanded(bar)).toEqual(["Edit"]);
    expect(await (await opened(bar)).getByRole("menuitem").allTextContents()).toEqual([
      "Undo",
      "Redo",
      "Find",
    ]);
  });

  // @effect/ui-kit moves focus in a command, a moment after the key, so each check waits for it.
  it("moves between the triggers and the menus with the arrow keys", async () => {
    const { page } = await open("/menubar", scheme);
    const bar = page.locator("#demo").getByRole("menubar");

    await trigger(bar, "File").focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => isFocused(trigger(bar, "Edit"))).toBe(true);
    // Focus alone opens nothing.
    expect(await expanded(bar)).toEqual([]);

    await page.keyboard.press("Enter");
    await expect.poll(() => expanded(bar)).toEqual(["Edit"]);
    // In an open menu, Right opens the next one.
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => expanded(bar)).toEqual(["View"]);

    await page.keyboard.press("Escape");
    await expect.poll(() => expanded(bar)).toEqual([]);
    await expect.poll(() => isFocused(trigger(bar, "View"))).toBe(true);
    // The arrow keys wrap from the last trigger to the first.
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => isFocused(trigger(bar, "File"))).toBe(true);
  });

  it("picks from the keyboard, and passes a disabled item by", async () => {
    const { page } = await open("/menubar", scheme);
    const demo = page.locator("#demo");
    const bar = demo.getByRole("menubar");

    await trigger(bar, "File").focus();
    // Up opens the menu on its last item, which is disabled: the one before it takes the pick.
    await page.keyboard.press("ArrowUp");

    const popup = await opened(bar);

    await popup.getByRole("menuitem", { name: "Restore" }).dispatchEvent("click");
    expect(await demo.locator("output").textContent()).toBe("Nothing picked yet");

    await expect
      .poll(() => popup.locator("[data-highlighted]").allTextContents())
      .toEqual(["Archive"]);
    await page.keyboard.press("Enter");
    await expect.poll(() => demo.locator("output").textContent()).toBe("Picked Archive");
  });

  it("closes the open menu with a press outside the bar", async () => {
    const { page } = await open("/menubar", scheme);
    const bar = page.locator("#demo").getByRole("menubar");

    await trigger(bar, "View").click();
    await opened(bar);

    // An open menu of a modal bar covers the page with a layer that takes the press, so the
    // pointer presses a place, not an element Playwright would wait to be on top.
    const heading = await page.locator("h1").boundingBox();

    await page.mouse.click((heading?.x ?? 0) + 4, (heading?.y ?? 0) + 4);
    await expect.poll(() => expanded(bar)).toEqual([]);
  });

  it("stands the vertical bar's menus under each other, and opens them beside it", async () => {
    const { page } = await open("/menubar", scheme);
    const bar = page.locator("#vertical").getByRole("menubar");

    const box = async (locator: Locator) =>
      (await locator.boundingBox()) ?? { x: 0, y: 0, width: 0, height: 0 };

    const [file, edit] = await Promise.all([box(trigger(bar, "File")), box(trigger(bar, "Edit"))]);

    expect(edit.x).toBe(file.x);
    expect(edit.y).toBeGreaterThanOrEqual(file.y + file.height);

    await trigger(bar, "File").focus();
    // Right moves nothing in a vertical bar's triggers but opens the menu: Down moves.
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => isFocused(trigger(bar, "Edit"))).toBe(true);
    expect(await expanded(bar)).toEqual([]);
    await page.keyboard.press("ArrowRight");

    const popup = await opened(bar);

    expect(await expanded(bar)).toEqual(["Edit"]);
    expect((await box(popup)).x).toBeGreaterThanOrEqual(edit.x + edit.width);
    // The bar of the demo stayed closed.
    expect(await expanded(page.locator("#demo").getByRole("menubar"))).toEqual([]);
  });
});
