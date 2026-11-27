import { describe, expect, it } from "vitest";

import { computed, contrast, isFocused, rgba, schemes, settled, useGallery } from "./gallery.ts";

const { open } = useGallery();

describe.each(schemes)("Button in the $colorScheme scheme", (scheme) => {
  it("counts each press, by pointer and by keyboard, and resets", async () => {
    const { page } = await open("/button", scheme);
    const demo = page.locator("#demo");
    const add = demo.getByRole("button", { name: "Add one" });
    const count = demo.locator("output");

    expect(await count.textContent()).toBe("Count: 0");
    await add.click();
    await add.press("Enter");
    await add.press("Space");
    await expect.poll(() => count.textContent()).toBe("Count: 3");

    await demo.getByRole("button", { name: "Reset" }).click();
    await expect.poll(() => count.textContent()).toBe("Count: 0");
  });

  // `focusableWhenDisabled` keeps the button where Tab reaches it, marked aria-disabled, where
  // the `disabled` attribute would take it out of the tab order.
  it("keeps Reset in the tab order while there is nothing to reset", async () => {
    const { page } = await open("/button", scheme);
    const demo = page.locator("#demo");
    const reset = demo.getByRole("button", { name: "Reset" });

    expect(await reset.getAttribute("aria-disabled")).toBe("true");
    await demo.getByRole("button", { name: "Add one" }).focus();
    await page.keyboard.press("Tab");
    expect(await isFocused(reset)).toBe(true);

    await demo.getByRole("button", { name: "Add one" }).click();
    await expect.poll(() => reset.getAttribute("aria-disabled")).toBeNull();
  });

  it("takes a disabled button out of the tab order", async () => {
    const { page } = await open("/button", scheme);
    const disabled = page.locator("#disabled button");

    expect(
      await disabled.evaluateAll((buttons) => buttons.map((button) => button.matches(":disabled"))),
    ).toEqual([true, true]);
    // From the last control before the example, Tab passes both buttons.
    await page.locator("#danger button").focus();
    await page.keyboard.press("Tab");
    expect(
      await disabled.evaluateAll((buttons) =>
        buttons.some((button) => button === document.activeElement),
      ),
    ).toBe(false);
  });

  // WCAG 1.4.3 holds under the pointer too: the hover's fill must keep the label's 4.5:1.
  it("keeps the primary label's contrast under the pointer", async () => {
    const { page } = await open("/button", scheme);
    const button = page.locator("#primary button");
    const fillAtRest = await computed(button, "background-color");

    await button.hover();
    await expect.poll(() => computed(button, "background-color")).not.toBe(fillAtRest);
    await settled(button);

    const [label, fill] = await Promise.all(
      ["color", "background-color"].map((property) =>
        computed(button, property).then((color) => rgba(page, color)),
      ),
    );

    expect(contrast(label ?? [0, 0, 0, 1], fill ?? [0, 0, 0, 1])).toBeGreaterThanOrEqual(4.5);
  });
});
