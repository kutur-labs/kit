import type { Locator } from "playwright";

import { describe, expect, it } from "vitest";

import { computed, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

// What a screen reader hears of a progress bar, and the text beside its label.
const read = async (bar: Locator) => ({
  now: await bar.getAttribute("aria-valuenow"),
  text: await bar.getAttribute("aria-valuetext"),
  shown: await bar.locator('span[aria-hidden="true"]').textContent(),
});

describe.each(schemes)("Progress in the $colorScheme scheme", (scheme) => {
  it("advances a quarter with each press up to done, and resets", async () => {
    const { page } = await open("/progress", scheme);
    const demo = page.locator("#demo");
    const upload = demo.getByRole("progressbar", { name: "Uploading poems.zip" });
    const advance = demo.getByRole("button", { name: "Advance" });

    expect(await read(upload)).toEqual({ now: "25", text: "25%", shown: "25%" });

    await advance.click();
    await expect.poll(() => read(upload)).toEqual({ now: "50", text: "50%", shown: "50%" });

    await advance.click();
    await advance.click();
    // Complete, the bar says so in place of the percentage, which a screen reader still hears.
    await expect.poll(() => read(upload)).toEqual({ now: "100", text: "100%", shown: "Done" });

    // A press past the end changes nothing.
    await advance.click();
    await demo.getByRole("button", { name: "Reset" }).click();
    await expect.poll(() => read(upload)).toEqual({ now: "0", text: "0%", shown: "0%" });
  });

  it("gives a bar without a value no place in its range, and sweeps its fill", async () => {
    const { page } = await open("/progress", scheme);

    const sync = page
      .locator("#indeterminate")
      .getByRole("progressbar", { name: "Syncing library" });

    const upload = page.locator("#demo").getByRole("progressbar", { name: "Uploading poems.zip" });

    const animation = (bar: Locator) =>
      computed(bar.locator("div > div"), "animation-iteration-count");

    expect(await read(sync)).toEqual({
      now: null,
      text: "Checking for changes",
      shown: "Checking for changes",
    });
    expect(await animation(sync)).toBe("infinite");
    // A bar with a value stands still.
    expect(await animation(upload)).toBe("1");
  });
});
