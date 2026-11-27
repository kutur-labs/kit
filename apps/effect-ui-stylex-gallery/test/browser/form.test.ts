import { describe, expect, it } from "vitest";

import { isFocused, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

describe.each(schemes)("Form in the $colorScheme scheme", (scheme) => {
  it("reports what was typed on submit, by the button and by Enter in a field", async () => {
    const { page } = await open("/form", scheme);
    const demo = page.locator("#demo");
    const status = demo.locator("output");

    await demo.getByRole("textbox", { name: "Name" }).fill("Ada Lovelace");
    await demo.getByRole("textbox", { name: "Email" }).fill("ada@example.com");
    expect(await status.textContent()).toBe("");
    await demo.getByRole("button", { name: "Sign up" }).click();
    await expect.poll(() => status.textContent()).toBe("Signed up Ada Lovelace, ada@example.com");

    await demo.getByRole("textbox", { name: "Name" }).fill("Grace Hopper");
    await demo.getByRole("textbox", { name: "Name" }).press("Enter");
    await expect.poll(() => status.textContent()).toBe("Signed up Grace Hopper, ada@example.com");
    // The submit stayed on the page: the form has no action for the browser to load.
    expect(new URL(page.url()).pathname + new URL(page.url()).search).toBe("/form");
  });

  it("shows each field's error after a submit, and focuses the first invalid field", async () => {
    const { page } = await open("/form", scheme);
    const demo = page.locator("#demo");
    const name = demo.getByRole("textbox", { name: "Name" });
    const email = demo.getByRole("textbox", { name: "Email" });

    expect(await demo.getByRole("alert").count()).toBe(0);
    await email.fill("ada");
    await demo.getByRole("button", { name: "Sign up" }).click();

    await expect
      .poll(() => demo.getByRole("alert").allTextContents())
      .toEqual(["Enter your name.", "Enter an email address, such as ada@example.com."]);
    await expect.poll(() => isFocused(name)).toBe(true);
    expect(await demo.locator("output").textContent()).toBe("");

    // With the name given, the email is the first invalid field.
    await name.fill("Ada");
    await name.press("Enter");
    await expect
      .poll(() => demo.getByRole("alert").allTextContents())
      .toEqual(["Enter an email address, such as ada@example.com."]);
    await expect.poll(() => isFocused(email)).toBe(true);
    // The browser kept what was typed through both submits.
    expect(await email.inputValue()).toBe("ada");
  });

  it("submits the restyled form, laid out on one line", async () => {
    const { page } = await open("/form", scheme);
    const inline = page.locator("#inline");
    const query = inline.getByRole("searchbox", { name: "Search the poems" });
    const button = inline.getByRole("button", { name: "Search" });
    const [field, press] = await Promise.all([query.boundingBox(), button.boundingBox()]);

    // The button stands beside the field, on the field's line.
    expect(press?.x).toBeGreaterThan((field?.x ?? 0) + (field?.width ?? 0));
    expect((press?.y ?? 0) + (press?.height ?? 0)).toBeCloseTo(
      (field?.y ?? 0) + (field?.height ?? 0),
      0,
    );

    expect(await inline.locator("output").textContent()).toBe("Nothing searched yet");
    await query.fill("  spring ");
    await query.press("Enter");
    await expect.poll(() => inline.locator("output").textContent()).toBe("Searched for “spring”");
    // The other form heard nothing of it.
    expect(await page.locator("#demo").getByRole("alert").count()).toBe(0);
  });
});
