import type { Locator } from "playwright";

import { describe, expect, it } from "vitest";

import { isFocused, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

const labels = ["Menu", "NavigationMenu", "Tabs", "Toolbar"];

const link = (nav: Locator, name: string) => nav.getByRole("link", { name, exact: true });

describe.each(schemes)("NavigationMenu in the $colorScheme scheme", (scheme) => {
  it("lists the related pages as links, and marks the one to this page as current", async () => {
    const { page } = await open("/navigation-menu", scheme);

    for (const name of ["Related pages", "Related pages, in a column"]) {
      const nav = page.getByRole("navigation", { name, exact: true });

      expect(await nav.getByRole("link").allTextContents()).toEqual(labels);
      expect(await nav.locator('[aria-current="page"]').allTextContents()).toEqual([
        "NavigationMenu",
      ]);
    }
  });

  // @effect/ui-kit moves focus in a command, a moment after the key, so each check waits for it.
  it("moves focus between the row's links with Right and Left, and stops at its ends", async () => {
    const { page } = await open("/navigation-menu", scheme);
    const nav = page.locator("#demo").getByRole("navigation");

    await link(nav, "Menu").focus();
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowRight");
    // One step from Menu: Down, the column's key, moved nothing.
    await expect.poll(() => isFocused(link(nav, "NavigationMenu"))).toBe(true);

    await link(nav, "Toolbar").focus();
    // Past the last link there is none, and focus does not wrap to the first.
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowLeft");
    await expect.poll(() => isFocused(link(nav, "Tabs"))).toBe(true);
  });

  it("stands the column's links under each other, as wide as each other, and moves with Down and Up", async () => {
    const { page } = await open("/navigation-menu", scheme);
    const nav = page.locator("#vertical").getByRole("navigation");
    const boxes = await Promise.all(labels.map((name) => link(nav, name).boundingBox()));

    expect(new Set(boxes.map((box) => box?.x)).size).toBe(1);
    expect(new Set(boxes.map((box) => box?.width)).size).toBe(1);
    const tops = boxes.map((box) => box?.y ?? 0);

    expect(tops).toEqual([...new Set(tops)].sort((first, second) => first - second));

    await link(nav, "Menu").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    // One step from Menu: Right moved nothing.
    await expect.poll(() => isFocused(link(nav, "NavigationMenu"))).toBe(true);
    await page.keyboard.press("ArrowUp");
    await expect.poll(() => isFocused(link(nav, "Menu"))).toBe(true);
  });

  it.for(labels.filter((name) => name !== "NavigationMenu"))(
    "follows the link to %s without loading another document",
    async (name, { expect }) => {
      const { page, errors } = await open("/navigation-menu", scheme);
      const documents: Array<string> = [];
      page.on("request", (request) => {
        if (request.resourceType() === "document") documents.push(request.url());
      });

      await link(page.locator("#demo"), name).click();
      await page.getByRole("heading", { name, level: 1, exact: true }).waitFor();

      expect(documents).toEqual([]);
      expect(errors).toEqual([]);
    },
  );
});
