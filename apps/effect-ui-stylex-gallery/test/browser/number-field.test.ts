import type { Locator } from "playwright";

import { describe, expect, it } from "vitest";

import { isFocused, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

// A stepper button is unavailable through `aria-disabled` or the native attribute.
const isUnavailable = (button: Locator) =>
  button.evaluate(
    (element) => element.matches(":disabled") || element.getAttribute("aria-disabled") === "true",
  );

describe.each(schemes)("NumberField in the $colorScheme scheme", (scheme) => {
  it("steps with its buttons up to the bound, where the button gives out", async () => {
    const { page } = await open("/number-field", scheme);
    const demo = page.locator("#demo");
    const seats = demo.getByRole("textbox", { name: "Seats" });
    const increase = demo.getByRole("button", { name: "Increase" });
    const status = demo.locator("output");

    expect(await seats.inputValue()).toBe("3");
    expect(await isUnavailable(increase)).toBe(false);

    await increase.click();
    await expect.poll(() => status.textContent()).toBe("4 of 5 seats, €48 a month");
    await increase.click();
    await expect.poll(() => seats.inputValue()).toBe("5");
    await expect.poll(() => isUnavailable(increase)).toBe(true);

    await demo.getByRole("button", { name: "Decrease" }).click();
    await expect.poll(() => status.textContent()).toBe("4 of 5 seats, €48 a month");
    await expect.poll(() => isUnavailable(increase)).toBe(false);
    // The form's value follows, in the hidden input.
    expect(await demo.locator('input[name="seats"]').inputValue()).toBe("4");
  });

  it("steps with the arrow keys, and goes to the bounds with Home and End", async () => {
    const { page } = await open("/number-field", scheme);
    const demo = page.locator("#demo");
    const seats = demo.getByRole("textbox", { name: "Seats" });

    await seats.focus();
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => seats.inputValue()).toBe("2");
    await page.keyboard.press("End");
    await expect.poll(() => seats.inputValue()).toBe("5");
    // At the bound a step changes nothing.
    await page.keyboard.press("ArrowUp");
    await page.keyboard.press("Home");
    await expect.poll(() => seats.inputValue()).toBe("1");
    expect(await demo.locator("output").textContent()).toBe("1 of 5 seats, €12 a month");
  });

  it("keeps a typed number within the bounds, and empties with the text", async () => {
    const { page } = await open("/number-field", scheme);
    const demo = page.locator("#demo");
    const seats = demo.getByRole("textbox", { name: "Seats" });
    const status = demo.locator("output");

    await seats.fill("9");
    await seats.blur();
    await expect.poll(() => seats.inputValue()).toBe("5");
    expect(await status.textContent()).toBe("5 of 5 seats, €60 a month");

    await seats.fill("");
    await seats.blur();
    await expect.poll(() => status.textContent()).toBe("No seats chosen");
  });

  it("changes the number with a drag across the label", async () => {
    const { page } = await open("/number-field", scheme);
    const demo = page.locator("#demo");
    const seats = demo.getByRole("textbox", { name: "Seats" });
    const label = await demo.getByText("Seats", { exact: true }).boundingBox();
    const from = { x: (label?.x ?? 0) + 4, y: (label?.y ?? 0) + (label?.height ?? 0) / 2 };

    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    // To the left, by more pixels than the two seats down to the bound take.
    await page.mouse.move(from.x - 40, from.y, { steps: 8 });
    await page.mouse.up();

    await expect.poll(() => seats.inputValue()).toBe("1");
  });

  it("writes a price as its locale does, and steps it by half a euro", async () => {
    const { page } = await open("/number-field", scheme);
    const format = page.locator("#format");
    const price = format.getByRole("textbox", { name: "Price a copy" });

    expect(await price.inputValue()).toBe("€12.50");
    await format.getByRole("button", { name: "Increase" }).click();
    await expect.poll(() => price.inputValue()).toBe("€13.00");

    await price.fill("7.25");
    await price.blur();
    await expect.poll(() => price.inputValue()).toBe("€7.25");
  });

  it("steps nothing in a read-only field, which takes focus, and disables the other", async () => {
    const { page } = await open("/number-field", scheme);
    const states = page.locator("#states");
    const included = states.getByRole("textbox", { name: "Seats in your plan" });

    // The row of the field's input and its two buttons.
    const group = states
      .getByRole("group")
      .filter({ has: page.getByRole("textbox", { name: "Seats in your plan" }) });

    await included.focus();
    expect(await isFocused(included)).toBe(true);
    await page.keyboard.press("ArrowDown");
    // The pointer is taken from the button, so the click is sent to the button itself.
    await group.getByRole("button", { name: "Decrease" }).dispatchEvent("click");
    expect(await included.inputValue()).toBe("5");
    expect(await isUnavailable(group.getByRole("button", { name: "Decrease" }))).toBe(true);

    expect(await states.getByRole("textbox", { name: "Guest seats" }).isDisabled()).toBe(true);
  });
});
