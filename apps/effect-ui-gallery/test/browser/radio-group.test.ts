// RadioGroup against the production build: what a user does on its page, with the pointer and the
// keyboard, and what the compiled stylesheet draws there.
import type { Locator } from "playwright";

import { describe, expect, it } from "vitest";

import { isFocused, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

// The radios among `names` that a group shows as picked. A radio's name is its label's text, which
// the radio itself does not hold.
const pickedIn = async (group: Locator, names: ReadonlyArray<string>) => {
  const states = await Promise.all(
    names.map((name) =>
      group.getByRole("radio", { name, exact: true }).getAttribute("aria-checked"),
    ),
  );

  return names.filter((_, index) => states[index] === "true");
};

describe.each(schemes)("RadioGroup in the $colorScheme scheme", (scheme) => {
  it("picks one plan at a time, with a click on a radio or on its label", async () => {
    const { page } = await open("/radio-group", scheme);
    const plan = page.locator("#demo").getByRole("radiogroup", { name: "Plan" });
    const plans = ["Free", "Pro", "Team"];

    expect(await pickedIn(plan, plans)).toEqual(["Free"]);

    // Named by its label and described by the line under it.
    await plan
      .getByRole("radio", { name: "Pro", description: "Unlimited projects and drafts." })
      .click();
    await expect.poll(() => pickedIn(plan, plans)).toEqual(["Pro"]);

    await plan.getByText("Team", { exact: true }).click();
    await expect.poll(() => pickedIn(plan, plans)).toEqual(["Team"]);
    // The dot is drawn in the picked radio alone, once the last one's has faded out.
    await expect.poll(() => plan.locator('[role="radio"] > span').count()).toBe(1);
    expect(await plan.locator('[role="radio"][data-checked] > span').count()).toBe(1);
  });

  // @effect/ui-kit moves focus in a command, a moment after the key, so each check waits for it.
  it("moves and picks with every arrow key in the row of radios, and wraps", async () => {
    const { page } = await open("/radio-group", scheme);
    const paper = page.locator("#row").getByRole("radiogroup", { name: "Paper" });
    const radio = (name: string) => paper.getByRole("radio", { name, exact: true });
    const papers = ["A4", "A5", "Letter"];

    await radio("A4").focus();
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => isFocused(radio("A5"))).toBe(true);
    await expect.poll(() => pickedIn(paper, papers)).toEqual(["A5"]);

    await page.keyboard.press("ArrowDown");
    await expect.poll(() => isFocused(radio("Letter"))).toBe(true);
    await page.keyboard.press("ArrowRight");
    await expect.poll(() => isFocused(radio("A4"))).toBe(true);
    await page.keyboard.press("ArrowLeft");
    await expect.poll(() => isFocused(radio("Letter"))).toBe(true);
    await expect.poll(() => pickedIn(paper, papers)).toEqual(["Letter"]);

    // The radios stand beside each other: the layer reached the root.
    const [first, second] = await Promise.all([
      radio("A4").boundingBox(),
      radio("A5").boundingBox(),
    ]);

    expect(second?.y).toBe(first?.y);
    expect(second?.x).toBeGreaterThan(first?.x ?? Infinity);
  });

  it("skips a disabled radio with the arrow keys, and takes no press on it", async () => {
    const { page } = await open("/radio-group", scheme);
    const billing = page.locator("#states").getByRole("radiogroup", { name: "Billing" });
    const radio = (name: string) => billing.getByRole("radio", { name, exact: true });
    const terms = ["Monthly", "Yearly", "By invoice"];

    expect(await radio("By invoice").isDisabled()).toBe(true);
    // Playwright waits for a label's control to be enabled unless forced.
    await billing.getByText("By invoice").click({ force: true });

    await radio("Monthly").focus();
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => isFocused(radio("Yearly"))).toBe(true);
    // Past the disabled radio, to the first.
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => isFocused(radio("Monthly"))).toBe(true);
    await expect.poll(() => pickedIn(billing, terms)).toEqual(["Monthly"]);
  });

  it("keeps a read-only group's value, and lets focus move in it", async () => {
    const { page } = await open("/radio-group", scheme);
    const seats = page.locator("#states").getByRole("radiogroup", { name: /Seats/ });
    const radio = (name: string) => seats.getByRole("radio", { name, exact: true });
    const names = ["One seat", "Five seats"];

    await seats.getByText("Five seats").click();
    await radio("One seat").focus();
    await page.keyboard.press("ArrowDown");
    await expect.poll(() => isFocused(radio("Five seats"))).toBe(true);
    await page.keyboard.press("Space");

    expect(await pickedIn(seats, names)).toEqual(["One seat"]);
  });
});
