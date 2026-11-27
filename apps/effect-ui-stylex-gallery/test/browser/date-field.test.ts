import { describe, expect, it } from "vitest";

import { isFocused, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

describe.each(schemes)("DateField in the $colorScheme scheme", (scheme) => {
  it("commits a typed date with Enter, and says it in words", async () => {
    const { page } = await open("/date-field", scheme);
    const demo = page.locator("#demo");
    const field = demo.getByRole("textbox", { name: "Return" });
    const status = demo.locator("output");

    expect(await field.getAttribute("placeholder")).toBe("dd/mm/yyyy");
    expect(await status.textContent()).toBe("No return date");

    await field.fill("18/11/2026");
    // Nothing is committed while the date is being typed.
    expect(await status.textContent()).toBe("No return date");
    await field.press("Enter");
    await expect.poll(() => status.textContent()).toBe("Back on 18 November 2026");
    // The form's value is the ISO date, in a hidden input.
    expect(await demo.locator('input[name="back"]').inputValue()).toBe("2026-11-18");
  });

  it("commits on blur, reads an ISO date and writes it as the locale does", async () => {
    const { page } = await open("/date-field", scheme);
    const demo = page.locator("#demo");
    const field = demo.getByRole("textbox", { name: "Return" });

    await field.fill("2026-12-01");
    await field.blur();
    await expect.poll(() => demo.locator("output").textContent()).toBe("Back on 1 December 2026");
    await expect.poll(() => field.inputValue()).toBe("01/12/2026");
  });

  it("drops a date that does not exist on blur, and empties with the text", async () => {
    const { page } = await open("/date-field", scheme);
    const demo = page.locator("#demo");
    const field = demo.getByRole("textbox", { name: "Return" });
    const status = demo.locator("output");

    await field.fill("18/11/2026");
    await field.press("Enter");
    await expect.poll(() => status.textContent()).toBe("Back on 18 November 2026");

    await field.fill("31/02/2026");
    await field.blur();
    // The text goes back to the date the field holds.
    await expect.poll(() => field.inputValue()).toBe("18/11/2026");
    expect(await status.textContent()).toBe("Back on 18 November 2026");

    await field.fill("");
    await field.press("Enter");
    await expect.poll(() => status.textContent()).toBe("No return date");
  });

  it("reads the day and the month in the order of another locale", async () => {
    const { page } = await open("/date-field", scheme);
    const locale = page.locator("#locale");
    const field = locale.getByRole("textbox", { name: "Arrival" });

    expect(await field.getAttribute("placeholder")).toBe("mm/dd/yyyy");
    expect(await field.inputValue()).toBe("11/26/2026");

    await field.fill("12/01/2026");
    await field.press("Enter");
    await expect
      .poll(() => locale.locator("output").textContent())
      .toBe("Arriving on 1 December 2026");
    // The demo's own field kept its value.
    expect(await page.locator("#demo output").textContent()).toBe("No return date");
  });

  it("lets a read-only field take focus and no text, and disables the other", async () => {
    const { page } = await open("/date-field", scheme);
    const states = page.locator("#states");
    const booked = states.getByRole("textbox", { name: "Booked on" });

    await booked.focus();
    expect(await isFocused(booked)).toBe(true);
    await page.keyboard.type("1");
    await page.keyboard.press("Enter");
    expect(await booked.inputValue()).toBe("10/11/2026");
    expect(await booked.getAttribute("readonly")).toBe("");
    expect(await states.getByRole("textbox", { name: "Renews on" }).isDisabled()).toBe(true);
  });
});
