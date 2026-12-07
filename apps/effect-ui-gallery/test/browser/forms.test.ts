// The form components against the production build: what a user does on their pages, and what
// the compiled stylesheet draws there.
import { describe, expect, it } from "vitest";

import { computed, isFocused, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

describe.each(schemes)("the form components in the $colorScheme scheme", (scheme) => {
  it("keeps a Combobox's field and trigger still as its clear button comes, and picks by keyboard", async () => {
    const { page, errors } = await open("/combobox", scheme);
    const demo = page.locator("#demo");
    const city = demo.getByRole("combobox", { name: "City" });
    const field = demo.locator("[data-combobox-group]");
    const trigger = demo.getByRole("button", { name: "Show city" });
    const places = async () => [await field.boundingBox(), await trigger.boundingBox()];

    await field.scrollIntoViewIfNeeded();

    const empty = await places();

    await city.click();
    await page.keyboard.type("kra");
    await expect.poll(() => demo.getByRole("option").allTextContents()).toEqual(["Kraków"]);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await expect.poll(() => city.inputValue()).toBe("Kraków");
    await expect
      .poll(() => demo.getByRole("button", { name: "Clear city" }).isVisible())
      .toBe(true);
    expect(await places()).toEqual(empty);
    expect(await demo.locator("p").textContent()).toBe("Chosen: Kraków.");
    expect(await isFocused(city)).toBe(true);
    expect(errors).toEqual([]);
  });

  it("adds a chip to a Combobox with several values, and takes the last one back with Backspace", async () => {
    const { page, errors } = await open("/combobox", scheme);
    const several = page.locator("#several");
    const chips = () => several.locator("[data-combobox-chip]").allTextContents();

    expect(await chips()).toEqual(["Effect", "strict-css"]);
    await several.getByRole("combobox", { name: "Stack" }).click();
    await several.getByRole("option", { name: "Vite", exact: true }).click();
    await expect.poll(chips).toEqual(["Effect", "strict-css", "Vite"]);
    await page.keyboard.press("Escape");
    await page.keyboard.press("Backspace");
    await expect.poll(chips).toEqual(["Effect", "strict-css"]);
    expect(errors).toEqual([]);
  });

  it("suggests tags as an Autocomplete is typed in, and counts them", async () => {
    const { page, errors } = await open("/autocomplete", scheme);
    const demo = page.locator("#demo");

    await demo.getByRole("combobox", { name: "Tag" }).click();
    await page.keyboard.type("de");
    await expect
      .poll(() => demo.getByRole("option").allTextContents())
      .toEqual(["design", "deploy"]);
    expect(await demo.locator("[role=listbox] ~ [role=status]").textContent()).toBe("2 of 7 tags");
    expect(errors).toEqual([]);
  });

  it("steps a NumberField to its bound, where the button gives out and nothing moves", async () => {
    const { page, errors } = await open("/number-field", scheme);
    const states = page.locator("#states");
    const replicas = states.getByRole("textbox", { name: "Replicas" });
    const decrease = states.getByRole("button", { name: "Decrease" }).first();

    // In view first, so no press scrolls the page between two measures.
    await replicas.scrollIntoViewIfNeeded();
    expect(await replicas.inputValue()).toBe("0");
    expect(await computed(decrease, "opacity")).toBe("0.5");
    expect(await states.getByRole("alert").textContent()).toBe("Run at least one.");

    const field = await replicas.boundingBox();

    await states.getByRole("button", { name: "Increase" }).first().click();
    await expect.poll(() => replicas.inputValue()).toBe("1");
    await expect.poll(() => computed(decrease, "opacity")).toBe("1");
    await expect.poll(() => states.getByRole("alert").count()).toBe(0);
    expect(await replicas.boundingBox()).toEqual(field);
    expect(errors).toEqual([]);
  });

  it("takes a code into an OTPField's slots, and says when it is whole", async () => {
    const { page, errors } = await open("/otp-field", scheme);
    const demo = page.locator("#demo");

    await demo.getByText("Verification code", { exact: true }).click();
    await page.keyboard.type("482193");
    await expect.poll(() => demo.locator("p").last().textContent()).toBe("Code entered.");
    expect(errors).toEqual([]);
  });

  it("turns a FileDrop's dashed edge solid while files are dragged over it", async () => {
    const { page, errors } = await open("/file-drop", scheme);

    const zone = page
      .locator("#demo")
      .getByRole("button", { name: "Choose files" })
      .locator("xpath=..");

    const dataTransfer = await page.evaluateHandle(() => {
      const transfer = new DataTransfer();
      transfer.items.add(new File(["scan"], "page-1.png", { type: "image/png" }));

      return transfer;
    });

    expect(await computed(zone, "border-top-style")).toBe("dashed");
    await zone.dispatchEvent("dragenter", { dataTransfer });
    await expect.poll(() => computed(zone, "border-top-style")).toBe("solid");
    await zone.dispatchEvent("drop", { dataTransfer });
    await expect.poll(() => page.locator("#demo li").allTextContents()).toEqual(["page-1.png"]);
    expect(errors).toEqual([]);
  });

  it("shows a Form's errors after a submit, and focuses the first invalid field", async () => {
    const { page, errors } = await open("/form", scheme);
    const demo = page.locator("#demo");

    await demo.getByRole("button", { name: "Sign up" }).click();
    await expect
      .poll(() => demo.getByRole("alert").allTextContents())
      .toEqual(["Enter your name.", "Enter an email address."]);
    await expect.poll(() => isFocused(demo.getByRole("textbox", { name: "Name" }))).toBe(true);

    await demo.getByRole("textbox", { name: "Name" }).fill("Ada");
    await demo.getByRole("textbox", { name: "Email" }).fill("ada@example.com");
    await page.keyboard.press("Enter");
    await expect
      .poll(() => demo.locator("output").textContent())
      .toBe("Signed up Ada, ada@example.com.");
    expect(errors).toEqual([]);
  });
});
