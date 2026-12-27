// What a kept report's screenshots rest on: a page's pixels say what it shows, and not how it came
// to show it.
import type { Locator } from "playwright";

import * as Audit from "@kutur-kit/strict-css/Audit";
import { expect, it } from "vitest";

import { useGallery } from "./gallery.ts";

const { open } = useGallery();

// The page once hydration put the pictures in, where the server's HTML has initials. Forced colors
// draw each avatar's edge as an outline, over the edge of its picture.
it("draws a page to the same pixels whether all of it was redrawn or a part", async () => {
  const { page } = await open("/avatar", Audit.variation("forced-colors-dark"));
  const pictures = page.locator("#demo img");
  const screenshot = () => page.screenshot({ scale: "css", animations: "disabled" });

  // Hidden for one screenshot and shown again, so what is under the locator is drawn anew.
  const redrawn = async (part: Locator) => {
    const show = (visibility: string) =>
      part.evaluateAll((elements, value) => {
        for (const element of elements) {
          if (element instanceof HTMLElement) element.style.visibility = value;
        }
      }, visibility);

    await show("hidden");
    const hidden = await screenshot();
    await show("");

    return { hidden, shown: await screenshot() };
  };

  await expect.poll(() => pictures.count()).toBe(3);

  const whole = await redrawn(page.locator("body"));
  const part = await redrawn(pictures);

  expect(part.hidden.equals(whole.shown)).toBe(false);
  expect(part.shown.equals(whole.shown)).toBe(true);
});
