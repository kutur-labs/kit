import type { Locator } from "playwright";

import { describe, expect, it } from "vitest";

import { schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

// The avatar beside a person's name in the demo's list.
const avatarOf = (demo: Locator, name: string) =>
  demo.getByRole("listitem").filter({ hasText: name }).locator("> span");

describe.each(schemes)("Avatar in the $colorScheme scheme", (scheme) => {
  it("shows the picture once the browser has loaded it, in place of the initials", async () => {
    const { page } = await open("/avatar", scheme);
    const ada = avatarOf(page.locator("#demo"), "Ada Lovelace");

    await ada.locator("img").waitFor();

    expect(await ada.locator("img").evaluate((image: HTMLImageElement) => image.complete)).toBe(
      true,
    );
    expect(await ada.textContent()).toBe("");
  });

  it("crops a picture wider than it is tall to the circle", async () => {
    const { page } = await open("/avatar", scheme);
    const ada = avatarOf(page.locator("#demo"), "Ada Lovelace");
    const image = ada.locator("img");

    await image.waitFor();

    const [circle, picture] = await Promise.all([ada.boundingBox(), image.boundingBox()]);

    expect(circle?.width).toBe(circle?.height);
    // The image fills the circle inside its hairline, and its 2:1 picture is cut, not squeezed.
    expect(picture?.width).toBe((circle?.width ?? 0) - 2);
    expect(picture?.height).toBe(picture?.width);
    expect(await image.evaluate((element) => getComputedStyle(element).objectFit)).toBe("cover");
  });

  it("keeps the initials for a person with no picture, and for a picture that fails", async () => {
    const { page } = await open("/avatar", scheme);
    const demo = page.locator("#demo");

    // Ada's picture has settled by now, so the other two have had as long to.
    await avatarOf(demo, "Ada Lovelace").locator("img").waitFor();

    for (const [name, initials] of [
      ["Grace Hopper", "GH"],
      ["Alan Turing", "AT"],
    ] as const) {
      const avatar = avatarOf(demo, name);

      await expect.poll(() => avatar.locator("img").count()).toBe(0);
      expect(await avatar.textContent()).toBe(initials);
    }
  });

  it("names an avatar that stands alone, by its picture or by its root", async () => {
    const { page } = await open("/avatar", scheme);
    const named = page.locator("#named");

    await named.getByRole("img", { name: "Ada Lovelace" }).waitFor();
    expect(await named.getByRole("img", { name: "Grace Hopper" }).textContent()).toBe("GH");
    // In the list the names stand beside the avatars, which then say nothing.
    expect(await page.locator("#demo").getByRole("img").count()).toBe(0);
  });

  it("sizes the restyled avatar and its initials", async () => {
    const { page } = await open("/avatar", scheme);
    const large = page.locator("#large").getByRole("img", { name: "Grace Hopper" });
    const small = page.locator("#named").getByRole("img", { name: "Grace Hopper" });

    const fontSize = (avatar: Locator) =>
      avatar
        .locator("span")
        .evaluate((element) => Number.parseFloat(getComputedStyle(element).fontSize));

    expect(await large.boundingBox()).toMatchObject({ width: 64, height: 64 });
    expect(await fontSize(large)).toBeGreaterThan(await fontSize(small));
  });
});
