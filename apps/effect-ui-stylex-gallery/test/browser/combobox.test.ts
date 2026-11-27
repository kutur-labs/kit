import type { Locator, Page } from "playwright";

import { describe, expect, it } from "vitest";

import { isFocused, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

const city = (page: Page) => page.locator("#demo").getByRole("combobox", { name: "City" });

const fairs = (page: Page) => page.locator("#several").getByRole("combobox", { name: "Fairs" });

const options = (canvas: Locator) => canvas.getByRole("option").allTextContents();

const selected = (canvas: Locator) =>
  canvas.getByRole("option", { selected: true }).allTextContents();

// The chips of the combobox with several values, as their labels.
const chips = (page: Page) => page.locator("#several [data-combobox-chip]").allTextContents();

describe.each(schemes)("Combobox in the $colorScheme scheme", (scheme) => {
  it("lists every city under its region on a press, and only the matches once text is typed", async () => {
    const { page } = await open("/combobox", scheme);
    const demo = page.locator("#demo");

    expect(await city(page).getAttribute("aria-expanded")).toBe("false");
    await city(page).click();
    await expect.poll(() => city(page).getAttribute("aria-expanded")).toBe("true");

    expect(
      await demo
        .getByRole("listbox")
        .getByRole("group")
        .evaluateAll((groups) =>
          groups.map((group) => [
            document.getElementById(group.getAttribute("aria-labelledby") ?? "")?.textContent,
            Array.from(group.querySelectorAll("[role=option]"), (option) => option.textContent),
          ]),
        ),
    ).toEqual([
      ["North", ["Gdańsk", "Szczecin"]],
      ["Centre", ["Poznań", "Warszawa"]],
      ["South", ["Kraków", "Wrocław"]],
    ]);

    await page.keyboard.type("w");
    await expect.poll(() => options(demo)).toEqual(["Warszawa", "Kraków", "Wrocław"]);
    await page.keyboard.type("zzz");
    await expect.poll(() => options(demo)).toEqual([]);
    expect(await demo.getByText("Nothing matches.").isVisible()).toBe(true);
  });

  it("picks the highlighted match with Enter, shows it in the input and under it, and keeps focus", async () => {
    const { page } = await open("/combobox", scheme);
    const demo = page.locator("#demo");

    await city(page).click();
    await page.keyboard.type("kra");
    await expect.poll(() => options(demo)).toEqual(["Kraków"]);
    await page.keyboard.press("ArrowDown");
    await expect
      .poll(() => demo.locator("[role=option][data-highlighted]").allTextContents())
      .toEqual(["Kraków"]);
    await page.keyboard.press("Enter");

    await expect.poll(() => city(page).getAttribute("aria-expanded")).toBe("false");
    expect(await city(page).inputValue()).toBe("Kraków");
    expect(await demo.locator("p").textContent()).toBe("Chosen: Kraków");
    expect(await isFocused(city(page))).toBe(true);
  });

  it("opens from its button with the selection marked, and clears it with the other", async () => {
    const { page } = await open("/combobox", scheme);
    const demo = page.locator("#demo");

    // Nothing is selected, so there is nothing to clear.
    expect(await demo.getByRole("button", { name: "Clear city" }).count()).toBe(0);

    await demo.getByRole("button", { name: "Show city" }).click();
    await demo.getByRole("option", { name: "Poznań" }).click();
    await expect.poll(() => city(page).inputValue()).toBe("Poznań");

    await demo.getByRole("button", { name: "Show city" }).click();
    await expect.poll(() => selected(demo)).toEqual(["Poznań"]);
    // Every city again: the text of a selection filters nothing.
    expect(await options(demo)).toHaveLength(6);
    await page.keyboard.press("Escape");
    await expect.poll(() => city(page).getAttribute("aria-expanded")).toBe("false");
    expect(await city(page).inputValue()).toBe("Poznań");

    await demo.getByRole("button", { name: "Clear city" }).click();
    await expect.poll(() => city(page).inputValue()).toBe("");
    expect(await demo.locator("p").textContent()).toBe("No city chosen");
  });

  it("adds each fair picked as a chip, stays open, and keeps focus in the input", async () => {
    const { page } = await open("/combobox", scheme);
    const several = page.locator("#several");

    expect(await chips(page)).toEqual(["Poetry"]);

    await fairs(page).click();
    await several.getByRole("option", { name: "Comics" }).click();
    await expect.poll(() => chips(page)).toEqual(["Poetry", "Comics"]);
    expect(await selected(several)).toEqual(["Comics", "Poetry"]);
    expect(await fairs(page).getAttribute("aria-expanded")).toBe("true");
    // The input is the element it was, as the demo keys it and the chips.
    expect(await isFocused(fairs(page))).toBe(true);

    // A second press on a selected option takes its chip away.
    await several.getByRole("option", { name: "Poetry" }).click();
    await expect.poll(() => chips(page)).toEqual(["Comics"]);
  });

  it("removes a chip with its button and the last one with Backspace, and takes no press on the disabled fair", async () => {
    const { page } = await open("/combobox", scheme);
    const several = page.locator("#several");

    await fairs(page).click();
    await several.getByRole("option", { name: "Prints" }).click();
    await expect.poll(() => chips(page)).toEqual(["Poetry", "Prints"]);

    const zines = several.getByRole("option", { name: "Zines" });

    expect(await zines.getAttribute("aria-disabled")).toBe("true");
    // The theme may take the pointer from a disabled option, so the click is sent to it.
    await zines.dispatchEvent("click");

    await several.getByRole("button", { name: "Remove Poetry" }).click();
    await expect.poll(() => chips(page)).toEqual(["Prints"]);
    await expect.poll(() => isFocused(fairs(page))).toBe(true);
    await page.keyboard.press("Backspace");
    await expect.poll(() => chips(page)).toEqual([]);
    expect(await isFocused(fairs(page))).toBe(true);
  });

  it("opens no list while disabled", async () => {
    const { page } = await open("/combobox", scheme);
    const disabled = page.locator("#disabled");
    // By its tag: an open list can hide the rest of the page from role queries.
    const input = disabled.locator("input");

    expect(
      await disabled.getByRole("combobox", { name: "City, set by your plan" }).inputValue(),
    ).toBe("Poznań");
    expect(await input.isDisabled()).toBe(true);
    expect(await disabled.getByRole("button", { name: /^Show/ }).isDisabled()).toBe(true);

    await input.click({ force: true });
    await disabled.getByRole("button", { name: /^Show/ }).click({ force: true });
    // An enabled combobox answers the same press at once.
    await city(page).click();
    await expect.poll(() => page.locator("#demo input").getAttribute("aria-expanded")).toBe("true");

    expect(await input.getAttribute("aria-expanded")).toBe("false");
  });
});
