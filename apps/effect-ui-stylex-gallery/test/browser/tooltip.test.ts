import type { Locator, Page } from "playwright";

import { describe, expect, it } from "vitest";

import { isFocused, schemes, settled, tabInto, useGallery } from "./gallery.ts";

const { open } = useGallery();

// A tooltip's popup, which stays in the page while closed: its positioner, the popover around it,
// is what the browser shows and hides.
const tip = (page: Page, name: string) => page.locator(`[id$="Tooltip_2j_${name}_2l_-popup"]`);

const shows = (popup: Locator) =>
  popup.evaluate((element) => element.parentElement?.matches(":popover-open") ?? false);

// Resolves once a tooltip is in place: shown, and done fading in.
const shown = async (popup: Locator) => {
  await expect.poll(() => shows(popup)).toBe(true);
  await settled(popup);

  return popup;
};

describe.each(schemes)("Tooltip in the $colorScheme scheme", (scheme) => {
  it("opens once the pointer has rested on the button, and closes after it has left", async () => {
    const { page } = await open("/tooltip", scheme);
    const bold = page.locator("#demo").getByRole("button", { name: "Bold" });

    expect(await shows(tip(page, "bold"))).toBe(false);
    await bold.hover();
    // The button waits 600ms by default, so the tooltip is not there yet.
    expect(await shows(tip(page, "bold"))).toBe(false);

    const popup = await shown(tip(page, "bold"));

    expect(await popup.textContent()).toBe("Make the selection bold");

    await page.locator("h1").hover();
    await expect.poll(() => shows(popup)).toBe(false);
  });

  it("describes its button with the popup, open or not", async () => {
    const { page } = await open("/tooltip", scheme);
    const italic = page.locator("#demo").getByRole("button", { name: "Italic" });
    const popup = tip(page, "italic");

    expect(await popup.getAttribute("role")).toBe("tooltip");
    expect(await italic.getAttribute("aria-describedby")).toBe(await popup.getAttribute("id"));
    expect(await popup.textContent()).toBe("Set the selection in italics");
  });

  it("opens the next button's tooltip with no wait, in place of the one that shows", async () => {
    const { page } = await open("/tooltip", scheme);
    const demo = page.locator("#demo");

    await demo.getByRole("button", { name: "Bold" }).hover();
    await shown(tip(page, "bold"));

    await demo.getByRole("button", { name: "Italic" }).hover();
    // Well inside the 600ms a first tooltip waits.
    await expect.poll(() => shows(tip(page, "italic")), { timeout: 300 }).toBe(true);
    await expect.poll(() => shows(tip(page, "bold"))).toBe(false);
    expect(await page.locator("#demo [popover]:popover-open").count()).toBe(1);
  });

  it("opens for keyboard focus and closes with Escape, the button keeping focus", async () => {
    const { page } = await open("/tooltip", scheme);
    const bold = page.locator("#demo").getByRole("button", { name: "Bold" });

    await tabInto(page);
    expect(await isFocused(bold)).toBe(true);

    const popup = await shown(tip(page, "bold"));

    await page.keyboard.press("Escape");
    await expect.poll(() => shows(popup)).toBe(false);
    expect(await isFocused(bold)).toBe(true);
  });

  it("points its arrow at the button, over which it opens", async () => {
    const { page } = await open("/tooltip", scheme);
    const link = page.locator("#demo").getByRole("button", { name: "Link" });

    await link.hover();

    const popup = await shown(tip(page, "link"));

    const [anchor, panel, arrow] = await Promise.all([
      link.boundingBox(),
      popup.boundingBox(),
      popup.locator('[id$="-arrow"]').boundingBox(),
    ]);

    const middle = (box: { x: number; width: number } | null) =>
      (box?.x ?? 0) + (box?.width ?? 0) / 2;

    expect((panel?.y ?? 0) + (panel?.height ?? 0)).toBeLessThan(anchor?.y ?? 0);
    expect(middle(arrow)).toBeCloseTo(middle(anchor), 0);
  });

  it("opens the other tooltip after its button, with no wait and no arrow", async () => {
    const { page } = await open("/tooltip", scheme);
    const publish = page.locator("#side").getByRole("button", { name: "Publish" });

    await publish.hover();
    // Well inside the 600ms a tooltip waits by default.
    await expect.poll(() => shows(tip(page, "publish")), { timeout: 300 }).toBe(true);

    const popup = await shown(tip(page, "publish"));
    const [anchor, panel] = await Promise.all([publish.boundingBox(), popup.boundingBox()]);

    expect(await popup.textContent()).toBe("Readers are told by mail");
    expect(panel?.x).toBeGreaterThanOrEqual((anchor?.x ?? 0) + (anchor?.width ?? 0));
    expect(await popup.locator('[id$="-arrow"]').count()).toBe(0);
  });
});
