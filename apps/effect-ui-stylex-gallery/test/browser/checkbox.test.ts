import type { Locator } from "playwright";

import { describe, expect, it } from "vitest";

import { isFocused, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

const drafts = ["Spring notes", "Second stanza", "Untitled"];

// Each named checkbox of a canvas with its `aria-checked`.
const ticks = (canvas: Locator, names: ReadonlyArray<string>) =>
  Promise.all(
    names.map((name) =>
      canvas.getByRole("checkbox", { name, exact: true }).getAttribute("aria-checked"),
    ),
  );

describe.each(schemes)("Checkbox in the $colorScheme scheme", (scheme) => {
  it("ticks and unticks with a click, its label and Space, and not with Enter", async () => {
    const { page } = await open("/checkbox", scheme);
    const demo = page.locator("#demo");

    // Named by the label beside it, and described by the line under that.
    const terms = demo.getByRole("checkbox", {
      name: "I accept the terms",
      description: "You can read them again in your settings.",
    });

    const checked = () => terms.getAttribute("aria-checked");

    expect(await checked()).toBe("false");
    await terms.click();
    await expect.poll(checked).toBe("true");
    await demo.getByText("I accept the terms", { exact: true }).click();
    await expect.poll(checked).toBe("false");
    await terms.press("Space");
    await expect.poll(checked).toBe("true");
    // A native checkbox ignores Enter, and so does this one.
    await terms.press("Enter");
    await terms.press("Space");
    await expect.poll(checked).toBe("false");
  });

  it("draws a tick only while checked", async () => {
    const { page } = await open("/checkbox", scheme);
    const terms = page.locator("#demo").getByRole("checkbox");

    // The theme draws the tick's stroke in over its length, and keeps it undrawn while unchecked.
    const drawn = () =>
      terms
        .locator("svg path")
        .evaluate((path) => getComputedStyle(path).strokeDashoffset === "0px");

    expect(await drawn()).toBe(false);
    await terms.click();
    await expect.poll(drawn).toBe(true);
  });

  it("shows some drafts as mixed, and ticks or unticks them all from the first checkbox", async () => {
    const { page } = await open("/checkbox", scheme);
    const canvas = page.locator("#indeterminate");
    const every = canvas.getByRole("checkbox", { name: "Every draft" });

    expect(await ticks(canvas, ["Every draft", ...drafts])).toEqual([
      "mixed",
      "true",
      "false",
      "false",
    ]);

    await every.click();
    await expect
      .poll(() => ticks(canvas, ["Every draft", ...drafts]))
      .toEqual(["true", "true", "true", "true"]);

    await every.click();
    await expect
      .poll(() => ticks(canvas, ["Every draft", ...drafts]))
      .toEqual(["false", "false", "false", "false"]);

    await canvas.getByText("Untitled").click();
    await expect
      .poll(() => ticks(canvas, ["Every draft", ...drafts]))
      .toEqual(["mixed", "false", "false", "true"]);
  });

  it("leaves a disabled and a read-only checkbox as they are, the read-only one focusable", async () => {
    const { page } = await open("/checkbox", scheme);
    const states = page.locator("#states");
    const disabled = states.getByRole("checkbox", { name: /Keep a copy/ });
    const readOnly = states.getByRole("checkbox", { name: /Share with reviewers/ });

    // A click on the label would toggle a checkbox that took presses. Playwright waits for a
    // label's control to be enabled unless forced.
    await states.getByText(/Keep a copy/).click({ force: true });
    await states.getByText(/Share with reviewers/).click();
    await readOnly.press("Space");

    expect(await disabled.getAttribute("aria-checked")).toBe("true");
    expect(await readOnly.getAttribute("aria-checked")).toBe("false");
    expect(await isFocused(readOnly)).toBe(true);
    expect(await disabled.isDisabled()).toBe(true);
  });
});
