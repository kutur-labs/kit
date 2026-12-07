// Separator against the production build.
import { describe, expect, it } from "vitest";

import { computed, schemes, useGallery } from "./gallery.ts";

const { open } = useGallery();

describe.each(schemes)("Separator in the $colorScheme scheme", (scheme) => {
  it("draws a hairline across its card, announced as a separator", async () => {
    const { page } = await open("/separator", scheme);
    const demo = page.locator("#demo");
    const line = demo.getByRole("separator").first();
    const card = demo.locator("> div");
    const padding = Number.parseFloat(await computed(card, "padding-left"));

    const [box, column] = await Promise.all([line.boundingBox(), card.boundingBox()]);

    expect(await line.getAttribute("aria-orientation")).toBe("horizontal");
    expect(box?.height).toBe(1);
    expect(box?.width).toBe((column?.width ?? 0) - 2 * padding);
  });

  it("stands a vertical separator as tall as its row, between the row's items", async () => {
    const { page } = await open("/separator", scheme);
    const demo = page.locator("#demo");
    const lines = demo.locator('[role="separator"][aria-orientation="vertical"]');
    const production = demo.getByText("Production", { exact: true });
    const row = production.locator("..");

    const [first, rowBox, left, right] = await Promise.all([
      lines.first().boundingBox(),
      row.boundingBox(),
      production.boundingBox(),
      demo.getByText("Preview", { exact: true }).boundingBox(),
    ]);

    expect(await lines.count()).toBe(2);
    expect(first?.width).toBe(1);
    expect(first?.height).toBe(rowBox?.height);
    expect(first?.x).toBeGreaterThan((left?.x ?? 0) + (left?.width ?? 0));
    expect(first?.x).toBeLessThan(right?.x ?? 0);
  });

  it("stretches the lines between the figures to their height", async () => {
    const { page } = await open("/separator", scheme);
    const stats = page.locator("#stats");
    const line = await stats.getByRole("separator").first().boundingBox();
    const figure = await stats.getByText("Deployments").locator("..").boundingBox();

    expect(line?.height).toBe(figure?.height);
  });

  it("leaves a decorative line out of the accessibility tree", async () => {
    const { page } = await open("/separator", scheme);
    const decorative = page.locator("#decorative");
    const line = decorative.locator('[role="none"]');

    expect(await decorative.getByRole("separator").count()).toBe(0);
    expect(await line.getAttribute("aria-orientation")).toBeNull();
    expect((await line.boundingBox())?.height).toBe(1);
  });
});
