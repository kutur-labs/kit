// Runs in Node and opens Chromium with forced colors emulated, under a light palette and a dark
// one. The claims: the system colors a branch under `Cond.forcedColors` takes are those forced
// colors set to the user's palette, which Chromium draws otherwise under each palette, and no
// other. Firefox draws one palette under both, so it tells them apart from none. And the fill of
// text is painted in the user's colors there, in Chromium and Firefox, so a look needs no answer
// for it: what is read is the pixels, since Chromium's getComputedStyle keeps the author's fill.

import type { Rgba } from "../../src/internal/color.ts";

import { afterAll, beforeAll, describe, expect, it } from "@effect/vitest";
import { chromium, firefox, type Browser, type BrowserType } from "playwright";

import { firefoxPalette, linuxChromium, macChromium } from "../../src/internal/contrast.ts";
import { forcedSystemColors, systemColors } from "../../src/internal/value.ts";

let browser: Browser | undefined;

beforeAll(async () => {
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser?.close();
});

// The color each system color computes to, under forced colors and a palette of a scheme.
const drawn = async (
  scheme: "light" | "dark",
  by: Browser | undefined = browser,
): Promise<Readonly<Record<string, string>>> => {
  const context = await (by ?? expect.fail("No browser.")).newContext({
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
  // The build's check reads a ring of a system color over a fill of one in these palettes
  // (internal/contrast.ts `forcedPalettes`): what it reads is what Chromium and Firefox draw.
  it("are the palettes the build's check of a ring reads", async () => {
    const [light = {}, dark = {}] = process.platform === "linux" ? linuxChromium : macChromium;

    const css = (palette: Readonly<Record<string, Rgba>>) =>
      Object.fromEntries(
        Object.entries(palette).map(([name, [r, g, b, a]]) => [
          name,
          a === 1 ? `rgb(${r}, ${g}, ${b})` : `rgba(${r}, ${g}, ${b}, ${a})`,
        ]),
      );

    const lower = (drawn: Readonly<Record<string, string>>) =>
      Object.fromEntries(
        Object.entries(drawn).flatMap(([name, color]) =>
          name.toLowerCase() in light ? [[name.toLowerCase(), color]] : [],
        ),
      );

    expect(lower(await drawn("light"))).toEqual(css(light));
    expect(lower(await drawn("dark"))).toEqual(css(dark));
  });

  // Firefox draws one palette under both schemes, which the build reads too: its Highlight is
  // 2.94:1 on its Canvas (round neon M2).
  it("match Firefox's palette in both schemes", async () => {
    const launched = await firefox.launch();

    try {
      const css = Object.fromEntries(
        Object.entries(firefoxPalette).map(([name, [r, g, b]]) => [name, `rgb(${r}, ${g}, ${b})`]),
      );

      const lower = (seen: Readonly<Record<string, string>>) =>
        Object.fromEntries(
          Object.entries(seen).flatMap(([name, color]) =>
            name.toLowerCase() in firefoxPalette ? [[name.toLowerCase(), color]] : [],
          ),
        );

      expect(lower(await drawn("light", launched))).toEqual(css);
      expect(lower(await drawn("dark", launched))).toEqual(css);
    } finally {
      await launched.close();
    }
  });

  it("are those Chromium draws otherwise under a light and a dark palette", async () => {
    const light = await drawn("light");
    const dark = await drawn("dark");

    expect(systemColors.every((name) => (light[name] ?? "") !== "")).toBe(true);
    expect(systemColors.filter((name) => light[name] !== dark[name])).toEqual([
      ...forcedSystemColors,
    ]);
  });
});

// Bold text in a fill, as a key and in paused keyframes, and the same text with no fill.
const filled = (fill: string): string =>
  `<style>@keyframes k{from,to{-webkit-text-fill-color:${fill}}}</style>` +
  `<p style="font:bold 40px/1 sans-serif;margin:8px;-webkit-text-fill-color:${fill}">XXXX</p>` +
  `<p style="font:bold 40px/1 sans-serif;margin:8px;animation:k 100s paused">XXXX</p>`;

// Whether each fill is painted as no fill is, with forced colors active or not.
const painted = async (
  engine: BrowserType,
  forcedColors: "active" | "none",
): Promise<ReadonlyArray<boolean>> => {
  const launched = await engine.launch();

  try {
    const page = await launched.newPage({
      forcedColors,
      colorScheme: "light",
      viewport: { width: 240, height: 120 },
    });

    const shot = async (html: string): Promise<string> => {
      await page.setContent(html);

      return (await page.screenshot()).toString("base64");
    };

    const plain = await shot(filled("currentColor"));
    const fills = ["rgb(255, 0, 0)", "transparent", "#ffffff"];
    const shots: Array<string> = [];

    for (const fill of fills) shots.push(await shot(filled(fill)));

    return shots.map((each) => each === plain);
  } finally {
    await launched.close();
  }
};

describe("the fill of text under forced colors", () => {
  it.each([
    ["Chromium", chromium],
    ["Firefox", firefox],
  ] as const)(
    "is painted in the user's colors in %s, and in the author's without",
    async (_, engine) => {
      expect(await painted(engine, "active")).toEqual([true, true, true]);
      expect(await painted(engine, "none")).toEqual([false, false, false]);
    },
  );
});
