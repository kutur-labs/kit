// Tabs against the production build: what a user does on their pages.
import type { Locator } from "playwright";

import { describe, expect, it } from "vitest";

import { isFocused, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

const texts = {
  overview: "128 deploymentsThree this week, all from main.",
  analytics: "41,200 visitorsUp a tenth on the month before.",
};

// The panels a canvas shows, as their text.
const shown = (canvas: Locator) => canvas.getByRole("tabpanel").allTextContents();

const selected = (canvas: Locator) => canvas.getByRole("tab", { selected: true }).allTextContents();

describe.each(schemes)("Tabs in the $colorScheme scheme", (scheme) => {
  it("shows only the active tab's panel, after a click too", async () => {
    const { page, errors } = await open("/tabs", scheme);
    const demo = page.locator("#demo");

    expect(await shown(demo)).toEqual([texts.overview]);
    await demo.getByRole("tab", { name: "Analytics" }).click();
    await expect.poll(() => shown(demo)).toEqual([texts.analytics]);
    expect(await selected(demo)).toEqual(["Analytics"]);
    // The other lists keep their own tab.
    expect(await selected(page.locator("#line"))).toEqual(["Overview"]);
    expect(errors).toEqual([]);
  });

  // @effect/ui-kit moves focus in a command, a moment after the key, so each check waits for it.
  it("moves focus with the arrow keys, activates with Enter and never a disabled tab", async () => {
    const { page } = await open("/tabs", scheme);
    const demo = page.locator("#demo");
    const tab = (name: string) => demo.getByRole("tab", { name });

    await tab("Overview").focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => isFocused(tab("Analytics"))).toBe(true);
    expect(await selected(demo)).toEqual(["Overview"]);

    await page.keyboard.press("Enter");
    await expect.poll(() => selected(demo)).toEqual(["Analytics"]);

    // A disabled tab takes focus, so a screen reader finds it, and nothing activates it.
    await page.keyboard.press("End");
    await expect.poll(() => isFocused(tab("Billing"))).toBe(true);
    await page.keyboard.press("Enter");
    await tab("Billing").dispatchEvent("click");
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => isFocused(tab("Overview"))).toBe(true);
    expect(await selected(demo)).toEqual(["Analytics"]);
  });

  it("moves focus with Up and Down in the vertical list, and not with Right", async () => {
    const { page } = await open("/tabs", scheme);
    const vertical = page.locator("#vertical");
    const tab = (name: string) => vertical.getByRole("tab", { name });

    await tab("Overview").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => isFocused(tab("Analytics"))).toBe(true);
    await page.keyboard.press("ArrowUp");
    await expect.poll(() => isFocused(tab("Overview"))).toBe(true);
  });

  // @effect/ui-kit measures the active tab in the browser and keeps the indicator hidden until
  // then, so this also holds that its mount ran on a hydrated page.
  it("lays the indicator on the active tab, and slides it to the next", async () => {
    const { page } = await open("/tabs", scheme);

    for (const id of ["#demo", "#line", "#vertical"]) {
      const canvas = page.locator(id);
      const indicator = canvas.locator('[role="tablist"] > [role="presentation"]');

      const offset = async (name: string) => {
        const [tab, line] = await Promise.all([
          canvas.getByRole("tab", { name }).boundingBox(),
          indicator.boundingBox(),
        ]);

        // Within a pixel; `+ 0` turns a rounded -0 into 0.
        return (
          Math.round(
            id === "#vertical" ? (line?.y ?? 0) - (tab?.y ?? 0) : (line?.x ?? 0) - (tab?.x ?? 0),
          ) + 0
        );
      };

      await expect.poll(() => offset("Overview")).toBe(0);
      await canvas.getByRole("tab", { name: "Logs" }).click();
      await expect.poll(() => offset("Logs")).toBe(0);
    }
  });

  it("keeps the segmented list as tall as the input and the button beside it", async () => {
    const { page } = await open("/tabs", scheme);
    const icons = page.locator("#icons");

    const heights = await Promise.all(
      [
        icons.getByRole("tablist"),
        icons.getByRole("textbox", { name: "Search projects" }),
        icons.getByRole("button", { name: "New project" }),
      ].map(async (locator) => (await locator.boundingBox())?.height),
    );

    expect(new Set(heights).size).toBe(1);
  });
});
