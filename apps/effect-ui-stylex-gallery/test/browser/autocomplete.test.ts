import type { Locator, Page } from "playwright";

import { describe, expect, it } from "vitest";

import { isFocused, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

const tag = (page: Page) => page.locator("#demo").getByRole("combobox", { name: "Tag" });

const options = (canvas: Locator) => canvas.getByRole("option").allTextContents();

const highlighted = (canvas: Locator) =>
  canvas.locator("[role=option][data-highlighted]").allTextContents();

// The line under the list that counts the suggestions: the second of the popup's two statuses.
const count = (canvas: Locator) => canvas.locator("[role=listbox] ~ [role=status]").textContent();

describe.each(schemes)("Autocomplete in the $colorScheme scheme", (scheme) => {
  it("stays closed on a press, and suggests the tags that match once text is typed", async () => {
    const { page } = await open("/autocomplete", scheme);
    const demo = page.locator("#demo");

    await tag(page).click();
    await page.keyboard.type("pr");
    await expect.poll(() => options(demo)).toEqual(["prose", "prize", "print"]);

    expect(await tag(page).getAttribute("aria-expanded")).toBe("true");
    expect(await count(demo)).toBe("3 of 6 tags");
    // The text is the value, matched or not.
    expect(await demo.locator("p").textContent()).toBe("Tagged “pr”");

    await page.keyboard.press("Escape");
    await expect.poll(() => tag(page).getAttribute("aria-expanded")).toBe("false");
    expect(await tag(page).inputValue()).toBe("pr");

    // A press alone opens nothing: the popup waits for text.
    await tag(page).click();
    await page.keyboard.type("o");
    await expect.poll(() => options(demo)).toEqual(["prose"]);
  });

  it("fills in the suggestion picked with the arrow keys and Enter, and keeps focus", async () => {
    const { page } = await open("/autocomplete", scheme);
    const demo = page.locator("#demo");

    await tag(page).click();
    await page.keyboard.type("pr");
    await expect.poll(() => options(demo)).toEqual(["prose", "prize", "print"]);
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => highlighted(demo)).toEqual(["prose"]);
    await page.keyboard.press("Enter");

    await expect.poll(() => tag(page).inputValue()).toBe("prose");
    await expect.poll(() => tag(page).getAttribute("aria-expanded")).toBe("false");
    expect(await demo.locator("p").textContent()).toBe("Tagged “prose”");
    expect(await isFocused(tag(page))).toBe(true);
  });

  it("fills in nothing for the disabled suggestion, with Enter or a press", async () => {
    const { page } = await open("/autocomplete", scheme);
    const demo = page.locator("#demo");
    const prize = demo.getByRole("option", { name: "prize" });

    await tag(page).click();
    await page.keyboard.type("pri");
    await expect.poll(() => options(demo)).toEqual(["prize", "print"]);
    expect(await prize.getAttribute("aria-disabled")).toBe("true");

    await page.keyboard.press("ArrowDown");
    await expect.poll(() => highlighted(demo)).toEqual(["prize"]);
    await page.keyboard.press("Enter");
    // The theme may take the pointer from a disabled option, so the click is sent to it.
    await prize.dispatchEvent("click");
    // The list answers the next key, so it has had its turn with both.
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => highlighted(demo)).toEqual(["print"]);

    expect(await tag(page).inputValue()).toBe("pri");
  });

  it("says when no tag matches, and empties the input with the clear button", async () => {
    const { page } = await open("/autocomplete", scheme);
    const demo = page.locator("#demo");

    // Nothing is typed, so there is nothing to clear.
    expect(await demo.getByRole("button", { name: "Clear tag" }).count()).toBe(0);

    await tag(page).click();
    await page.keyboard.type("zebra");
    await expect.poll(() => options(demo)).toEqual([]);
    expect(await demo.getByText("No tag matches. Yours will be new.").isVisible()).toBe(true);
    expect(await count(demo)).toBe("");

    await demo.getByRole("button", { name: "Clear tag" }).click();
    await expect.poll(() => tag(page).inputValue()).toBe("");
    expect(await demo.locator("p").textContent()).toBe("No tag yet");
    await expect.poll(() => isFocused(tag(page))).toBe(true);
  });

  it("opens the whole list from the trigger, turns its chevron over, and fills in the tag pressed", async () => {
    const { page } = await open("/autocomplete", scheme);
    const canvas = page.locator("#trigger");
    const input = canvas.getByRole("combobox", { name: "Shelf tag" });
    const button = canvas.getByRole("button", { name: "Show tags" });
    // The icon part is the span around the chevron.
    const turn = () => button.locator("span").evaluate((icon) => getComputedStyle(icon).rotate);

    expect(await turn()).toBe("none");
    await button.click();
    await expect.poll(() => options(canvas)).toHaveLength(6);
    await expect.poll(turn).toBe("180deg");

    await canvas.getByRole("option", { name: "draft" }).click();
    await expect.poll(() => input.inputValue()).toBe("draft");
    await expect.poll(() => input.getAttribute("aria-expanded")).toBe("false");
    // The other autocomplete kept its own text.
    expect(await tag(page).inputValue()).toBe("");
  });

  it("opens no list while disabled", async () => {
    const { page } = await open("/autocomplete", scheme);
    const disabled = page.locator("#disabled");
    // By its tag: an open list can hide the rest of the page from role queries.
    const input = disabled.locator("input");

    expect(await disabled.getByRole("combobox", { name: "Tag, archived" }).inputValue()).toBe(
      "poem",
    );
    expect(await input.isDisabled()).toBe(true);
    expect(await disabled.getByRole("button", { name: "Show tags" }).isDisabled()).toBe(true);

    await disabled.getByRole("button", { name: "Show tags" }).click({ force: true });
    // An enabled autocomplete answers the same press at once.
    await page.locator("#trigger").getByRole("button", { name: "Show tags" }).click();
    await expect.poll(() => options(page.locator("#trigger"))).toHaveLength(6);

    expect(await input.getAttribute("aria-expanded")).toBe("false");
  });
});
