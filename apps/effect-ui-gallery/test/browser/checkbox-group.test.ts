// CheckboxGroup against the production build: what a user does on its page, with the pointer and the
// keyboard, and what the compiled stylesheet draws there.
import type { Locator } from "playwright";

import { describe, expect, it } from "vitest";

import { schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

// Each checkbox of a canvas with its state, in the order the page draws them.
const states = (canvas: Locator) =>
  canvas
    .getByRole("checkbox")
    .evaluateAll((boxes) => boxes.map((box) => box.getAttribute("aria-checked")));

describe.each(schemes)("CheckboxGroup in the $colorScheme scheme", (scheme) => {
  it("names the group by its legend and each checkbox by its label", async () => {
    const { page } = await open("/checkbox-group", scheme);
    const group = page.locator("#demo").getByRole("group", { name: "Email me about" });

    expect(
      await group
        .getByRole("checkbox")
        .evaluateAll((boxes) =>
          boxes.map((box) => (box instanceof HTMLButtonElement ? box.labels[0]?.textContent : "")),
        ),
    ).toEqual(["Everything", "Releases", "Security advisories", "Offers"]);
    expect(await group.getByRole("checkbox", { name: "Security advisories" }).count()).toBe(1);
  });

  it("shows the parent mixed while some topics are checked, and checked once all are", async () => {
    const { page } = await open("/checkbox-group", scheme);
    const demo = page.locator("#demo");

    expect(await states(demo)).toEqual(["mixed", "false", "true", "false"]);

    await demo.getByRole("checkbox", { name: "Releases" }).click();
    // The label is the checkbox's too.
    await demo.getByText("Offers", { exact: true }).click();
    await expect.poll(() => states(demo)).toEqual(["true", "true", "true", "true"]);

    await demo.getByRole("checkbox", { name: "Security advisories" }).press("Space");
    await expect.poll(() => states(demo)).toEqual(["mixed", "true", "false", "true"]);
  });

  it("checks every topic with the parent, and none with a second press", async () => {
    const { page } = await open("/checkbox-group", scheme);
    const demo = page.locator("#demo");
    const everything = demo.getByRole("checkbox", { name: "Everything" });

    await everything.click();
    await expect.poll(() => states(demo)).toEqual(["true", "true", "true", "true"]);
    await everything.click();
    await expect.poll(() => states(demo)).toEqual(["false", "false", "false", "false"]);
    // The row of days is another group, with its own values.
    expect(await states(page.locator("#inline"))).toEqual(["true", "false", "true"]);
  });

  it("leaves a disabled group as it is", async () => {
    const { page } = await open("/checkbox-group", scheme);
    const disabled = page.locator("#disabled");
    const boxes = disabled.getByRole("checkbox");

    expect(await boxes.evaluateAll((all) => all.map((box) => box.matches(":disabled")))).toEqual([
      true,
      true,
      true,
    ]);
    // Playwright waits for a label's control to be enabled unless forced.
    await disabled.getByText("Releases", { exact: true }).click({ force: true });
    expect(await states(disabled)).toEqual(["false", "true", "false"]);
  });

  it("lays the restyled group out in a row, and checks in it", async () => {
    const { page } = await open("/checkbox-group", scheme);
    const inline = page.locator("#inline");

    const tops = await inline
      .getByRole("checkbox")
      .evaluateAll((boxes) => boxes.map((box) => Math.round(box.getBoundingClientRect().top)));

    expect(new Set(tops).size).toBe(1);
    await inline.getByRole("checkbox", { name: "Wednesday" }).click();
    await expect.poll(() => states(inline)).toEqual(["true", "true", "true"]);
  });
});
