// ToggleGroup against the production build: what a user does on its page, with the pointer and the
// keyboard, and what the compiled stylesheet draws there.
import type { Locator } from "playwright";

import { describe, expect, it } from "vitest";

import { isFocused, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

const pressed = (canvas: Locator) =>
  canvas.getByRole("button", { pressed: true }).allTextContents();

describe.each(schemes)("ToggleGroup in the $colorScheme scheme", (scheme) => {
  it("releases the others when one is pressed, and all when that one is pressed again", async () => {
    const { page } = await open("/toggle-group", scheme);
    const demo = page.locator("#demo");
    const centre = demo.getByRole("button", { name: "Centre" });

    expect(await pressed(demo)).toEqual(["Left"]);
    expect(await demo.locator("p").textContent()).toBe("Aligned left.");

    await centre.click();
    await expect.poll(() => pressed(demo)).toEqual(["Centre"]);
    expect(await demo.locator("p").textContent()).toBe("Aligned centre.");

    await centre.press("Space");
    await expect.poll(() => pressed(demo)).toEqual([]);
    expect(await demo.locator("p").textContent()).toBe("No alignment set.");
    // The other groups kept their own values.
    expect(await pressed(page.locator("#multiple"))).toEqual(["Bold"]);
  });

  // @effect/ui-kit moves focus in a command, a moment after the key, so each check waits for it.
  it("moves focus with Right and Left, around the ends, and presses nothing on the way", async () => {
    const { page } = await open("/toggle-group", scheme);
    const demo = page.locator("#demo");
    const item = (name: string) => demo.getByRole("button", { name });

    await item("Left").focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => isFocused(item("Centre"))).toBe(true);
    await page.keyboard.press("ArrowLeft");
    await expect.poll(() => isFocused(item("Left"))).toBe(true);
    await page.keyboard.press("ArrowLeft");
    await expect.poll(() => isFocused(item("Right"))).toBe(true);
    expect(await pressed(demo)).toEqual(["Left"]);
  });

  it("keeps several pressed with multiple", async () => {
    const { page } = await open("/toggle-group", scheme);
    const multiple = page.locator("#multiple");

    await multiple.getByRole("button", { name: "Underline" }).click();
    await expect.poll(() => pressed(multiple)).toEqual(["Bold", "Underline"]);
    expect(await multiple.locator("p").textContent()).toBe("Bold, Underline.");

    await multiple.getByRole("button", { name: "Bold" }).click();
    await multiple.getByRole("button", { name: "Underline" }).click();
    await expect.poll(() => pressed(multiple)).toEqual([]);
    expect(await multiple.locator("p").textContent()).toBe("Plain text.");
  });

  it("stands a vertical group in a column that Down moves through, past its disabled item", async () => {
    const { page } = await open("/toggle-group", scheme);
    const vertical = page.locator("#vertical");
    const item = (name: string) => vertical.getByRole("button", { name });

    const [write, preview] = await Promise.all([
      item("Write").boundingBox(),
      item("Preview").boundingBox(),
    ]);

    expect(preview?.x).toBe(write?.x);
    expect(preview?.y).toBeGreaterThan(write?.y ?? Infinity);
    expect(await item("Split").isDisabled()).toBe(true);

    await item("Write").focus();
    // Right moves nothing in a column.
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => isFocused(item("Preview"))).toBe(true);
    // Split is skipped, so the next stop is around the end.
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => isFocused(item("Write"))).toBe(true);
  });
});
