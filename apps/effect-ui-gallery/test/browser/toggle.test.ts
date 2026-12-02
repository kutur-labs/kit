// Toggle against the production build: what a user does on its page, with the pointer and the
// keyboard, and what the compiled stylesheet draws there.
import { describe, expect, it } from "vitest";

import { computed, isFocused, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

describe.each(schemes)("Toggle in the $colorScheme scheme", (scheme) => {
  it("presses and releases with a click, Enter and Space, and formats the sample", async () => {
    const { page } = await open("/toggle", scheme);
    const demo = page.locator("#demo");
    const italic = demo.getByRole("button", { name: "Italic" });
    const sample = demo.locator("p");
    const pressed = () => italic.getAttribute("aria-pressed");

    expect(await pressed()).toBe("false");
    expect(await computed(sample, "font-style")).toBe("normal");

    await italic.click();
    await expect.poll(pressed).toBe("true");
    expect(await computed(sample, "font-style")).toBe("italic");

    await italic.press("Enter");
    await expect.poll(pressed).toBe("false");
    await italic.press("Space");
    await expect.poll(pressed).toBe("true");
  });

  it("keeps each toggle's state apart from the other's", async () => {
    const { page } = await open("/toggle", scheme);
    const demo = page.locator("#demo");
    const bold = demo.getByRole("button", { name: "Bold" });
    const sample = demo.locator("p");
    const weightWhilePressed = Number(await computed(sample, "font-weight"));

    expect(await bold.getAttribute("aria-pressed")).toBe("true");
    await bold.click();
    await expect.poll(() => bold.getAttribute("aria-pressed")).toBe("false");

    expect(Number(await computed(sample, "font-weight"))).toBeLessThan(weightWhilePressed);
    expect(await demo.getByRole("button", { name: "Italic" }).getAttribute("aria-pressed")).toBe(
      "false",
    );
    expect(await page.locator("#pill").getByRole("button").getAttribute("aria-pressed")).toBe(
      "false",
    );
  });

  it("gives a pressed toggle a fill of its own", async () => {
    const { page } = await open("/toggle", scheme);
    const demo = page.locator("#demo");

    const fills = await Promise.all(
      ["Bold", "Italic"].map((name) =>
        computed(demo.getByRole("button", { name }), "background-color"),
      ),
    );

    expect(fills[0]).not.toBe(fills[1]);
  });

  it("takes a disabled toggle out of the tab order and leaves it as it is", async () => {
    const { page } = await open("/toggle", scheme);
    const disabled = page.locator("#disabled").getByRole("button");

    expect(
      await disabled.evaluateAll((buttons) => buttons.map((b) => b.matches(":disabled"))),
    ).toEqual([true, true]);
    // From the last control before the example, Tab passes both toggles.
    await page.locator("#looks").getByRole("button", { name: "Mute" }).focus();
    await page.keyboard.press("Tab");
    expect(await isFocused(page.locator("#pill").getByRole("button"))).toBe(true);

    // A disabled button takes no click, so the event is sent to it as a script would.
    await disabled.first().dispatchEvent("click");
    await disabled.last().dispatchEvent("click");
    expect(
      await disabled.evaluateAll((buttons) => buttons.map((b) => b.getAttribute("aria-pressed"))),
    ).toEqual(["true", "false"]);
  });

  it("presses the restyled toggle, a pill", async () => {
    const { page } = await open("/toggle", scheme);
    const pill = page.locator("#pill").getByRole("button", { name: "Unread only" });

    await pill.click();
    await expect.poll(() => pill.getAttribute("aria-pressed")).toBe("true");

    const [radius, height] = await Promise.all([
      computed(pill, "border-top-left-radius"),
      pill.boundingBox().then((box) => box?.height ?? 0),
    ]);

    // Round all the way: the radius is at least half the pill's height.
    expect(Number.parseFloat(radius)).toBeGreaterThanOrEqual(height / 2);
  });
});
