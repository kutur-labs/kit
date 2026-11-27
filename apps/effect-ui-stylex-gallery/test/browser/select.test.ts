import type { Locator, Page } from "playwright";

import { describe, expect, it } from "vitest";

import { isFocused, openPopup, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

const language = (page: Page) => page.locator("#demo").getByRole("combobox", { name: "Language" });

const edition = (page: Page) => page.locator("#size").getByRole("combobox", { name: "Edition" });

const listIn = (page: Page, canvas: string) => page.locator(canvas).getByRole("listbox");

// The popup has left: @effect/ui-kit keeps it in the page, in a popover that no longer shows.
const closed = (page: Page, canvas: string) =>
  expect
    .poll(() =>
      page
        .locator(`${canvas} [popover]`)
        .evaluate((positioner) => positioner.matches(":popover-open")),
    )
    .toBe(false);

// The highlighted options that have focus too. @effect/ui-kit moves focus to the highlighted
// option in a command, a moment after the key, and the next key goes where focus is.
const highlighted = (list: Locator) =>
  list
    .locator("[role=option][data-highlighted]")
    .evaluateAll((options) =>
      options.flatMap((option) =>
        option === document.activeElement ? [option.textContent ?? ""] : [],
      ),
    );

describe.each(schemes)("Select in the $colorScheme scheme", (scheme) => {
  it("lists the languages by region over its trigger, the selected one over the trigger's text", async () => {
    const { page } = await open("/select", scheme);
    const trigger = language(page);

    expect(await trigger.textContent()).toBe("Polish");
    expect(await trigger.getAttribute("aria-expanded")).toBe("false");

    const list = await openPopup(trigger, listIn(page, "#demo"));

    expect(await trigger.getAttribute("aria-expanded")).toBe("true");
    expect(
      await list
        .getByRole("group")
        .evaluateAll((groups) =>
          groups.map((group) => [
            document.getElementById(group.getAttribute("aria-labelledby") ?? "")?.textContent,
            Array.from(group.querySelectorAll("[role=option]"), (option) => option.textContent),
          ]),
        ),
    ).toEqual([
      ["Europe", ["English", "German", "Polish", "Portuguese"]],
      ["Asia", ["Japanese", "Korean"]],
    ]);
    expect(await list.getByRole("option", { selected: true }).allTextContents()).toEqual([
      "Polish",
    ]);

    const [button, selected] = await Promise.all([
      trigger.boundingBox(),
      list.getByRole("option", { name: "Polish" }).boundingBox(),
    ]);

    expect(Math.abs((selected?.y ?? 0) - (button?.y ?? 0))).toBeLessThan(4);
  });

  it("picks the option pressed, shows it in the trigger and gives focus back", async () => {
    const { page } = await open("/select", scheme);
    const trigger = language(page);
    const list = await openPopup(trigger, listIn(page, "#demo"));

    await list.getByRole("option", { name: "Japanese" }).click();
    await closed(page, "#demo");

    expect(await trigger.textContent()).toBe("Japanese");
    await expect.poll(() => isFocused(trigger)).toBe(true);

    // The tick moved with the selection.
    const again = await openPopup(trigger, listIn(page, "#demo"));

    expect(await again.getByRole("option", { selected: true }).allTextContents()).toEqual([
      "Japanese",
    ]);
  });

  it("opens with ArrowDown on the selected option, picks with Enter and keeps its value on Escape", async () => {
    const { page } = await open("/select", scheme);
    const trigger = language(page);
    const list = listIn(page, "#demo");

    await trigger.focus();
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => highlighted(list)).toEqual(["Polish"]);
    await page.keyboard.press("ArrowUp");
    await expect.poll(() => highlighted(list)).toEqual(["German"]);
    await page.keyboard.press("Escape");
    await closed(page, "#demo");
    expect(await trigger.textContent()).toBe("Polish");

    await page.keyboard.press("ArrowDown");
    await expect.poll(() => highlighted(list)).toEqual(["Polish"]);
    await page.keyboard.press("ArrowUp");
    await expect.poll(() => highlighted(list)).toEqual(["German"]);
    await page.keyboard.press("Enter");
    await closed(page, "#demo");
    expect(await trigger.textContent()).toBe("German");
  });

  it("highlights the disabled option with the arrow keys, and picks it with neither Enter nor a press", async () => {
    const { page } = await open("/select", scheme);
    const trigger = language(page);
    const list = await openPopup(trigger, listIn(page, "#demo"));
    const portuguese = list.getByRole("option", { name: "Portuguese" });

    expect(await portuguese.getAttribute("aria-disabled")).toBe("true");

    await list.getByRole("option", { name: "Polish" }).hover();
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => highlighted(list)).toEqual(["Portuguese"]);
    await page.keyboard.press("Enter");
    // The theme may take the pointer from a disabled option, so the click is sent to it.
    await portuguese.dispatchEvent("click");
    // The list answers the next key, so it has had its turn with both.
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => highlighted(list)).toEqual(["Japanese"]);

    expect(await list.getByRole("option", { selected: true }).allTextContents()).toEqual([
      "Polish",
    ]);
    expect(await trigger.getAttribute("aria-expanded")).toBe("true");
  });

  it("shows the placeholder in a taller trigger, and opens the editions under it", async () => {
    const { page } = await open("/select", scheme);
    const trigger = edition(page);

    expect(await trigger.textContent()).toBe("Pick an edition");

    const [large, plain] = await Promise.all([trigger.boundingBox(), language(page).boundingBox()]);

    expect(large?.height).toBe(40);
    expect(plain?.height).toBe(32);

    const list = await openPopup(trigger, listIn(page, "#size"));
    const popup = await list.boundingBox();

    // `alignItemWithTrigger: false` and a `sideOffset` of 4.
    expect(popup?.y).toBeCloseTo((large?.y ?? 0) + (large?.height ?? 0) + 4, 0);

    await list.getByRole("option", { name: "Summer" }).click();
    await closed(page, "#size");
    expect(await trigger.textContent()).toBe("Summer");
    // The other select kept its own value.
    expect(await language(page).textContent()).toBe("Polish");
  });

  it("opens no list while disabled", async () => {
    const { page } = await open("/select", scheme);
    // By its tag: an open select hides the rest of the page from role queries.
    const trigger = page.locator("#disabled button");

    expect(await page.locator("#disabled").getByRole("combobox").textContent()).toBe("Spring");
    expect(await trigger.isDisabled()).toBe(true);
    await trigger.click({ force: true });
    // An enabled select answers the same press at once.
    await openPopup(edition(page), listIn(page, "#size"));

    expect(await trigger.getAttribute("aria-expanded")).toBe("false");
  });
});
