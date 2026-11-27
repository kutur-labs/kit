import type { Locator } from "playwright";

import { describe, expect, it } from "vitest";

import { isFocused, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

// A day of the month a calendar shows, by the name @effect/ui-kit gives its button.
const day = (canvas: Locator, date: string) => canvas.getByRole("button", { name: date });

// The days a calendar announces as selected, as the numbers they show.
const selected = (canvas: Locator) =>
  canvas.getByRole("gridcell", { selected: true }).allTextContents();

describe.each(schemes)("RangeCalendar in the $colorScheme scheme", (scheme) => {
  it("shows its range, and picks another with two presses", async () => {
    const { page } = await open("/range-calendar", scheme);
    const demo = page.locator("#demo");
    const status = demo.locator("output");

    expect(await status.textContent()).toBe("8 nights, 10 November to 18 November");
    expect(await selected(demo)).toEqual(["10", "11", "12", "13", "14", "15", "16", "17", "18"]);

    await day(demo, "Tuesday, 3 November 2026").click();
    // The first press picks nothing yet.
    expect(await status.textContent()).toBe("8 nights, 10 November to 18 November");
    await day(demo, "Friday, 6 November 2026").click();

    await expect.poll(() => status.textContent()).toBe("3 nights, 3 November to 6 November");
    expect(await selected(demo)).toEqual(["3", "4", "5", "6"]);
  });

  it("reads a range picked backwards in order, and a day pressed twice as a range of one day", async () => {
    const { page } = await open("/range-calendar", scheme);
    const demo = page.locator("#demo");
    const status = demo.locator("output");

    await day(demo, "Friday, 20 November 2026").click();
    await day(demo, "Thursday, 12 November 2026").click();
    await expect.poll(() => status.textContent()).toBe("8 nights, 12 November to 20 November");

    await day(demo, "Monday, 23 November 2026").click();
    await day(demo, "Monday, 23 November 2026").click();
    await expect.poll(() => status.textContent()).toBe("A day visit on 23 November");
  });

  it("turns to the next month, where a range may end", async () => {
    const { page } = await open("/range-calendar", scheme);
    const demo = page.locator("#demo");

    await day(demo, "Saturday, 28 November 2026").click();
    await demo.getByRole("button", { name: "Next month" }).click();
    await expect.poll(() => demo.getByRole("heading").textContent()).toBe("December 2026");
    // The grid is named by the month it shows.
    expect(await demo.getByRole("grid", { name: "December 2026" }).count()).toBe(1);

    await day(demo, "Wednesday, 2 December 2026").click();
    await expect
      .poll(() => demo.locator("output").textContent())
      .toBe("4 nights, 28 November to 2 December");

    await demo.getByRole("button", { name: "Previous month" }).click();
    await expect.poll(() => demo.getByRole("heading").textContent()).toBe("November 2026");
    // The other calendars kept their month.
    expect(await page.locator("#bounded").getByRole("heading").textContent()).toBe("November 2026");
  });

  // @effect/ui-kit moves focus in a command, a moment after the key, so each check waits for it.
  it("picks from the keyboard: the arrow keys move between the days, Enter presses one", async () => {
    const { page } = await open("/range-calendar", scheme);
    const demo = page.locator("#demo");

    await day(demo, "Tuesday, 10 November 2026").focus();
    await page.keyboard.press("ArrowLeft");
    await expect.poll(() => isFocused(day(demo, "Monday, 9 November 2026"))).toBe(true);
    await page.keyboard.press("Enter");
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => isFocused(day(demo, "Monday, 16 November 2026"))).toBe(true);
    await page.keyboard.press("Enter");

    await expect
      .poll(() => demo.locator("output").textContent())
      .toBe("7 nights, 9 November to 16 November");
  });

  it("takes no press before min, and stops the arrow at min's month", async () => {
    const { page } = await open("/range-calendar", scheme);
    const bounded = page.locator("#bounded");
    const status = bounded.locator("output");

    expect(await day(bounded, "Wednesday, 25 November 2026").isDisabled()).toBe(true);
    expect(await bounded.getByRole("button", { name: "Previous month" }).isDisabled()).toBe(true);
    // A disabled button takes no click, so the event is sent to it as a script would.
    await day(bounded, "Wednesday, 25 November 2026").dispatchEvent("click");
    await day(bounded, "Friday, 27 November 2026").click();
    await day(bounded, "Monday, 30 November 2026").click();

    // Had the day before min started the range, it would be five nights long.
    await expect.poll(() => status.textContent()).toBe("3 nights, 27 November to 30 November");
  });

  it("shows a read-only calendar's range and months, and picks nothing in it", async () => {
    const { page } = await open("/range-calendar", scheme);
    const readOnly = page.locator("#read-only");

    expect(await selected(readOnly)).toEqual(["27", "28", "29"]);
    await day(readOnly, "Tuesday, 3 November 2026").click();
    await day(readOnly, "Friday, 6 November 2026").click();
    await readOnly.getByRole("button", { name: "Next month" }).click();
    await expect.poll(() => readOnly.getByRole("heading").textContent()).toBe("December 2026");

    expect(await readOnly.locator("output").textContent()).toBe(
      "2 nights, 27 November to 29 November",
    );
    expect(await selected(readOnly)).toEqual([]);
  });
});
