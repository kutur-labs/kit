import type { Locator } from "playwright";

import { describe, expect, it } from "vitest";

import { computed, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

// What a screen reader hears of a meter: its place in the range, and the text for it.
const read = async (meter: Locator) => ({
  now: await meter.getAttribute("aria-valuenow"),
  max: await meter.getAttribute("aria-valuemax"),
  text: await meter.getAttribute("aria-valuetext"),
});

// The track, and the fill inside it.
const track = (meter: Locator) => meter.locator("div:has(> div)");

// The fill's share of its track.
const filled = async (meter: Locator) => {
  const [whole, fill] = await Promise.all([
    track(meter).boundingBox(),
    track(meter).locator("div").boundingBox(),
  ]);

  return (fill?.width ?? 0) / (whole?.width ?? 1);
};

describe.each(schemes)("Meter in the $colorScheme scheme", (scheme) => {
  it("reads the storage in use, and follows it up and down within the range", async () => {
    const { page } = await open("/meter", scheme);
    const demo = page.locator("#demo");
    const storage = demo.getByRole("meter", { name: "Storage" });
    const use = demo.getByRole("button", { name: "Use 2 GB" });

    expect(await read(storage)).toEqual({ now: "4", max: "10", text: "4 of 10 GB" });
    expect(await storage.getByText("4 of 10 GB").isVisible()).toBe(true);
    expect(await filled(storage)).toBeCloseTo(0.4, 2);

    await use.click();
    await expect.poll(() => read(storage)).toEqual({ now: "6", max: "10", text: "6 of 10 GB" });
    // The fill moves over motion.slow.
    await expect.poll(() => filled(storage)).toBeCloseTo(0.6, 2);

    // Full after two more: a third press changes nothing.
    await use.click();
    await use.click();
    await use.click();
    await demo.getByRole("button", { name: "Free 2 GB" }).click();
    await expect.poll(() => read(storage)).toEqual({ now: "8", max: "10", text: "8 of 10 GB" });
  });

  it("reads a meter without a text of its own as a percentage", async () => {
    const { page } = await open("/meter", scheme);
    const battery = page.locator("#demo").getByRole("meter", { name: "Battery" });

    expect(await read(battery)).toEqual({ now: "15", max: "100", text: "15%" });
    expect(await battery.getByText("15%").isVisible()).toBe(true);
  });

  it("draws the restyled meter's fill in another color than the theme's", async () => {
    const { page } = await open("/meter", scheme);
    const backups = page.locator("#critical").getByRole("meter", { name: "Backups" });
    const storage = page.locator("#demo").getByRole("meter", { name: "Storage" });
    const fill = (meter: Locator) => computed(track(meter).locator("div"), "background-color");

    expect(await fill(backups)).not.toBe(await fill(storage));
    // The layer changes the fill alone: the track under it is the theme's.
    expect(await computed(track(backups), "background-color")).toBe(
      await computed(track(storage), "background-color"),
    );
    expect(await filled(backups)).toBeCloseTo(0.95, 2);
  });
});
