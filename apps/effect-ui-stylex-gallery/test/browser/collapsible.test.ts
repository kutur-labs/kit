import type { Locator, Page } from "playwright";

import { describe, expect, it } from "vitest";

import { schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

const answers = {
  shipping: "Orders leave the shop within two working days, with tracking by email.",
  returns: "Send anything back within 30 days for a full refund.",
  gifts: "Yes, in brown paper with a card, at no charge.",
};

const question = (canvas: Locator, name: string) => canvas.getByRole("button", { name });

const isExpanded = (trigger: Locator) => trigger.getAttribute("aria-expanded");

const isShown = (page: Page, text: string) => page.getByText(text, { exact: true }).isVisible();

describe.each(schemes)("Collapsible in the $colorScheme scheme", (scheme) => {
  it("opens and closes each question on its own, with a click and with Enter", async () => {
    const { page } = await open("/collapsible", scheme);
    const demo = page.locator("#demo");
    const shipping = question(demo, "When will my order ship?");
    const returns = question(demo, "Can I return a book?");

    expect(await isExpanded(shipping)).toBe("true");
    expect(await isShown(page, answers.shipping)).toBe(true);
    // A closed panel is not in the page.
    expect(await page.getByText(answers.returns, { exact: true }).count()).toBe(0);

    await returns.click();
    await expect.poll(() => isShown(page, answers.returns)).toBe(true);
    expect(await isExpanded(returns)).toBe("true");
    expect(await isExpanded(shipping)).toBe("true");

    await shipping.press("Enter");
    // @effect/ui-kit takes the panel out once its exit has played.
    await page.getByText(answers.shipping, { exact: true }).waitFor({ state: "detached" });
    expect(await isExpanded(shipping)).toBe("false");
    expect(await isShown(page, answers.returns)).toBe(true);
  });

  it("points each open question at its own panel", async () => {
    const { page } = await open("/collapsible", scheme);
    const shipping = question(page.locator("#demo"), "When will my order ship?");
    const panel = await shipping.getAttribute("aria-controls");

    expect(await page.locator(`[id="${panel}"]`).textContent()).toBe(answers.shipping);
  });

  // The browser fires `beforematch` on a panel hidden until found when find-in-page, or a link to
  // a fragment, reaches text inside it.
  it("keeps a panel hidden until found in the page, and opens it for the browser's match", async () => {
    const { page } = await open("/collapsible", scheme);
    const gifts = question(page.locator("#found"), "Do you wrap gifts?");
    const panel = page.getByText(answers.gifts, { exact: true });

    expect(await panel.getAttribute("hidden")).toBe("until-found");
    expect(await isExpanded(gifts)).toBe("false");

    await panel.dispatchEvent("beforematch");

    await expect.poll(() => isExpanded(gifts)).toBe("true");
    await expect.poll(() => panel.getAttribute("hidden")).toBeNull();

    await gifts.click();
    await expect.poll(() => panel.getAttribute("hidden")).toBe("until-found");
  });

  it("takes no press on a disabled question", async () => {
    const { page } = await open("/collapsible", scheme);
    const preorders = question(page.locator("#disabled"), "Can I order a book before it is out?");

    expect(await preorders.isDisabled()).toBe(true);
    // A disabled button takes no click, so the event is sent to it.
    await preorders.dispatchEvent("click");
    // A press on an enabled question opens it in the meantime, so this one would have too.
    await question(page.locator("#demo"), "Can I return a book?").click();
    await expect.poll(() => isShown(page, answers.returns)).toBe(true);
    expect(await isExpanded(preorders)).toBe("false");
  });
});
