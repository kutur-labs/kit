import type { Locator } from "playwright";

import { describe, expect, it } from "vitest";

import { isFocused, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

const texts = {
  shipping: "Orders leave the shop within two working days, with tracking by email.",
  returns: "Send anything back within 30 days for a full refund.",
};

// The panels a canvas shows, as their text. A closed panel is not in the page.
const shown = (canvas: Locator) => canvas.getByRole("region").allTextContents();

describe.each(schemes)("Accordion in the $colorScheme scheme", (scheme) => {
  it("opens one item at a time, and closes the open one on a second press", async () => {
    const { page } = await open("/accordion", scheme);
    const demo = page.locator("#demo");
    const returns = demo.getByRole("button", { name: "Can I return a book?" });

    expect(await shown(demo)).toEqual([texts.shipping]);
    await returns.click();
    await expect.poll(() => shown(demo)).toEqual([texts.returns]);
    expect(await returns.getAttribute("aria-expanded")).toBe("true");

    await returns.click();
    await expect.poll(() => shown(demo)).toEqual([]);
    expect(await returns.getAttribute("aria-expanded")).toBe("false");
  });

  it("names each open panel by its trigger, under a heading of the page's outline", async () => {
    const { page } = await open("/accordion", scheme);
    const demo = page.locator("#demo");

    expect(await demo.getByRole("region", { name: "When will my order ship?" }).textContent()).toBe(
      texts.shipping,
    );
    expect(await demo.getByRole("heading", { level: 2 }).allTextContents()).toEqual([
      "When will my order ship?",
      "Can I return a book?",
      "Can I have a copy signed?",
    ]);
  });

  it("opens with Enter and Space, and moves between the triggers with Tab", async () => {
    const { page } = await open("/accordion", scheme);
    const demo = page.locator("#demo");
    const trigger = (name: string) => demo.getByRole("button", { name });

    await trigger("When will my order ship?").focus();
    await page.keyboard.press("Space");
    await expect.poll(() => shown(demo)).toEqual([]);

    await page.keyboard.press("Tab");
    expect(await isFocused(trigger("Can I return a book?"))).toBe(true);
    await page.keyboard.press("Enter");
    await expect.poll(() => shown(demo)).toEqual([texts.returns]);
  });

  it("keeps a disabled item closed and out of the tab order", async () => {
    const { page } = await open("/accordion", scheme);
    const demo = page.locator("#demo");
    const signing = demo.getByRole("button", { name: "Can I have a copy signed?" });

    expect(await signing.isDisabled()).toBe(true);
    // A disabled button takes no click, so the event is sent to it as a script would.
    await signing.dispatchEvent("click");
    await demo.getByRole("button", { name: "Can I return a book?" }).focus();
    await page.keyboard.press("Tab");

    expect(await isFocused(signing)).toBe(false);
    expect(await shown(demo)).toEqual([texts.shipping]);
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
    // The demo's own list kept its item.
    expect(await shown(page.locator("#demo"))).toEqual([texts.shipping]);
  });

  it("stands the horizontal items side by side, each panel under its own trigger", async () => {
    const { page } = await open("/accordion", scheme);
    const horizontal = page.locator("#horizontal");
    const box = async (locator: Locator) => (await locator.boundingBox()) ?? { x: 0, y: 0 };

    const [poems, notes, drafts] = await Promise.all(
      ["Poems", "Notes", "Drafts"].map((name) => box(horizontal.getByRole("button", { name }))),
    );

    expect(notes?.y).toBe(poems?.y);
    expect(drafts?.y).toBe(poems?.y);
    expect(notes?.x).toBeGreaterThan(poems?.x ?? 0);
    expect(drafts?.x).toBeGreaterThan(notes?.x ?? 0);

    await horizontal.getByRole("button", { name: "Notes" }).click();

    const panel = horizontal.getByRole("region", { name: "Notes" });

    await panel.waitFor();
    expect((await box(panel)).x).toBeCloseTo(notes?.x ?? 0, 0);
  });
});
