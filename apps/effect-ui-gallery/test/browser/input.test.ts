// Input and Field against the production build: what a user does on their pages, and what the
// compiled stylesheet draws there.
import { describe, expect, it } from "vitest";

import { computed, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

describe.each(schemes)("Input in the $colorScheme scheme", (scheme) => {
  it("keeps the field and the button beside it still as its clear button comes and goes", async () => {
    const { page, errors } = await open("/input", scheme);
    const field = page.locator("#still").getByRole("textbox", { name: "Filter members" });
    const clear = page.locator("#still").getByRole("button", { name: "Clear the filter" });
    const invite = page.locator("#still").getByRole("button", { name: "Invite" });
    const places = async () => [await field.boundingBox(), await invite.boundingBox()];

    // In view first, so no press scrolls the page between two measures.
    await field.scrollIntoViewIfNeeded();

    const filled = await places();

    expect(await field.inputValue()).toBe("Lovelace");
    await clear.click();
    await expect.poll(() => field.inputValue()).toBe("");
    // Hidden, the button keeps its place and takes no press.
    await expect.poll(() => clear.isVisible()).toBe(false);
    expect(await places()).toEqual(filled);

    await field.fill("Hopper");
    await expect.poll(() => clear.isVisible()).toBe(true);
    expect(await places()).toEqual(filled);
    expect(errors).toEqual([]);
  });

  it("shows an error under a field once it is sent without an address, and takes it back", async () => {
    const { page, errors } = await open("/field", scheme);
    const email = page.locator("#error").getByRole("textbox", { name: "Email" });
    const resting = await computed(email, "box-shadow");

    expect(await page.locator("#error").getByRole("alert").count()).toBe(0);
    await page.locator("#error").getByRole("button", { name: "Continue" }).click();
    await expect
      .poll(() => page.locator("#error").getByRole("alert").textContent())
      .toBe("Enter an email address.");
    expect(await email.getAttribute("aria-invalid")).toBe("true");
    // The edge is the shadow's, and it changed with the field's state.
    expect(await computed(email, "box-shadow")).not.toBe(resting);

    await email.fill("ada@example.com");
    await expect.poll(() => page.locator("#error").getByRole("alert").count()).toBe(0);
    // Without the focus ring, which is a layer of the same shadow.
    await email.blur();
    expect(await computed(email, "box-shadow")).toBe(resting);
    expect(errors).toEqual([]);
  });
});
