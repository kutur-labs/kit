import type { Page } from "playwright";

import { describe, expect, it } from "vitest";

import { isFocused, openPopup, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

const input = (page: Page) => page.locator("#demo").getByRole("textbox", { name: "Due date" });

const trigger = (page: Page) =>
  page.locator("#demo").getByRole("button", { name: "Choose the due date" });

const popup = (page: Page) => page.locator("#demo").getByRole("dialog", { name: "Due date" });

const opened = (page: Page) => openPopup(trigger(page), popup(page));

const status = (page: Page) => page.locator("#demo p").textContent();

describe.each(schemes)("DatePicker in the $colorScheme scheme", (scheme) => {
  it("opens the calendar from the button, and a picked day closes it and fills the input", async () => {
    const { page } = await open("/date-picker", scheme);

    expect(await popup(page).isVisible()).toBe(false);
    expect(await status(page)).toBe("No due date.");

    const calendar = await opened(page);

    expect(await trigger(page).getAttribute("aria-expanded")).toBe("true");
    await calendar.getByRole("button", { name: "Friday, 20 November 2026" }).click();

    await expect.poll(() => status(page)).toBe("Due 20 November 2026.");
    await popup(page).waitFor({ state: "hidden" });
    expect(await input(page).inputValue()).toBe("20/11/2026");
  });

  it("takes a date typed into the input, and opens the calendar on its month", async () => {
    const { page } = await open("/date-picker", scheme);

    await input(page).fill("24/12/2026");
    await input(page).press("Enter");
    await expect.poll(() => status(page)).toBe("Due 24 December 2026.");

    const calendar = await opened(page);

    expect(await calendar.getByRole("heading").textContent()).toBe("December 2026");
    expect(await calendar.locator('[role="gridcell"][aria-selected="true"]').textContent()).toBe(
      "24",
    );
  });

  it("offers no day before today", async () => {
    const { page } = await open("/date-picker", scheme);
    const calendar = await opened(page);

    expect(
      await calendar.getByRole("button", { name: "Saturday, 7 November 2026" }).isDisabled(),
    ).toBe(true);
    expect(
      await calendar.getByRole("button", { name: "Sunday, 8 November 2026" }).isDisabled(),
    ).toBe(false);
    expect(await calendar.getByRole("button", { name: "Previous month" }).isDisabled()).toBe(true);
  });

  it("closes with Escape and with a press outside, and picks nothing", async () => {
    const { page } = await open("/date-picker", scheme);

    await opened(page);
    await page.keyboard.press("Escape");
    await popup(page).waitFor({ state: "hidden" });
    expect(await isFocused(trigger(page))).toBe(true);

    await opened(page);
    await page.locator("h1").click();
    await popup(page).waitFor({ state: "hidden" });

    expect(await status(page)).toBe("No due date.");
  });

  it("disables the input and the button of a disabled picker", async () => {
    const { page } = await open("/date-picker", scheme);
    const disabled = page.locator("#disabled");

    expect(await disabled.getByRole("textbox", { name: "Shipped" }).isDisabled()).toBe(true);
    expect(await disabled.getByRole("textbox", { name: "Shipped" }).inputValue()).toBe(
      "02/11/2026",
    );
    expect(
      await disabled.getByRole("button", { name: "Choose the shipping date" }).isDisabled(),
    ).toBe(true);
  });
});
