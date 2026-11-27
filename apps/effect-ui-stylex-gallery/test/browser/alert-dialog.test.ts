import type { Page } from "playwright";

import { describe, expect, it } from "vitest";

import { dialogPopup, isFocused, openPopup, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

const trigger = (page: Page) =>
  page.locator("#demo").getByRole("button", { name: "Discard draft" });

const opened = async (page: Page) => openPopup(trigger(page), dialogPopup(page));

// @effect/ui-kit takes the dialog's portal out of the page once the popup's exit has played.
const closed = (page: Page) => page.locator("#demo dialog").waitFor({ state: "detached" });

// Two frames: one for a press to reach the Model, and one for the view to draw what it asked for.
const drawn = (page: Page) =>
  page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            resolve();
          });
        });
      }),
  );

describe.each(schemes)("AlertDialog in the $colorScheme scheme", (scheme) => {
  it("opens as an alert dialog named by its title, with focus on the answer that loses nothing", async () => {
    const { page } = await open("/alert-dialog", scheme);

    expect(await page.locator("#demo dialog").count()).toBe(0);

    const popup = await opened(page);

    expect(await page.getByRole("alertdialog", { name: "Discard this draft?" }).count()).toBe(1);
    expect(await isFocused(popup.getByRole("button", { name: "Keep editing" }))).toBe(true);
  });

  // A Dialog closes with the same press: test/browser/dialog.test.ts holds that it reaches the
  // page.
  it("stays open after a press outside the popup, and closes with Escape", async () => {
    const { page } = await open("/alert-dialog", scheme);
    const popup = await opened(page);

    await page.mouse.click(4, 4);
    await drawn(page);

    expect(await popup.getAttribute("data-open")).toBe("");
    expect(await page.locator("#demo output").isHidden()).toBe(true);

    await page.keyboard.press("Escape");
    await closed(page);

    expect(await isFocused(trigger(page))).toBe(true);
  });

  it("closes with Keep editing and discards nothing", async () => {
    const { page } = await open("/alert-dialog", scheme);
    const popup = await opened(page);

    await popup.getByRole("button", { name: "Keep editing" }).click();
    await closed(page);

    expect(await page.locator("#demo output").isHidden()).toBe(true);
  });

  it("closes with Discard and says what it discarded", async () => {
    const { page } = await open("/alert-dialog", scheme);
    const popup = await opened(page);

    await popup.getByRole("button", { name: "Discard" }).click();
    await closed(page);

    expect(await page.locator("#demo output").textContent()).toBe("Discarded 1");
  });
});
