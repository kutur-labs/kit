import type { Page } from "playwright";

import { describe, expect, it } from "vitest";

import { dialogPopup, isFocused, openPopup, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

const filters = (page: Page) => page.locator("#demo").getByRole("button", { name: "Filters" });

const outline = (page: Page) => page.locator("#side").getByRole("button", { name: "Outline" });

// @effect/ui-kit takes the drawer's portal out of the page once the popup's exit has played.
const closed = (page: Page) => page.locator("main dialog").waitFor({ state: "detached" });

describe.each(schemes)("Drawer in the $colorScheme scheme", (scheme) => {
  it("opens as a sheet across the bottom of the window, named by its title, with focus inside", async () => {
    const { page } = await open("/drawer", scheme);

    expect(await page.locator("main dialog").count()).toBe(0);

    const popup = await openPopup(filters(page), dialogPopup(page));
    const sheet = await popup.boundingBox();

    expect(
      await page
        .getByRole("dialog", { name: "Filters", description: "Pick what the list shows." })
        .count(),
    ).toBe(1);
    expect(sheet?.x).toBe(0);
    expect(sheet?.width).toBe(scheme.viewport.width);
    expect((sheet?.y ?? 0) + (sheet?.height ?? 0)).toBeCloseTo(scheme.viewport.height, 0);
    expect(sheet?.height).toBeLessThan(scheme.viewport.height / 2);
    expect(await popup.evaluate((element) => element.contains(document.activeElement))).toBe(true);
  });

  it("stands down the right side of the window when its swipe direction says so", async () => {
    const { page } = await open("/drawer", scheme);
    const popup = await openPopup(outline(page), dialogPopup(page));
    const sheet = await popup.boundingBox();

    expect(await page.getByRole("dialog", { name: "Outline" }).count()).toBe(1);
    expect(sheet?.y).toBe(0);
    expect(sheet?.height).toBe(scheme.viewport.height);
    expect((sheet?.x ?? 0) + (sheet?.width ?? 0)).toBeCloseTo(scheme.viewport.width, 0);
    expect(sheet?.width).toBeLessThan(scheme.viewport.width / 2);
  });

  it("closes with Escape and gives focus back to the button that opened it", async () => {
    const { page } = await open("/drawer", scheme);

    await openPopup(filters(page), dialogPopup(page));
    await page.keyboard.press("Escape");
    await closed(page);

    expect(await isFocused(filters(page))).toBe(true);
  });

  it("closes with a press outside the sheet, and with none inside it", async () => {
    const { page } = await open("/drawer", scheme);
    const popup = await openPopup(filters(page), dialogPopup(page));

    await popup.locator("p").first().click();
    expect(await popup.count()).toBe(1);

    await page.mouse.click(4, 4);
    await closed(page);
  });

  it.each(["Cancel", "Close"])("closes with %s and applies nothing", async (name) => {
    const { page } = await open("/drawer", scheme);
    const popup = await openPopup(filters(page), dialogPopup(page));

    await popup.getByRole("button", { name }).click();
    await closed(page);

    expect(await page.locator("#demo output").isHidden()).toBe(true);
  });

  it("closes with Apply and says so, from either drawer", async () => {
    const { page } = await open("/drawer", scheme);

    await (
      await openPopup(filters(page), dialogPopup(page))
    )
      .getByRole("button", { name: "Apply" })
      .click();
    await closed(page);
    expect(await page.locator("#demo output").textContent()).toBe("Applied 1");

    await (
      await openPopup(outline(page), dialogPopup(page))
    )
      .getByRole("button", { name: "Apply" })
      .click();
    await closed(page);
    expect(await page.locator("#demo output").textContent()).toBe("Applied 2");
  });
});
