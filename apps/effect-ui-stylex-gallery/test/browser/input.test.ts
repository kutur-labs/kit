import { describe, expect, it } from "vitest";

import { isFocused, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

describe.each(schemes)("Input in the $colorScheme scheme", (scheme) => {
  it("marks an email without an @ invalid, with its error, until one is typed", async () => {
    const { page } = await open("/input", scheme);
    const demo = page.locator("#demo");
    const email = demo.getByRole("textbox", { name: "Email" });
    const error = demo.getByText("An email address has an @ in it.");

    expect(await email.getAttribute("aria-invalid")).toBeNull();
    expect(await error.count()).toBe(0);

    await email.pressSequentially("ada");

    await expect.poll(() => email.getAttribute("aria-invalid")).toBe("true");
    expect(await error.isVisible()).toBe(true);
    expect(await email.inputValue()).toBe("ada");

    await email.pressSequentially("@example.com");

    await expect.poll(() => error.count()).toBe(0);
    expect(await email.getAttribute("aria-invalid")).toBeNull();
    expect(await email.inputValue()).toBe("ada@example.com");
  });

  it("points the email at its description", async () => {
    const { page } = await open("/input", scheme);
    const email = page.locator("#demo").getByRole("textbox", { name: "Email" });
    const described = (await email.getAttribute("aria-describedby")) ?? "";

    expect(await page.locator(`[id="${described.split(" ")[0] ?? ""}"]`).textContent()).toBe(
      "We write once a month.",
    );
  });

  it("says what the search field holds as it is typed", async () => {
    const { page } = await open("/input", scheme);
    const demo = page.locator("#demo");
    const search = demo.getByRole("searchbox", { name: "Search" });

    expect(await demo.locator("output").textContent()).toBe("Nothing searched yet.");

    await search.pressSequentially("sonnets");

    await expect.poll(() => demo.locator("output").textContent()).toBe("Searching for “sonnets”.");
    // The other field kept its own value.
    expect(await demo.getByRole("textbox", { name: "Email" }).inputValue()).toBe("");
  });

  it("keeps a read-only input in the tab order and out of editing, and disables the other", async () => {
    const { page } = await open("/input", scheme);
    const states = page.locator("#states");
    const handle = states.getByRole("textbox", { name: /^Handle/ });
    const invite = states.getByRole("textbox", { name: /^Invite code/ });

    await handle.focus();

    expect(await isFocused(handle)).toBe(true);
    expect(await handle.isEditable()).toBe(false);
    expect(await handle.inputValue()).toBe("reader");
    expect(await invite.isDisabled()).toBe(true);
    // The fields above take typing.
    expect(await page.locator("#demo").getByRole("searchbox").isEditable()).toBe(true);
  });
});
