import type { Locator } from "playwright";

import { describe, expect, it } from "vitest";

import { computed, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

// The text of the elements a control names in `aria-describedby`, in that order.
const describedBy = (control: Locator) =>
  control.evaluate((element) =>
    (element.getAttribute("aria-describedby") ?? "")
      .split(" ")
      .filter((id) => id !== "")
      .map((id) => document.getElementById(id)?.textContent ?? null),
  );

describe.each(schemes)("Field in the $colorScheme scheme", (scheme) => {
  it("names each control by its label and describes it by its description", async () => {
    const { page } = await open("/field", scheme);
    const demo = page.locator("#demo");
    const name = demo.getByRole("textbox", { name: "Name" });
    const poem = demo.getByRole("textbox", { name: "Poem" });

    expect(await name.inputValue()).toBe("Ada Lovelace");
    expect(await describedBy(name)).toEqual(["Shown beside your poems."]);
    expect(await describedBy(poem)).toEqual(["0 of 280 characters"]);
    // A click on the label focuses its control.
    await demo.getByText("Poem", { exact: true }).click();
    expect(await poem.evaluate((element) => element === document.activeElement)).toBe(true);
  });

  it("shows the error of an emptied name, and takes it away once there is a name", async () => {
    const { page } = await open("/field", scheme);
    const demo = page.locator("#demo");
    const name = demo.getByRole("textbox", { name: "Name" });
    const edgeWhileValid = await computed(name, "border-top-color");

    expect(await demo.getByRole("alert").count()).toBe(0);
    expect(await name.getAttribute("aria-invalid")).toBeNull();

    await name.fill("");
    await expect
      .poll(() => demo.getByRole("alert").allTextContents())
      .toEqual(["Enter your name."]);
    expect(await name.getAttribute("aria-invalid")).toBe("true");
    // The control points at the error too, after its description.
    expect(await describedBy(name)).toEqual(["Shown beside your poems.", "Enter your name."]);
    await page.locator("#demo").getByRole("textbox", { name: "Poem" }).focus();
    await expect.poll(() => computed(name, "border-top-color")).not.toBe(edgeWhileValid);

    await name.fill("Grace");
    await expect.poll(() => demo.getByRole("alert").count()).toBe(0);
    expect(await name.getAttribute("aria-invalid")).toBeNull();
  });

  it("counts the poem's characters, and reports the one too many", async () => {
    const { page } = await open("/field", scheme);
    const demo = page.locator("#demo");
    const poem = demo.getByRole("textbox", { name: "Poem" });

    await poem.fill("x".repeat(280));
    await expect.poll(() => describedBy(poem)).toEqual(["280 of 280 characters"]);
    expect(await demo.getByRole("alert").count()).toBe(0);

    await poem.press("End");
    await page.keyboard.type("y");
    await expect
      .poll(() => describedBy(poem))
      .toEqual(["281 of 280 characters", "Keep it to 280 characters."]);
    expect(await poem.getAttribute("aria-invalid")).toBe("true");
  });

  it("marks a field its control was left, as the styles of an app read it", async () => {
    const { page } = await open("/field", scheme);
    const demo = page.locator("#demo");
    const name = demo.getByRole("textbox", { name: "Name" });

    expect(await name.getAttribute("data-touched")).toBeNull();
    await name.focus();
    await expect.poll(() => name.getAttribute("data-focused")).toBe("");
    await demo.getByRole("textbox", { name: "Poem" }).focus();
    await expect.poll(() => name.getAttribute("data-touched")).toBe("");
    expect(await name.getAttribute("data-focused")).toBeNull();
  });

  it("gives a checkbox its label and its error, until it is checked", async () => {
    const { page } = await open("/field", scheme);
    const terms = page.locator("#terms");
    const checkbox = terms.getByRole("checkbox", { name: "I wrote this poem myself" });

    expect(await terms.getByRole("alert").textContent()).toBe(
      "Confirm the poem is yours to publish it.",
    );
    expect(await checkbox.getAttribute("aria-invalid")).toBe("true");

    await terms.getByText("I wrote this poem myself").click();
    await expect.poll(() => checkbox.getAttribute("aria-checked")).toBe("true");
    expect(await terms.getByRole("alert").count()).toBe(0);
    expect(await checkbox.getAttribute("aria-invalid")).toBeNull();
  });

  it("disables the control of a disabled field, and shows no error for it", async () => {
    const { page } = await open("/field", scheme);
    const disabled = page.locator("#disabled");
    const control = disabled.getByRole("textbox");

    expect(await control.isDisabled()).toBe(true);
    expect(await control.getAttribute("aria-invalid")).toBeNull();
    expect(await disabled.getByRole("alert").count()).toBe(0);
    expect(await disabled.getByText("Enter a pen name.").count()).toBe(0);
    // Its edge is a valid field's, not the one the unchecked checkbox above it has.
    expect(await computed(control, "border-top-color")).toBe(
      await computed(
        page.locator("#demo").getByRole("textbox", { name: "Name" }),
        "border-top-color",
      ),
    );
    expect(await computed(control, "border-top-color")).not.toBe(
      await computed(page.locator("#terms").getByRole("checkbox"), "border-top-color"),
    );
  });
});
