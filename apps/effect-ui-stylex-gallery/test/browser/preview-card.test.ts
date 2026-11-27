import type { Locator, Page } from "playwright";

import { describe, expect, it } from "vitest";

import { computed, isFocused, schemes, settled, tabInto, useGallery } from "./gallery.ts";

const { open } = useGallery();

const summaries = {
  dialog: "A modal panel that keeps the rest of the page inert until it closes.",
  tabs: "Switches between panels of one page.",
};

// The open card's popup. @effect/ui-kit draws a closed card's portal not at all.
const card = (page: Page) => page.locator('[id$="PreviewCard_2j_dialog_2l_-popup"]');

const cardOverTabs = (page: Page) => page.locator('[id$="PreviewCard_2j_tabs_2l_-popup"]');

// Resolves once a card is in place: past its first frame and done fading in.
const shown = async (popup: Locator) => {
  await popup.and(popup.page().locator(":not([data-starting-style])")).waitFor();
  await settled(popup);

  return popup;
};

describe.each(schemes)("PreviewCard in the $colorScheme scheme", (scheme) => {
  it("opens once the pointer has rested on the link, and closes after it has left", async () => {
    const { page } = await open("/preview-card", scheme);
    const link = page.locator("#demo").getByRole("link", { name: "dialog" });

    expect(await card(page).count()).toBe(0);
    await link.hover();
    // The link waits 600ms by default, so the card is not there yet.
    expect(await card(page).count()).toBe(0);

    const popup = await shown(card(page));

    expect(await popup.textContent()).toBe(`Dialog${summaries.dialog}`);
    expect(await link.getAttribute("data-popup-open")).toBe("");

    await page.locator("h1").hover();
    await popup.waitFor({ state: "detached" });
    expect(await link.getAttribute("data-popup-open")).toBeNull();
  });

  it("stays open while the pointer is on the card", async () => {
    const { page } = await open("/preview-card", scheme);
    const link = page.locator("#demo").getByRole("link", { name: "dialog" });

    await link.hover();

    const popup = await shown(card(page));

    await popup.hover();
    // Longer than the 300ms the card waits before it closes.
    await page.waitForTimeout(500);
    expect(await popup.count()).toBe(1);
  });

  it("opens for keyboard focus and closes with Escape, the link keeping focus", async () => {
    const { page } = await open("/preview-card", scheme);
    const link = page.locator("#demo").getByRole("link", { name: "dialog" });

    await tabInto(page);
    expect(await isFocused(link)).toBe(true);

    const popup = await shown(card(page));

    await page.keyboard.press("Escape");
    await popup.waitFor({ state: "detached" });
    expect(await isFocused(link)).toBe(true);
  });

  it("points its arrow at the link, under which it opens", async () => {
    const { page } = await open("/preview-card", scheme);
    const link = page.locator("#demo").getByRole("link", { name: "dialog" });

    await link.hover();

    const popup = await shown(card(page));

    const [anchor, panel, arrow] = await Promise.all([
      link.boundingBox(),
      popup.boundingBox(),
      popup.locator('[id$="-arrow"]').boundingBox(),
    ]);

    const middle = (box: { x: number; width: number } | null) =>
      (box?.x ?? 0) + (box?.width ?? 0) / 2;

    expect(panel?.y).toBeGreaterThan((anchor?.y ?? 0) + (anchor?.height ?? 0));
    expect(middle(arrow)).toBeCloseTo(middle(anchor), 0);
  });

  it("is a link like any other: a press follows it to the page it previews", async () => {
    const { page } = await open("/preview-card", scheme);

    await page.locator("#demo").getByRole("link", { name: "dialog" }).click();
    await expect.poll(() => page.locator("h1").textContent()).toBe("Dialog");
    expect(await page.getByText(summaries.dialog).count()).toBe(1);
  });

  it("opens the other card over its link, from the link's start and with no wait", async () => {
    const { page } = await open("/preview-card", scheme);
    const link = page.locator("#top").getByRole("link", { name: "tabs" });

    await link.hover();

    const popup = await shown(cardOverTabs(page));
    const [anchor, panel] = await Promise.all([link.boundingBox(), popup.boundingBox()]);

    expect(await popup.textContent()).toBe(`Tabs${summaries.tabs}`);
    expect((panel?.y ?? 0) + (panel?.height ?? 0)).toBeLessThanOrEqual(anchor?.y ?? 0);
    expect(panel?.x).toBeCloseTo(anchor?.x ?? 0, 0);
    // The card is in the top layer, outside the canvas: it takes the page's colors from <html>.
    expect(await computed(popup, "background-color")).toBe(
      await computed(page.locator("#top"), "background-color"),
    );
    // Each link opens its own card.
    expect(await card(page).count()).toBe(0);
  });
});
