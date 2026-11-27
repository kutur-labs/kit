import { describe, expect, it } from "vitest";

import { computed, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

describe.each(schemes)("Fieldset in the $colorScheme scheme", (scheme) => {
  it("names the group by its legend and each field by its label", async () => {
    const { page } = await open("/fieldset", scheme);
    const contact = page.locator("#demo").getByRole("group", { name: "Contact" });

    expect(await contact.getByRole("textbox").count()).toBe(2);
    expect(await contact.getByRole("textbox", { name: "Name" }).getAttribute("name")).toBe("name");
    expect(await contact.getByRole("textbox", { name: "Note" }).evaluate((el) => el.tagName)).toBe(
      "TEXTAREA",
    );
  });

  it("keeps what is typed into a field, and describes the field with it", async () => {
    const { page } = await open("/fieldset", scheme);
    const name = page.locator("#demo").getByRole("textbox", { name: "Name" });
    const description = page.locator(`[id="${await name.getAttribute("aria-describedby")}"]`);

    expect(await description.textContent()).toBe("How we address our answer.");

    await name.fill("Ada");

    await expect.poll(() => description.textContent()).toBe("We will write to Ada.");
    expect(await name.inputValue()).toBe("Ada");
  });

  it("disables every control of a disabled fieldset, and dims its legend", async () => {
    const { page } = await open("/fieldset", scheme);
    const delivery = page.locator("#disabled").getByRole("group", { name: /^Delivery/ });

    expect(await delivery.getByRole("textbox", { name: "City" }).isDisabled()).toBe(true);
    expect(await delivery.getByRole("textbox", { name: "Postcode" }).isDisabled()).toBe(true);
    expect(await delivery.getByRole("textbox", { name: "City" }).inputValue()).toBe("Kraków");
    // The legend alone dims: each field inside dims its own parts.
    expect(await computed(delivery.getByText(/^Delivery/), "opacity")).toBe("0.5");
    expect(await computed(page.locator("#demo").getByText("Contact"), "opacity")).toBe("1");
  });
});
