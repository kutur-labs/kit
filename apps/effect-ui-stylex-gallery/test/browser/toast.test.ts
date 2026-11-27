import type { Page } from "playwright";

import { describe, expect, it } from "vitest";

import { schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

const save = (page: Page) =>
  page.locator("#demo").getByRole("button", { name: "Save", exact: true });

const fail = (page: Page) => page.locator("#demo").getByRole("button", { name: "Fail to save" });

const saved = (page: Page) =>
  page.getByRole("dialog", { name: "Draft saved", description: "Every change is in the draft." });

const failed = (page: Page) => page.getByRole("dialog", { name: "The draft could not be saved" });

describe.each(schemes)("Toast in the $colorScheme scheme", (scheme) => {
  it("shows a toast for each save in the corner at the page's end, the newest lowest", async () => {
    const { page } = await open("/toast", scheme);
    const stack = page.getByRole("region", { name: "Notifications" });

    // How far a toast's corner at the page's end is from the window's, once it has slid in.
    const fromCorner = async (index: number) => {
      const box = await stack.getByRole("dialog").nth(index).boundingBox();

      return {
        right: Math.round(scheme.viewport.width - ((box?.x ?? 0) + (box?.width ?? 0))),
        bottom: Math.round(scheme.viewport.height - ((box?.y ?? 0) + (box?.height ?? 0))),
      };
    };

    expect(await saved(page).count()).toBe(0);
    await save(page).click();
    await saved(page).waitFor();
    // The stack's inset is space.lg.
    await expect.poll(() => fromCorner(0)).toEqual({ right: 16, bottom: 16 });

    await save(page).click();
    await expect.poll(() => saved(page).count()).toBe(2);
    // The stack lists the newest first: it takes the corner, and the one before it moves up.
    await expect.poll(() => fromCorner(0)).toEqual({ right: 16, bottom: 16 });
    await expect.poll(async () => (await fromCorner(1)).bottom).toBeGreaterThan(16 + 40);
  });

  it("closes a toast with its button, and leaves the others", async () => {
    const { page } = await open("/toast", scheme);

    await save(page).click();
    await fail(page).click();
    await failed(page).waitFor();

    await saved(page).getByRole("button", { name: "Dismiss" }).click();
    await saved(page).waitFor({ state: "detached" });

    expect(await failed(page).count()).toBe(1);
  });

  // The provider's timeout is five seconds, held while the pointer or focus is on the stack.
  it(
    "takes a saved toast away by itself, and keeps a failed one",
    { timeout: 20_000 },
    async () => {
      const { page } = await open("/toast", scheme);

      await fail(page).click();
      await save(page).click();
      await saved(page).waitFor();
      await saved(page).waitFor({ state: "detached", timeout: 10_000 });

      expect(await failed(page).count()).toBe(1);
    },
  );

  it("keeps one toast for a save that fails again, and counts its retries in the page", async () => {
    const { page } = await open("/toast", scheme);
    const output = page.locator("#demo output");

    await fail(page).click();
    await failed(page).waitFor();
    await fail(page).click();
    // The save answers the next press, so the second failure has had its turn.
    await save(page).click();
    await saved(page).waitFor();
    expect(await failed(page).count()).toBe(1);

    expect(await output.isHidden()).toBe(true);
    await failed(page).getByRole("button", { name: "Retry" }).click();
    await expect.poll(() => output.textContent()).toBe("Retried 1");
    await failed(page).getByRole("button", { name: "Retry" }).click();
    await expect.poll(() => output.textContent()).toBe("Retried 2");
    // A retry closes nothing.
    expect(await failed(page).count()).toBe(1);
    // A saved toast offers no retry.
    expect(await saved(page).getByRole("button").count()).toBe(1);
  });
});
