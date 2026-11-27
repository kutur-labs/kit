import type { Locator } from "playwright";

import { describe, expect, it } from "vitest";

import { isFocused, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

// A day's button, by the date its name spells out.
const day = (canvas: Locator, name: string) => canvas.getByRole("button", { name, exact: true });

const selected = (canvas: Locator) =>
  canvas.locator('[role="gridcell"][aria-selected="true"]').allTextContents();

describe.each(schemes)("Calendar in the $colorScheme scheme", (scheme) => {
  it("picks the day that is pressed and says which", async () => {
    const { page } = await open("/calendar", scheme);
    const demo = page.locator("#demo");

    expect(await selected(demo)).toEqual(["13"]);
    expect(await demo.locator("p").textContent()).toBe("Selected 13 November 2026.");

    await day(demo, "Friday, 20 November 2026").click();

    await expect.poll(() => demo.locator("p").textContent()).toBe("Selected 20 November 2026.");
    expect(await selected(demo)).toEqual(["20"]);
    // The calendar under it keeps its own date.
    expect(await page.locator("#limits p").textContent()).toBe("No visit booked.");
  });

  it("shows the next month and the one before with the arrows, and keeps the date", async () => {
    const { page } = await open("/calendar", scheme);
    const demo = page.locator("#demo");
    const heading = demo.getByRole("heading");

    expect(await heading.textContent()).toBe("November 2026");
    await demo.getByRole("button", { name: "Next month" }).click();
    await expect.poll(() => heading.textContent()).toBe("December 2026");
    // The 13th of November is not in December's grid.
    expect(await selected(demo)).toEqual([]);

    await demo.getByRole("button", { name: "Previous month" }).click();
    await expect.poll(() => heading.textContent()).toBe("November 2026");
    expect(await selected(demo)).toEqual(["13"]);
  });

  // @effect/ui-kit moves focus in a command, a moment after the key, so each check waits for it.
  it("moves between the days with the arrow keys and picks with Enter", async () => {
    const { page } = await open("/calendar", scheme);
    const demo = page.locator("#demo");

    await day(demo, "Friday, 13 November 2026").focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => isFocused(day(demo, "Saturday, 14 November 2026"))).toBe(true);
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => isFocused(day(demo, "Saturday, 21 November 2026"))).toBe(true);
    // Focus alone picks nothing.
    expect(await selected(demo)).toEqual(["13"]);

    await page.keyboard.press("Enter");
    await expect.poll(() => demo.locator("p").textContent()).toBe("Selected 21 November 2026.");
  });

  it("takes no press on a closed day or one before min, and stops the arrow at min's month", async () => {
    const { page } = await open("/calendar", scheme);
    const limits = page.locator("#limits");

    // Before min, the day is disabled as a button is. A Sunday is closed: it keeps its place for
    // the arrow keys, so it is marked disabled for a screen reader only, and the theme takes the
    // pointer from it, so the click is sent to the button itself.
    expect(await day(limits, "Friday, 6 November 2026").isDisabled()).toBe(true);
    expect(await day(limits, "Sunday, 15 November 2026").getAttribute("aria-disabled")).toBe(
      "true",
    );
    await day(limits, "Sunday, 15 November 2026").dispatchEvent("click");
    await day(limits, "Monday, 16 November 2026").click();

    // The Monday's press came after the Sunday's, which picked nothing.
    await expect.poll(() => limits.locator("p").textContent()).toBe("Visit on 16 November 2026.");
    expect(await selected(limits)).toEqual(["16"]);

    expect(await limits.getByRole("button", { name: "Previous month" }).isDisabled()).toBe(true);
    await limits.getByRole("button", { name: "Next month" }).click();
    await expect.poll(() => limits.getByRole("heading").textContent()).toBe("December 2026");
    // December is max's month.
    expect(await limits.getByRole("button", { name: "Next month" }).isDisabled()).toBe(true);
    expect(await day(limits, "Saturday, 19 December 2026").isDisabled()).toBe(true);
  });

  it("disables every day and both arrows of a disabled calendar", async () => {
    const { page } = await open("/calendar", scheme);
    const disabled = page.locator("#disabled");

    expect(await disabled.getByRole("button").count()).toBe(44);
    expect(await disabled.locator("button:not(:disabled)").count()).toBe(0);
    // It still shows its date.
    expect(await selected(disabled)).toEqual(["20"]);
  });
});
