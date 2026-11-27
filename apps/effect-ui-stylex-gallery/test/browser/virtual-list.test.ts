import type { Locator, Page } from "playwright";

import { describe, expect, it } from "vitest";

import { isFocused, schemes, tabInto, useGallery } from "./gallery.ts";

const { open } = useGallery();

const viewport = (page: Page) => page.locator("#demo").getByRole("region", { name: "Issues" });

const status = (page: Page) => page.locator("#demo p").textContent();

// The first row whose top is inside the viewport.
const firstInView = (list: Locator) =>
  list.evaluate((element) => {
    const { top } = element.getBoundingClientRect();

    return (
      Array.from(element.querySelectorAll("li")).find(
        (row) => row.getBoundingClientRect().top >= top,
      )?.textContent ?? ""
    );
  });

describe.each(schemes)("VirtualList in the $colorScheme scheme", (scheme) => {
  it("draws the rows in view of ten thousand, in a list as tall as all of them", async () => {
    const { page } = await open("/virtual-list", scheme);
    const list = viewport(page);

    // The browser measured the list: the server's page says only how many there are.
    await expect.poll(() => status(page)).toBe("Issues 1 to 7 of 10,000.");
    expect(await list.getByRole("listitem").count()).toBeLessThan(40);
    // Ten thousand rows of 36px.
    expect(await list.evaluate((element) => element.scrollHeight)).toBe(360_000);
    expect(await list.getByRole("listitem").first().textContent()).toBe("Issue 1 Closed");
  });

  it("follows the scroll with the rows it draws and the range it reports", async () => {
    const { page } = await open("/virtual-list", scheme);
    const list = viewport(page);

    await expect.poll(() => status(page)).toBe("Issues 1 to 7 of 10,000.");
    await list.hover();
    // A hundred rows down.
    await page.mouse.wheel(0, 3600);

    await expect.poll(() => status(page)).toBe("Issues 101 to 107 of 10,000.");
    expect(await firstInView(list)).toBe("Issue 101 Open");
    expect(await list.getByText("Issue 1 Closed", { exact: true }).count()).toBe(0);
  });

  it("jumps to a row from a button, again after scrolling away, and back to the top", async () => {
    const { page } = await open("/virtual-list", scheme);
    const list = viewport(page);
    const jump = page.locator("#demo").getByRole("button", { name: "Go to issue 5,000" });

    await jump.click();
    await expect.poll(() => firstInView(list)).toBe("Issue 5,000 Open");
    await expect.poll(() => status(page)).toBe("Issues 5,000 to 5,006 of 10,000.");

    // The same row asked for twice: the second press scrolls back to it.
    await list.hover();
    await page.mouse.wheel(0, 3600);
    await expect.poll(() => firstInView(list)).toBe("Issue 5,100 Open");
    await jump.click();
    await expect.poll(() => firstInView(list)).toBe("Issue 5,000 Open");

    await page.locator("#demo").getByRole("button", { name: "Back to the top" }).click();
    await expect.poll(() => status(page)).toBe("Issues 1 to 7 of 10,000.");
    expect(await firstInView(list)).toBe("Issue 1 Closed");
  });

  it("takes focus from the keyboard, which then scrolls it", async () => {
    const { page } = await open("/virtual-list", scheme);
    const list = viewport(page);

    await expect.poll(() => status(page)).toBe("Issues 1 to 7 of 10,000.");
    await tabInto(page);
    expect(await isFocused(list)).toBe(true);

    await page.keyboard.press("End");
    await expect.poll(() => firstInView(list)).toMatch(/^Issue 9,99\d/);
  });
});
