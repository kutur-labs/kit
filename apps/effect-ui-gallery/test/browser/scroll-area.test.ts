// ScrollArea against the production build: what a user does on their pages.
import type { Locator } from "playwright";

import { describe, expect, it } from "vitest";

import { computed, isFocused, schemes, tabInto, useGallery } from "./gallery.ts";

const { open } = useGallery();

const scrollbars = (canvas: Locator) =>
  canvas
    .locator('[aria-hidden="true"][data-orientation]')
    .evaluateAll((bars) => bars.map((bar) => bar.getAttribute("data-orientation")));

const thumb = (canvas: Locator, orientation: "vertical" | "horizontal") =>
  canvas.locator(`[data-orientation="${orientation}"]:not([aria-hidden])`);

// How far the viewport has scrolled, down and across.
const scrolled = (viewport: Locator) =>
  viewport.evaluate((element) => ({ top: element.scrollTop, left: element.scrollLeft }));

describe.each(schemes)("ScrollArea in the $colorScheme scheme", (scheme) => {
  // @effect/ui-kit measures the overflow in the browser, so a scrollbar also holds that its mount
  // ran on a hydrated page.
  it("draws a scrollbar for each direction its content overflows in", async () => {
    const { page, errors } = await open("/scroll-area", scheme);

    await expect.poll(() => scrollbars(page.locator("#demo"))).toEqual(["vertical"]);
    await expect.poll(() => scrollbars(page.locator("#both"))).toEqual(["vertical", "horizontal"]);
    await expect.poll(() => scrollbars(page.locator("#across"))).toEqual(["horizontal"]);
    expect(errors).toEqual([]);
  });

  it("shows its scrollbar under the pointer, and moves the thumb as the content scrolls", async () => {
    const { page } = await open("/scroll-area", scheme);
    const demo = page.locator("#demo");
    const viewport = demo.getByRole("region", { name: "Release notes" });
    const bar = demo.locator('[aria-hidden="true"][data-orientation="vertical"]');
    const top = async () => (await thumb(demo, "vertical").boundingBox())?.y ?? 0;

    expect(await computed(bar, "opacity")).toBe("0");

    await viewport.hover();
    await expect.poll(() => computed(bar, "opacity")).toBe("1");

    const before = await top();

    await page.mouse.wheel(0, 120);
    await expect.poll(async () => (await scrolled(viewport)).top).toBeGreaterThan(0);
    await expect.poll(top).toBeGreaterThan(before);
  });

  it("scrolls the content as its thumb is dragged", async () => {
    const { page } = await open("/scroll-area", scheme);
    const demo = page.locator("#demo");
    const viewport = demo.getByRole("region", { name: "Release notes" });

    await viewport.hover();

    const box = await thumb(demo, "vertical").boundingBox();
    const x = (box?.x ?? 0) + (box?.width ?? 0) / 2;
    const y = (box?.y ?? 0) + (box?.height ?? 0) / 2;

    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + 40, { steps: 4 });
    await page.mouse.up();

    await expect.poll(async () => (await scrolled(viewport)).top).toBeGreaterThan(40);
    expect((await scrolled(viewport)).left).toBe(0);
  });

  it("takes focus from the keyboard, which then scrolls it both ways", async () => {
    const { page } = await open("/scroll-area", scheme);
    const viewport = page.locator("#both").getByRole("region", { name: "Request log" });

    await tabInto(page, "#both");
    expect(await isFocused(viewport)).toBe(true);

    await page.keyboard.press("End");
    await expect.poll(async () => (await scrolled(viewport)).top).toBeGreaterThan(0);
    await page.keyboard.press("ArrowRight");
    await expect.poll(async () => (await scrolled(viewport)).left).toBeGreaterThan(0);
  });
});
