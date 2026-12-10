// Runs in Node and opens Chromium with forced colors emulated, under a light palette and a dark
// one. The claim: the system colors a branch under `Cond.forcedColors` takes are those forced
// colors set to the user's palette, which Chromium draws otherwise under each palette, and no
// other. Firefox draws one palette under both, so it tells them apart from none.

import { afterAll, beforeAll, describe, expect, it } from "@effect/vitest";
import { chromium, type Browser } from "playwright";

import { forcedSystemColors, systemColors } from "../../src/internal/value.ts";

let browser: Browser | undefined;

beforeAll(async () => {
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser?.close();
});

// The color each system color computes to, under forced colors and a palette of a scheme.
const drawn = async (scheme: "light" | "dark"): Promise<Readonly<Record<string, string>>> => {
  const context = await (browser ?? expect.fail("No browser.")).newContext({
    forcedColors: "active",
    colorScheme: scheme,
  });

  try {
    const page = await context.newPage();

    await page.setContent(
      systemColors.map((name) => `<p id="${name}" style="color:${name}">${name}</p>`).join(""),
    );

    return await page.evaluate(
      (names) =>
        Object.fromEntries(
          names.map((name) => {
            const element = document.getElementById(name);

            return [name, element === null ? "" : getComputedStyle(element).color];
          }),
        ),
      [...systemColors],
    );
  } finally {
    await context.close();
  }
};

describe("the system colors of the user's palette", () => {
  it("are those Chromium draws otherwise under a light and a dark palette", async () => {
    const light = await drawn("light");
    const dark = await drawn("dark");

    expect(systemColors.every((name) => (light[name] ?? "") !== "")).toBe(true);
    expect(systemColors.filter((name) => light[name] !== dark[name])).toEqual([
      ...forcedSystemColors,
    ]);
  });
});
