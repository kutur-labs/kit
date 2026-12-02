// Toolbar against the production build: what a user does on their pages.
import type { Locator } from "playwright";

import { describe, expect, it } from "vitest";

import { computed, isFocused, schemes, tabInto, useGallery } from "./gallery.ts";

const { open } = useGallery();

// The items of a toolbar that Tab reaches: one, whichever had focus last.
const tabStops = (toolbar: Locator) =>
  toolbar
    .locator('[tabindex="0"]')
    .evaluateAll((items) => items.map((item) => item.ariaLabel ?? item.textContent));

describe.each(schemes)("Toolbar in the $colorScheme scheme", (scheme) => {
  // @effect/ui-kit moves focus in a command, a moment after the key, so each check waits for it.
  it("takes one stop in the tab order and moves between its items with the arrow keys", async () => {
    const { page, errors } = await open("/toolbar", scheme);
    const toolbar = page.locator("#demo").getByRole("toolbar", { name: "Formatting" });
    const item = (name: string) => toolbar.getByRole("button", { name, exact: true });

    expect(await tabStops(toolbar)).toEqual(["Bold"]);
    await tabInto(page);
    expect(await isFocused(item("Bold"))).toBe(true);

    await page.keyboard.press("ArrowRight");
    await expect.poll(() => isFocused(item("Align left"))).toBe(true);
    await page.keyboard.press("End");
    await expect.poll(() => isFocused(toolbar.getByRole("textbox", { name: "Find" }))).toBe(true);
    // From the start of the input's text, Left leaves it for the item before.
    await page.keyboard.press("ArrowLeft");
    await expect.poll(() => isFocused(toolbar.getByRole("link", { name: "Shortcuts" }))).toBe(true);
    await expect.poll(() => tabStops(toolbar)).toEqual(["Shortcuts"]);

    await page.keyboard.press("Home");
    await expect.poll(() => isFocused(item("Bold"))).toBe(true);
    // Up and Down belong to a vertical toolbar.
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => isFocused(item("Align left"))).toBe(true);
    expect(errors).toEqual([]);
  });

  it("formats the sample with the toggle and the group of alignments", async () => {
    const { page } = await open("/toolbar", scheme);
    const demo = page.locator("#demo");
    const sample = demo.locator("p").first();

    const pressed = () =>
      demo
        .getByRole("group", { name: "Alignment" })
        .getByRole("button", { pressed: true })
        .evaluateAll((items) => items.map((item) => item.ariaLabel));

    const weight = Number(await computed(sample, "font-weight"));

    await demo.getByRole("button", { name: "Bold" }).click();
    await expect
      .poll(async () => Number(await computed(sample, "font-weight")))
      .toBeGreaterThan(weight);

    expect(await pressed()).toEqual(["Align left"]);
    await demo.getByRole("button", { name: "Align centre" }).click();
    await expect.poll(pressed).toEqual(["Align centre"]);
    expect(await computed(sample, "text-align")).toBe("center");

    // A press on the pressed alignment asks for none, which the page refuses.
    await demo.getByRole("button", { name: "Align centre" }).click();
    await demo.getByRole("button", { name: "Align right" }).press("Enter");
    await expect.poll(pressed).toEqual(["Align right"]);
    expect(await computed(sample, "text-align")).toBe("end");
  });

  it("keeps Reset focusable while there is nothing to reset, and resets once there is", async () => {
    const { page } = await open("/toolbar", scheme);
    const demo = page.locator("#demo");
    const reset = demo.getByRole("button", { name: "Reset" });
    const bold = demo.getByRole("button", { name: "Bold" });

    expect(await reset.getAttribute("aria-disabled")).toBe("true");
    expect(await computed(reset, "opacity")).toBe("0.5");
    await demo.getByRole("button", { name: "Align right" }).focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => isFocused(reset)).toBe(true);
    await page.keyboard.press("Enter");
    expect(await bold.getAttribute("aria-pressed")).toBe("false");

    await bold.click();
    await expect.poll(() => reset.getAttribute("aria-disabled")).toBeNull();
    await reset.click();
    await expect.poll(() => bold.getAttribute("aria-pressed")).toBe("false");
    await expect.poll(() => reset.getAttribute("aria-disabled")).toBe("true");
  });

  it("keeps what is typed in the input, whose arrow keys move the caret first", async () => {
    const { page } = await open("/toolbar", scheme);
    const find = page.locator("#demo").getByRole("textbox", { name: "Find" });

    await find.click();
    await page.keyboard.type("fox");
    await expect.poll(() => find.inputValue()).toBe("fox");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.type("i");
    await expect.poll(() => find.inputValue()).toBe("foix");
    expect(await isFocused(find)).toBe(true);
  });

  it("stands every item as tall as the others, the input and the group's well included", async () => {
    const { page } = await open("/toolbar", scheme);
    const toolbar = page.locator("#demo").getByRole("toolbar");

    const heights = await toolbar
      .locator(":scope > button, :scope > a, input, [role=group]")
      .evaluateAll((items) => items.map((item) => item.getBoundingClientRect().height));

    expect(new Set(heights).size).toBe(1);
  });

  it("moves through the vertical toolbar with Up and Down, and reports each press", async () => {
    const { page } = await open("/toolbar", scheme);
    const vertical = page.locator("#vertical");
    const item = (name: string) => vertical.getByRole("button", { name });

    const boxes = await Promise.all(
      ["Cut", "Copy", "Paste"].map(
        async (name) => (await item(name).boundingBox()) ?? { x: 0, y: 0 },
      ),
    );

    expect(boxes.map(({ y }) => y)).toEqual(boxes.map(({ y }) => y).sort((a, b) => a - b));
    expect(new Set(boxes.map(({ x }) => x)).size).toBe(1);

    await item("Cut").focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => isFocused(item("Copy"))).toBe(true);
    await page.keyboard.press("Enter");
    await expect.poll(() => vertical.locator("output").textContent()).toBe("Last: Copy");

    await page.keyboard.press("ArrowUp");
    await expect.poll(() => isFocused(item("Cut"))).toBe(true);
    // The arrow keys wrap from the first item to the last.
    await page.keyboard.press("ArrowUp");
    await expect.poll(() => isFocused(item("Paste"))).toBe(true);
  });

  it("disables every button and input of a disabled toolbar", async () => {
    const { page } = await open("/toolbar", scheme);
    const disabled = page.locator("#disabled");
    const bold = disabled.getByRole("button", { name: "Bold" });

    expect(await computed(bold, "opacity")).toBe("0.5");
    await bold.dispatchEvent("click");
    // A Toggle in the toolbar's item writes its own state last: it stays pressed, and takes no
    // press, its look dimmed by the page.
    expect(await bold.getAttribute("aria-pressed")).toBe("true");
    expect(await disabled.getByRole("button", { name: "Undo" }).getAttribute("aria-disabled")).toBe(
      "true",
    );
    expect(await disabled.getByRole("textbox").getAttribute("aria-disabled")).toBe("true");
  });
});
