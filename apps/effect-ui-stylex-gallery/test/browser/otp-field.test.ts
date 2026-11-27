import type { Locator } from "playwright";

import { describe, expect, it } from "vitest";

import { isFocused, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

// The slots a user sees, in order: @effect/ui-kit adds a hidden input of its own for the form.
const slots = (canvas: Locator, name: string) =>
  canvas.getByRole("group", { name }).getByRole("textbox");

const code = (canvas: Locator, name: string) =>
  slots(canvas, name).evaluateAll((inputs) =>
    inputs.map((input) => (input instanceof HTMLInputElement ? input.value : "")).join(""),
  );

describe.each(schemes)("OTPField in the $colorScheme scheme", (scheme) => {
  it("takes a digit to a slot, moves on, and says when the code is whole", async () => {
    const { page } = await open("/otp-field", scheme);
    const demo = page.locator("#demo");
    const status = demo.locator("output");

    expect(await status.textContent()).toBe("0 of 6 digits.");

    // The label focuses the first slot.
    await demo.getByText("Verification code", { exact: true }).click();
    expect(await isFocused(slots(demo, "Verification code").first())).toBe(true);

    await page.keyboard.type("123");
    await expect.poll(() => status.textContent()).toBe("3 of 6 digits.");
    await expect.poll(() => isFocused(slots(demo, "Verification code").nth(3))).toBe(true);

    await page.keyboard.type("456");
    await expect.poll(() => status.textContent()).toBe("Code entered.");
    expect(await code(demo, "Verification code")).toBe("123456");

    await page.keyboard.press("Backspace");
    await expect.poll(() => status.textContent()).toBe("5 of 6 digits.");
    expect(await code(demo, "Verification code")).toBe("12345");
  });

  it("drops a letter and says why", async () => {
    const { page } = await open("/otp-field", scheme);
    const demo = page.locator("#demo");

    await slots(demo, "Verification code").first().focus();
    await page.keyboard.type("7a");

    await expect.poll(() => demo.locator("output").textContent()).toBe("Digits only, six of them.");
    expect(await code(demo, "Verification code")).toBe("7");
  });

  it("names each slot by the field's label and its place", async () => {
    const { page } = await open("/otp-field", scheme);

    expect(
      await page
        .locator("#demo")
        .getByRole("textbox", { name: "Verification code 2 of 6" })
        .count(),
    ).toBe(1);
  });

  it("keeps a read-only code in the tab order and out of editing, and disables the other", async () => {
    const { page } = await open("/otp-field", scheme);
    const states = page.locator("#states");
    const backup = slots(states, "Backup code");

    expect(await backup.first().isEditable()).toBe(false);
    expect(await code(states, "Backup code")).toBe("4821");
    // The slots above take typing.
    expect(await slots(page.locator("#demo"), "Verification code").first().isEditable()).toBe(true);

    // The arrow keys still move between a read-only code's slots.
    await backup.first().focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => isFocused(backup.nth(1))).toBe(true);

    expect(await slots(states, "Expired code").first().isDisabled()).toBe(true);
    expect(await code(states, "Expired code")).toBe("4821");
  });
});
