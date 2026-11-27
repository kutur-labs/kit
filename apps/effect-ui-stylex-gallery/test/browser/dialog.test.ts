import type { Page } from "playwright";

import { describe, expect, it } from "vitest";

import { computed, dialogPopup, isFocused, openPopup, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

const trigger = (page: Page) => page.locator("#demo").getByRole("button", { name: "Delete draft" });

const opened = async (page: Page) => openPopup(trigger(page), dialogPopup(page));

// @effect/ui-kit takes the dialog's portal out of the page once the popup's exit has played.
const closed = (page: Page) => page.locator("#demo dialog").waitFor({ state: "detached" });

describe.each(schemes)("Dialog in the $colorScheme scheme", (scheme) => {
  it("opens over the whole page, named by its title, with focus inside", async () => {
    const { page } = await open("/dialog", scheme);

    expect(await page.locator("#demo dialog").count()).toBe(0);

    const popup = await opened(page);

    expect(await page.getByRole("dialog", { name: "Delete this draft?" }).count()).toBe(1);
    // The core's functional CSS: the backdrop covers the viewport, whatever the popup's size.
    expect(await page.locator("[data-dialog-backdrop]").boundingBox()).toEqual({
      x: 0,
      y: 0,
      ...scheme.viewport,
    });
    expect(await popup.evaluate((element) => element.contains(document.activeElement))).toBe(true);
  });

  it("keeps Tab inside the open dialog", async () => {
    const { page } = await open("/dialog", scheme);
    const popup = await opened(page);

    // More presses than the popup has controls, so focus has wrapped at least once.
    for (let press = 0; press < 5; press += 1) {
      await page.keyboard.press("Tab");
      expect(await popup.evaluate((element) => element.contains(document.activeElement))).toBe(
        true,
      );
    }
  });

  it("closes with Escape and gives focus back to the button that opened it", async () => {
    const { page } = await open("/dialog", scheme);

    await opened(page);
    await page.keyboard.press("Escape");
    await closed(page);

    expect(await isFocused(trigger(page))).toBe(true);
  });

  it("closes with a press outside the popup, and with none inside it", async () => {
    const { page } = await open("/dialog", scheme);
    const popup = await opened(page);

    await popup.locator("p").click();
    expect(await popup.count()).toBe(1);

    await page.mouse.click(4, 4);
    await closed(page);
  });

  it.each(["Keep it", "Close"])("closes with %s and deletes nothing", async (name) => {
    const { page } = await open("/dialog", scheme);
    const popup = await opened(page);

    await popup.getByRole("button", { name }).click();
    await closed(page);

    expect(await page.locator("#demo output").isHidden()).toBe(true);
  });

  it("closes with Delete and says what it deleted", async () => {
    const { page } = await open("/dialog", scheme);
    const popup = await opened(page);

    await popup.getByRole("button", { name: "Delete" }).click();
    await closed(page);

    expect(await page.locator("#demo output").textContent()).toBe("Deleted 1");
  });

  // The popup is in the top layer, outside the canvas: it takes the page's colors from <html>.
  it("draws the popup on the canvas's surface, and Delete in the danger color of the Button page", async () => {
    const { page } = await open("/dialog", scheme);
    const popup = await opened(page);
    const { page: buttons } = await open("/button", scheme);

    expect(await computed(popup, "background-color")).toBe(
      await computed(page.locator("#demo"), "background-color"),
    );
    expect(await computed(popup.getByRole("button", { name: "Delete" }), "background-color")).toBe(
      await computed(buttons.locator("#danger button"), "background-color"),
    );
  });
});
