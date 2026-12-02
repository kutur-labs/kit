// Checkbox against the production build: what a user does on its page, with the pointer and the
// keyboard, and what the compiled stylesheet draws there.
import type { Locator } from "playwright";

import { describe, expect, it } from "vitest";

import { computed, isFocused, schemes, useGallery } from "./gallery.ts";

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

  it("wipes the tick in once checked, and keeps it hidden while unchecked", async () => {
    const { page } = await open("/checkbox", scheme);
    const terms = page.locator("#demo").getByRole("checkbox");
    // The indicator is clipped away from its end while unchecked.
    const shown = () => computed(terms.locator("span"), "clip-path");

    expect(await shown()).toBe("inset(0px 100% 0px 0px)");
    await terms.click();
    await expect.poll(shown).toBe("inset(0px)");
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
