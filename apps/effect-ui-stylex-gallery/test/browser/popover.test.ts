import type { Page } from "playwright";

import { describe, expect, it } from "vitest";

import {
  computed,
  contrast,
  dialogPopup,
  isFocused,
  openPopup,
  rgba,
  schemes,
  useGallery,
} from "./gallery.ts";

const { open } = useGallery();

const trigger = (page: Page, canvas = "#demo") =>
  page.locator(canvas).getByRole("button", { name: "Details" });

const opened = (page: Page, canvas = "#demo") =>
  openPopup(trigger(page, canvas), dialogPopup(page));

// @effect/ui-kit takes the popover's portal out of the page once the popup's exit has played.
const closed = (page: Page) => page.locator("main dialog").waitFor({ state: "detached" });

describe.each(schemes)("Popover in the $colorScheme scheme", (scheme) => {
  it("opens under its button's start, named by its title, with focus inside", async () => {
    const { page } = await open("/popover", scheme);

    expect(await page.locator("main dialog").count()).toBe(0);
    expect(await trigger(page).getAttribute("aria-expanded")).toBe("false");

    const popup = await opened(page);
    const [button, panel] = await Promise.all([trigger(page).boundingBox(), popup.boundingBox()]);

    // The trigger has an id of the demo's own, without which it would read "false" here.
    expect(await trigger(page).getAttribute("aria-expanded")).toBe("true");
    expect(
      await page
        .getByRole("dialog", {
          name: "Spring notes",
          description: "1,204 words, edited 12 minutes ago.",
        })
        .count(),
    ).toBe(1);
    // `align: "start"` and a `sideOffset` of 12.
    expect(panel?.x).toBeCloseTo(button?.x ?? 0, 0);
    expect(panel?.y).toBeCloseTo((button?.y ?? 0) + (button?.height ?? 0) + 12, 0);
    expect(await popup.evaluate((element) => element.contains(document.activeElement))).toBe(true);
  });

  it("points its arrow at the button, across the gap between the two", async () => {
    const { page } = await open("/popover", scheme);
    const popup = await opened(page);

    const [button, panel, arrow] = await Promise.all([
      trigger(page).boundingBox(),
      popup.boundingBox(),
      popup.locator('[id$="-arrow"]').boundingBox(),
    ]);

    const middle = (arrow?.y ?? 0) + (arrow?.height ?? 0) / 2;

    // The diamond is centred on the popup's top edge, so half of it stands in the gap.
    expect(middle).toBeCloseTo(panel?.y ?? 0, 0);
    expect(arrow?.y).toBeGreaterThan((button?.y ?? 0) + (button?.height ?? 0));
  });

  it("closes with Escape and gives focus back to the button", async () => {
    const { page } = await open("/popover", scheme);

    await opened(page);
    await page.keyboard.press("Escape");
    await closed(page);

    expect(await isFocused(trigger(page))).toBe(true);
    expect(await trigger(page).getAttribute("aria-expanded")).toBe("false");
  });

  it("closes with Done, with a press outside and with a second press on its button", async () => {
    const { page } = await open("/popover", scheme);

    await (await opened(page)).getByRole("button", { name: "Done" }).click();
    await closed(page);

    const popup = await opened(page);

    // A press inside keeps it.
    await popup.locator("p").click();
    expect(await popup.count()).toBe(1);
    await page.locator("h1").click();
    await closed(page);

    await opened(page);
    await trigger(page).click();
    await closed(page);
  });

  // The popup is in the top layer, outside the canvas: the layer's tokens are set on the popup
  // itself.
  it("draws the inverted popup dark on a light page and light on a dark one, and its text to match", async () => {
    const { page } = await open("/popover", scheme);
    const canvas = page.locator("#inverted");
    const popup = await opened(page, "#inverted");
    const surface = await rgba(page, await computed(popup, "background-color"));
    const behind = await rgba(page, await computed(canvas, "background-color"));

    expect(contrast(surface, behind)).toBeGreaterThan(10);
    expect(
      contrast(await rgba(page, await computed(popup.getByRole("heading"), "color")), surface),
    ).toBeGreaterThan(10);
    // The arrow is drawn inside the popup, so it reads the popup's tokens.
    expect(await computed(popup.locator('[id$="-arrow"]'), "background-color")).toBe(
      await computed(popup, "background-color"),
    );

    // The other popover keeps the page's colors.
    await page.keyboard.press("Escape");
    await closed(page);

    expect(await computed(await opened(page), "background-color")).toBe(
      await computed(page.locator("#demo"), "background-color"),
    );
  });
});
