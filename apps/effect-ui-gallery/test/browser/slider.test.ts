// Slider against the production build: what a user does on its page, with the pointer and the
// keyboard, and what the compiled stylesheet draws there.
import type { Locator } from "playwright";

import { describe, expect, it } from "vitest";

import { schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

const value = (canvas: Locator) => canvas.locator("output").textContent();

describe.each(schemes)("Slider in the $colorScheme scheme", (scheme) => {
  it("moves a step with an arrow, a large step with Page Up, and to the ends with Home and End", async () => {
    const { page } = await open("/slider", scheme);
    const demo = page.locator("#demo");
    const volume = demo.getByRole("slider", { name: "Volume" });

    expect(await value(demo)).toBe("40%");

    await volume.focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => value(demo)).toBe("41%");
    expect(await volume.inputValue()).toBe("41");

    await page.keyboard.press("PageUp");
    await expect.poll(() => value(demo)).toBe("51%");
    await page.keyboard.press("ArrowLeft");
    await expect.poll(() => value(demo)).toBe("50%");
    await page.keyboard.press("End");
    await expect.poll(() => value(demo)).toBe("100%");
    await page.keyboard.press("Home");
    await expect.poll(() => value(demo)).toBe("0%");
    // The other sliders kept their own values.
    expect(await value(page.locator("#vertical"))).toBe("70%");
  });

  it("moves the thumb to a press on the track, and along with a drag", async () => {
    const { page } = await open("/slider", scheme);
    const demo = page.locator("#demo");
    const volume = demo.getByRole("slider", { name: "Volume" });
    // The control is the thumb's parent, which takes the presses.
    const control = await volume.locator("xpath=../..").boundingBox();
    const at = (share: number) => (control?.x ?? 0) + (control?.width ?? 0) * share;
    const y = (control?.y ?? 0) + (control?.height ?? 0) / 2;

    await page.mouse.click(at(0.75), y);
    await expect.poll(() => value(demo)).toBe("75%");

    await page.mouse.move(at(0.75), y);
    await page.mouse.down();
    await page.mouse.move(at(0.25), y, { steps: 5 });
    await page.mouse.up();
    await expect.poll(() => value(demo)).toBe("25%");
  });

  it("moves each thumb of a range on its own, and no further than the other", async () => {
    const { page } = await open("/slider", scheme);
    const range = page.locator("#range");
    const lowest = range.getByRole("slider", { name: "Lowest price" });

    expect(await value(range)).toBe("€20 to €60");

    await lowest.focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => value(range)).toBe("€21 to €60");

    // End stops at the other thumb.
    await page.keyboard.press("End");
    await expect.poll(() => value(range)).toBe("€60 to €60");

    await range.getByRole("slider", { name: "Highest price" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => value(range)).toBe("€60 to €61");
  });

  it("raises a vertical slider's thumb with Up", async () => {
    const { page } = await open("/slider", scheme);
    const vertical = page.locator("#vertical");
    const brightness = vertical.getByRole("slider", { name: "Brightness" });
    const top = async () => (await brightness.locator("xpath=..").boundingBox())?.y ?? 0;

    expect(await brightness.getAttribute("aria-orientation")).toBe("vertical");

    const before = await top();

    await brightness.focus();
    await page.keyboard.press("ArrowUp");
    await expect.poll(() => value(vertical)).toBe("71%");
    await page.keyboard.press("PageUp");
    await expect.poll(() => value(vertical)).toBe("81%");
    expect(await top()).toBeLessThan(before);
  });

  it("disables the thumb of a disabled slider", async () => {
    const { page } = await open("/slider", scheme);
    const disabled = page.locator("#disabled");

    expect(await disabled.getByRole("slider", { name: "Balance" }).isDisabled()).toBe(true);
    expect(await value(disabled)).toBe("50%");
  });
});
