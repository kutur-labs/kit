import { describe, expect, it } from "vitest";

import { computed, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

describe.each(schemes)("Separator in the $colorScheme scheme", (scheme) => {
  it("draws a hairline across its column, announced as a separator", async () => {
    const { page } = await open("/separator", scheme);
    const demo = page.locator("#demo");
    const line = demo.getByRole("separator").first();

    const [box, column] = await Promise.all([
      line.boundingBox(),
      demo.locator("> div").boundingBox(),
    ]);

    expect(await line.getAttribute("aria-orientation")).toBe("horizontal");
    expect(box?.height).toBe(1);
    expect(box?.width).toBe(column?.width);
  });

  it("stands a vertical separator as tall as its row, between the row's items", async () => {
    const { page } = await open("/separator", scheme);
    const demo = page.locator("#demo");
    const lines = demo.locator('[role="separator"][aria-orientation="vertical"]');
    const row = demo.locator("div", { has: page.getByText("Poems", { exact: true }) }).last();

    const [first, rowBox, poems, notes] = await Promise.all([
      lines.first().boundingBox(),
      row.boundingBox(),
      demo.getByText("Poems", { exact: true }).boundingBox(),
      demo.getByText("Notes", { exact: true }).boundingBox(),
    ]);

    expect(await lines.count()).toBe(2);
    expect(first?.width).toBe(1);
    expect(first?.height).toBe(rowBox?.height);
    expect(first?.x).toBeGreaterThan((poems?.x ?? 0) + (poems?.width ?? 0));
    expect(first?.x).toBeLessThan(notes?.x ?? 0);
  });

  it("leaves a decorative line out of the accessibility tree", async () => {
    const { page } = await open("/separator", scheme);
    const decorative = page.locator("#decorative");
    const line = decorative.locator('[role="none"]');

    expect(await decorative.getByRole("separator").count()).toBe(0);
    expect(await line.getAttribute("aria-orientation")).toBeNull();
    expect((await line.boundingBox())?.height).toBe(1);
  });

  it("draws the restyled line thicker, in another color than the theme's", async () => {
    const { page } = await open("/separator", scheme);
    const strong = page.locator("#strong").getByRole("separator");

    expect((await strong.boundingBox())?.height).toBe(2);
    expect(await computed(strong, "background-color")).not.toBe(
      await computed(page.locator("#demo").getByRole("separator").first(), "background-color"),
    );
  });
});
