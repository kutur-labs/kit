// Accordion against the production build: what a user does on their pages.
import type { Locator } from "playwright";

import { describe, expect, it } from "vitest";

import { isFocused, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

const texts = {
  deploy:
    "Most builds finish in under a minute. A cached build skips its install and starts in seconds.",
  rollback:
    "Promote any earlier deployment to production. The domain points at it at once, with no rebuild.",
};

// The panels a canvas shows, as their text. A closed panel is not in the page.
const shown = (canvas: Locator) => canvas.getByRole("region").allTextContents();

describe.each(schemes)("Accordion in the $colorScheme scheme", (scheme) => {
  it("opens one item at a time, and closes the open one on a second press", async () => {
    const { page, errors } = await open("/accordion", scheme);
    const demo = page.locator("#demo");
    const rollback = demo.getByRole("button", { name: "Can I roll back a deployment?" });

    expect(await shown(demo)).toEqual([texts.deploy]);
    await rollback.click();
    await expect.poll(() => shown(demo)).toEqual([texts.rollback]);
    expect(await rollback.getAttribute("aria-expanded")).toBe("true");

    await rollback.click();
    await expect.poll(() => shown(demo)).toEqual([]);
    expect(errors).toEqual([]);
  });

  it("names each open panel by its trigger, under a heading of the page's outline", async () => {
    const { page } = await open("/accordion", scheme);
    const demo = page.locator("#demo");

    expect(
      await demo.getByRole("region", { name: "How long does a deployment take?" }).textContent(),
    ).toBe(texts.deploy);
    expect(await demo.getByRole("heading", { level: 3 }).allTextContents()).toEqual([
      "How long does a deployment take?",
      "Can I roll back a deployment?",
      "Can I pick the regions a function runs in?",
    ]);
  });

  it("opens with Enter and Space, moves with Tab, and skips a disabled item", async () => {
    const { page } = await open("/accordion", scheme);
    const demo = page.locator("#demo");
    const trigger = (name: string) => demo.getByRole("button", { name });
    const regions = trigger("Can I pick the regions a function runs in?");

    await trigger("How long does a deployment take?").focus();
    await page.keyboard.press("Space");
    await expect.poll(() => shown(demo)).toEqual([]);

    await page.keyboard.press("Tab");
    expect(await isFocused(trigger("Can I roll back a deployment?"))).toBe(true);
    await page.keyboard.press("Enter");
    await expect.poll(() => shown(demo)).toEqual([texts.rollback]);

    expect(await regions.isDisabled()).toBe(true);
    await page.keyboard.press("Tab");
    expect(await isFocused(regions)).toBe(false);
  });

  it("leaves the other items open in the list that takes several", async () => {
    const { page } = await open("/accordion", scheme);
    const multiple = page.locator("#multiple");

    const expanded = () =>
      multiple
        .getByRole("button", { expanded: true })
        .allTextContents()
        .then((names) => names.map((name) => name.trim()));

    expect(await expanded()).toEqual(["Profile", "Billing"]);
    await multiple.getByRole("button", { name: "Alerts" }).click();
    await expect.poll(expanded).toEqual(["Profile", "Alerts", "Billing"]);
    await multiple.getByRole("button", { name: "Profile" }).click();
    await expect.poll(expanded).toEqual(["Alerts", "Billing"]);
    expect(await shown(page.locator("#demo"))).toEqual([texts.deploy]);
  });

  it("stands the horizontal items side by side, each panel under its own trigger", async () => {
    const { page } = await open("/accordion", scheme);
    const horizontal = page.locator("#horizontal");
    const box = async (locator: Locator) => (await locator.boundingBox()) ?? { x: 0, y: 0 };

    const [production, preview] = await Promise.all(
      ["Live", "Preview"].map((name) => box(horizontal.getByRole("button", { name }))),
    );

    expect(preview?.y).toBe(production?.y);
    expect(preview?.x).toBeGreaterThan(production?.x ?? 0);

    await horizontal.getByRole("button", { name: "Preview" }).click();

    const panel = horizontal.getByRole("region", { name: "Preview" });

    await panel.waitFor();
    expect((await box(panel)).x).toBeCloseTo(preview?.x ?? 0, 0);
  });
});
