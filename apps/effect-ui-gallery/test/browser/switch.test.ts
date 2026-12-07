// Switch against the production build: what a user does on its page, with the pointer and the
// keyboard, and what the compiled stylesheet draws there.
import { describe, expect, it } from "vitest";

import { isFocused, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

describe.each(schemes)("Switch in the $colorScheme scheme", (scheme) => {
  it("turns a setting on and off with a click, its label and Space", async () => {
    const { page } = await open("/switch", scheme);
    // Named by the label beside it, through aria-labelledby.
    const control = page.locator("#demo").getByRole("switch", { name: "Delete old drafts" });
    const checked = () => control.getAttribute("aria-checked");

    expect(await checked()).toBe("false");
    await control.click();
    await expect.poll(checked).toBe("true");
    await page.locator("#demo").getByText("Delete old drafts", { exact: true }).click();
    await expect.poll(checked).toBe("false");
    await control.press("Space");
    await expect.poll(checked).toBe("true");
    // The other setting kept its own value.
    expect(
      await page.getByRole("switch", { name: "Notifications" }).getAttribute("aria-checked"),
    ).toBe("true");
  });

  it("slides the thumb to the track's end once the switch is on", async () => {
    const { page } = await open("/switch", scheme);
    const control = page.locator("#demo").getByRole("switch", { name: "Delete old drafts" });
    const thumb = control.locator("span");

    const fromStart = async () => {
      const [track, box] = await Promise.all([control.boundingBox(), thumb.boundingBox()]);

      return (box?.x ?? 0) - (track?.x ?? 0);
    };

    const off = await fromStart();

    await control.click();
    // The track's content box is two thumbs wide, so the thumb moves by its own width.
    await expect.poll(fromStart).toBeCloseTo(off + ((await thumb.boundingBox())?.width ?? 0), 0);
  });

  it("leaves a disabled and a read-only switch as they are, the read-only one focusable", async () => {
    const { page } = await open("/switch", scheme);
    const states = page.locator("#states");
    const disabled = states.getByRole("switch", { name: /Two-factor/ });
    const readOnly = states.getByRole("switch", { name: /Beta features/ });

    // A click on the label would toggle a switch that took presses. Playwright waits for a
    // label's control to be enabled unless forced.
    await states.getByText(/Two-factor/).click({ force: true });
    await states.getByText(/Beta features/).click();
    await readOnly.press("Space");

    expect(await disabled.getAttribute("aria-checked")).toBe("true");
    expect(await readOnly.getAttribute("aria-checked")).toBe("false");
    expect(await isFocused(readOnly)).toBe(true);
    expect(await disabled.isDisabled()).toBe(true);
  });
});
