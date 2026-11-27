import type { Locator } from "playwright";

import { describe, expect, it } from "vitest";

import { isFocused, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

const texts = {
  Poems: "Twelve poems, the newest from last week.",
  Notes: "Notes on the second stanza and the ending.",
};

// The panels a canvas shows, as their text.
const shown = (canvas: Locator) => canvas.getByRole("tabpanel").allTextContents();

const selected = (canvas: Locator) => canvas.getByRole("tab", { selected: true }).allTextContents();

describe.each(schemes)("Tabs in the $colorScheme scheme", (scheme) => {
  it("shows only the active tab's panel, after a click too", async () => {
    const { page } = await open("/tabs", scheme);
    const demo = page.locator("#demo");

    expect(await shown(demo)).toEqual([texts.Poems]);
    await demo.getByRole("tab", { name: "Notes" }).click();
    await expect.poll(() => shown(demo)).toEqual([texts.Notes]);
    expect(await selected(demo)).toEqual(["Notes"]);
    // The vertical list below keeps its own tab.
    expect(await selected(page.locator("#vertical"))).toEqual(["Poems"]);
  });

  // @effect/ui-kit moves focus in a command, a moment after the key, so each check waits for it.
  it("moves focus with the arrow keys, activates with Enter and never activates a disabled tab", async () => {
    const { page } = await open("/tabs", scheme);
    const demo = page.locator("#demo");
    const tab = (name: string) => demo.getByRole("tab", { name });

    await tab("Poems").focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => isFocused(tab("Notes"))).toBe(true);
    // Focus alone activates nothing.
    expect(await selected(demo)).toEqual(["Poems"]);

    await page.keyboard.press("Enter");
    await expect.poll(() => selected(demo)).toEqual(["Notes"]);

    // A disabled tab takes focus, so a screen reader finds it, and no key or press activates it.
    await page.keyboard.press("End");
    await expect.poll(() => isFocused(tab("Archive"))).toBe(true);
    await page.keyboard.press("Enter");
    // The theme takes the pointer from a disabled tab, so the click is sent to the tab itself.
    await tab("Archive").dispatchEvent("click");
    // Wrapping from the last tab reaches the first.
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => isFocused(tab("Poems"))).toBe(true);
    expect(await selected(demo)).toEqual(["Notes"]);
  });

  it("moves focus with Up and Down in the vertical list, and not with Right", async () => {
    const { page } = await open("/tabs", scheme);
    const vertical = page.locator("#vertical");
    const tab = (name: string) => vertical.getByRole("tab", { name });

    await tab("Poems").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    // One step from Poems: Right moved nothing.
    await expect.poll(() => isFocused(tab("Notes"))).toBe(true);
    await page.keyboard.press("ArrowUp");
    await expect.poll(() => isFocused(tab("Poems"))).toBe(true);
  });

  // @effect/ui-kit measures the active tab in the browser and keeps the indicator hidden until
  // then, so this also holds that its mount ran on a hydrated page.
  it("draws the indicator under the active tab, and beside it in the vertical list", async () => {
    const { page } = await open("/tabs", scheme);
    const demo = page.locator("#demo");
    const vertical = page.locator("#vertical");

    const edges = async (canvas: Locator, name: string) => {
      const [tab, line] = await Promise.all([
        canvas.getByRole("tab", { name }).boundingBox(),
        canvas.locator('[role="tablist"] > span').boundingBox(),
      ]);

      return {
        tab: { x: tab?.x, width: tab?.width, y: tab?.y, height: tab?.height },
        line: { x: line?.x, width: line?.width, y: line?.y, height: line?.height },
      };
    };

    const under = await edges(demo, "Poems");

    expect(under.line.x).toBeCloseTo(under.tab.x ?? 0, 0);
    expect(under.line.width).toBeCloseTo(under.tab.width ?? 0, 0);

    await demo.getByRole("tab", { name: "Drafts" }).click();
    await expect
      .poll(async () => {
        const moved = await edges(demo, "Drafts");

        return Math.round((moved.line.x ?? 0) - (moved.tab.x ?? 0));
      })
      .toBe(0);

    const beside = await edges(vertical, "Poems");

    expect(beside.line.y).toBeCloseTo(beside.tab.y ?? 0, 0);
    expect(beside.line.height).toBeCloseTo(beside.tab.height ?? 0, 0);
  });
});
