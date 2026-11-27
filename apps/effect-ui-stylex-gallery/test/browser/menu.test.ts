import type { Locator, Page } from "playwright";

import { describe, expect, it } from "vitest";

import { isFocused, openPopup, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

const actions = (page: Page) => page.locator("#demo").getByRole("button", { name: "Actions" });

// The menu's own popup: the submenu's is nested in it.
const menuOf = (page: Page) => page.locator("#demo [data-menu-popup]:not([data-nested])");

const opened = (page: Page) => openPopup(actions(page), menuOf(page));

// A menu has left: @effect/ui-kit keeps it in the page, in a popover that no longer shows.
const closed = (page: Page, canvas = "#demo") =>
  expect
    .poll(() =>
      page
        .locator(`${canvas} [popover]`)
        .first()
        .evaluate((positioner) => positioner.matches(":popover-open")),
    )
    .toBe(false);

const status = (page: Page) => page.locator("#demo p").textContent();

// The highlighted items that have focus too. @effect/ui-kit moves focus to the highlighted item
// in a command, a moment after the key, and the next key goes where focus is.
const highlighted = (menu: Locator) =>
  menu
    .locator("[data-highlighted]")
    .evaluateAll((items) =>
      items.flatMap((item) => (item === document.activeElement ? [item.textContent ?? ""] : [])),
    );

describe.each(schemes)("Menu in the $colorScheme scheme", (scheme) => {
  it("opens under its button's start, and reports the action pressed", async () => {
    const { page } = await open("/menu", scheme);

    expect(await status(page)).toBe("No action chosen yet.");
    expect(await actions(page).getAttribute("aria-expanded")).toBe("false");

    const menu = await opened(page);
    const [button, popup] = await Promise.all([actions(page).boundingBox(), menu.boundingBox()]);

    expect(await actions(page).getAttribute("aria-expanded")).toBe("true");
    // `align: "start"` and a `sideOffset` of 4.
    expect(popup?.x).toBeCloseTo(button?.x ?? 0, 0);
    expect(popup?.y).toBeCloseTo((button?.y ?? 0) + (button?.height ?? 0) + 4, 0);
    expect(
      await menu.getByRole("group", { name: "Document" }).getByRole("menuitem").allTextContents(),
    ).toEqual(["Rename", "Duplicate", "Print"]);

    await menu.getByRole("menuitem", { name: "Duplicate" }).click();
    await closed(page);

    expect(await status(page)).toBe("Chose Duplicate.");
    await expect.poll(() => isFocused(actions(page))).toBe(true);
  });

  it("moves with the arrow keys and by a typed letter, picks with Enter and closes with Escape", async () => {
    const { page } = await open("/menu", scheme);
    const menu = menuOf(page);

    await actions(page).focus();
    await page.keyboard.press("Enter");
    await expect.poll(() => highlighted(menu)).toEqual(["Rename"]);
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => highlighted(menu)).toEqual(["Duplicate"]);
    // The last item wraps to the first.
    await page.keyboard.press("End");
    await expect.poll(() => highlighted(menu)).toEqual(["Delete"]);
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => highlighted(menu)).toEqual(["Rename"]);
    await page.keyboard.press("d");
    await expect.poll(() => highlighted(menu)).toEqual(["Duplicate"]);

    await page.keyboard.press("Escape");
    await closed(page);
    expect(await status(page)).toBe("No action chosen yet.");
    await expect.poll(() => isFocused(actions(page))).toBe(true);

    await page.keyboard.press("Enter");
    await expect.poll(() => highlighted(menu)).toEqual(["Rename"]);
    await page.keyboard.press("Enter");
    await closed(page);
    expect(await status(page)).toBe("Chose Rename.");
  });

  it("highlights the disabled action and picks it with neither Enter nor a press", async () => {
    const { page } = await open("/menu", scheme);
    const menu = await opened(page);
    const print = menu.getByRole("menuitem", { name: "Print" });

    expect(await print.getAttribute("aria-disabled")).toBe("true");

    await menu.getByRole("menuitem", { name: "Duplicate" }).hover();
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => highlighted(menu)).toEqual(["Print"]);
    await page.keyboard.press("Enter");
    // The theme may take the pointer from a disabled item, so the click is sent to it.
    await print.dispatchEvent("click");
    // The menu answers the next key, so it has had its turn with both.
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => highlighted(menu)).toEqual(["Show word count"]);

    expect(await status(page)).toBe("No action chosen yet.");
    expect(await actions(page).getAttribute("aria-expanded")).toBe("true");
  });

  it("ticks its checkbox item and moves its radio, staying open for both", async () => {
    const { page } = await open("/menu", scheme);
    const menu = await opened(page);
    const wordCount = menu.getByRole("menuitemcheckbox", { name: "Show word count" });

    const sort = (name: string) =>
      menu.getByRole("group", { name: "Sort" }).getByRole("menuitemradio", { name });

    expect(await wordCount.getAttribute("aria-checked")).toBe("true");
    await wordCount.click();
    await expect.poll(() => wordCount.getAttribute("aria-checked")).toBe("false");
    // The tick leaves with the check.
    expect(await wordCount.locator("svg").count()).toBe(0);
    await wordCount.click();
    await expect.poll(() => wordCount.getAttribute("aria-checked")).toBe("true");
    expect(await wordCount.locator("svg").count()).toBe(1);

    expect(await sort("Sort by name").getAttribute("aria-checked")).toBe("true");
    await sort("Sort by date").click();
    await expect.poll(() => sort("Sort by date").getAttribute("aria-checked")).toBe("true");
    expect(await sort("Sort by name").getAttribute("aria-checked")).toBe("false");

    expect(await status(page)).toBe("Chose Sort by date.");
    expect(await actions(page).getAttribute("aria-expanded")).toBe("true");
  });

  it("opens its submenu beside the item under the pointer, and closes whole after a pick", async () => {
    const { page } = await open("/menu", scheme);
    const menu = await opened(page);
    const share = menu.getByRole("menuitem", { name: "Share" });
    const submenu = page.locator("#demo [data-menu-popup][data-nested]");

    expect(await share.getAttribute("aria-expanded")).toBe("false");
    await share.hover();
    await expect.poll(() => share.getAttribute("aria-expanded")).toBe("true");
    await submenu.and(page.locator("[data-open]")).waitFor();

    const [item, popup] = await Promise.all([share.boundingBox(), submenu.boundingBox()]);

    expect(popup?.x).toBeGreaterThanOrEqual((item?.x ?? 0) + (item?.width ?? 0) - 1);

    await submenu.getByRole("menuitem", { name: "Copy link" }).click();
    await closed(page);
    expect(await status(page)).toBe("Chose Copy link.");
  });

  it("opens its submenu with ArrowRight on its first item, and closes it alone with ArrowLeft", async () => {
    const { page } = await open("/menu", scheme);
    const menu = menuOf(page);
    const share = menu.getByRole("menuitem", { name: "Share" });
    const submenu = page.locator("#demo [data-menu-popup][data-nested]");

    await actions(page).focus();
    await page.keyboard.press("Enter");
    await expect.poll(() => highlighted(menu)).toEqual(["Rename"]);
    await page.keyboard.press("End");
    await expect.poll(() => highlighted(menu)).toEqual(["Delete"]);
    await page.keyboard.press("ArrowUp");
    await expect.poll(() => isFocused(share)).toBe(true);
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => highlighted(submenu)).toEqual(["Email"]);
    expect(await share.getAttribute("aria-expanded")).toBe("true");

    await page.keyboard.press("ArrowLeft");
    await expect.poll(() => share.getAttribute("aria-expanded")).toBe("false");
    await expect.poll(() => isFocused(share)).toBe(true);
    expect(await actions(page).getAttribute("aria-expanded")).toBe("true");
  });

  it("shows the commands that match its filter, says when none does, and empties it with the button", async () => {
    const { page } = await open("/menu", scheme);
    const canvas = page.locator("#filter");
    const trigger = canvas.getByRole("button", { name: "Commands" });
    const popup = await openPopup(trigger, canvas.locator("[data-menu-popup]"));
    const input = popup.getByRole("searchbox", { name: "Filter commands" });
    const shown = () => popup.getByRole("menuitem").allTextContents();

    await expect.poll(() => isFocused(input)).toBe(true);
    expect(await shown()).toEqual(["Open file", "Save", "Save as", "Close tab"]);
    // The button that empties the filter is for a pointer, and hidden from role queries.
    expect(await popup.locator("button").count()).toBe(0);

    await page.keyboard.type("sav");
    await expect.poll(shown).toEqual(["Save", "Save as"]);

    await page.keyboard.type("zz");
    await expect.poll(shown).toEqual([]);
    expect(await popup.getByText("No command matches.").isVisible()).toBe(true);

    await popup.locator("button").click();
    await expect.poll(shown).toEqual(["Open file", "Save", "Save as", "Close tab"]);
    expect(await input.inputValue()).toBe("");

    // Focus stays in the input while the arrow keys move through the list.
    await page.keyboard.type("as");
    await expect.poll(shown).toEqual(["Save as"]);
    await page.keyboard.press("ArrowDown");
    await expect
      .poll(() => popup.locator("[role=menuitem][data-highlighted]").allTextContents())
      .toEqual(["Save as"]);
    expect(await isFocused(input)).toBe(true);
    await page.keyboard.press("Enter");
    await closed(page, "#filter");

    expect(await status(page)).toBe("Chose Save as.");
  });

  it("opens the context menu where the pointer is, and reports the action pressed", async () => {
    const { page } = await open("/menu", scheme);
    const area = page.locator("#context [data-menu-context]");
    const popup = page.locator("#context [data-menu-popup]");

    // A click of the main button opens nothing.
    await area.click();
    await area.click({ button: "right", position: { x: 20, y: 10 } });
    await popup.and(page.locator("[data-open]")).waitFor();

    const around = await area.boundingBox();

    // From the pointer, where the area's own corner is `around`: @effect/ui-kit places the popup
    // a moment after it shows.
    const fromPointer = async () => {
      const menu = await popup.boundingBox();

      return Math.max(
        Math.abs((menu?.x ?? 0) - ((around?.x ?? 0) + 20)),
        Math.abs((menu?.y ?? 0) - ((around?.y ?? 0) + 10)),
      );
    };

    await expect.poll(fromPointer).toBeLessThan(8);
    expect(await popup.getByRole("menuitem").allTextContents()).toEqual([
      "Rename",
      "Move to",
      "Delete",
    ]);

    await popup.getByRole("menuitem", { name: "Move to" }).click();
    await closed(page, "#context");
    expect(await status(page)).toBe("Chose Move to.");
  });
});
