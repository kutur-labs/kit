// Runs in Node. It builds one app with each statement of the schemes it draws (the plugin's
// option `schemes`), and opens each build in Chromium, Firefox and WebKit under a light and a
// dark system setting. The claims: a build reads the schemes stated alone, so a light app whose
// dark half fails builds and the same app of both schemes is refused; and the page draws what
// the build read, the schemes stated on the root, which an app's own choice on `<html>` sets
// over, whatever the system says. A region of the dark scheme in a light app is a surface of it:
// the build reads what lies there in that scheme, and the page draws it so.

import type { Server } from "node:http";

import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "@effect/vitest";
import { chromium, firefox, webkit, type Browser, type BrowserType, type Page } from "playwright";
import { build } from "vite";

import { strictCss, type Schemes } from "../../src/Vite.ts";
import { cleared, copied, refused } from "../compiler/app.ts";
import { serving } from "./pages.ts";

const engines = { chromium, firefox, webkit } satisfies Record<string, BrowserType>;

type Engine = keyof typeof engines;

// A page of white or black, by scheme, and a label on it. The label's colors are given: one pair
// fails in a scheme (#333333 on black is 1.66:1, #cccccc on white 1.61:1).
const styles = (label: string, chosen: boolean, region: boolean): string =>
  `import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";

export const ground = Surface.ground("builtGround", {
  fill: Css.lightDark("#ffffff", "#000000"),
  ink: Css.lightDark("#171717", "#ededed"),
});
export const html = Surface.page(ground);
export const label = Look.make({ color: ${label} });
${chosen ? `// The app's own choice of the dark scheme, on <html>.\nexport const dark = Surface.page(ground, { scheme: "dark" });\n` : ""}${region ? `// A region of the dark scheme.\nexport const night = Surface.make(ground, { label: "builtNight", fill: "#0b1220", ink: "#e5e7eb", scheme: "dark" });\n` : ""}`;

const main = (chosen: boolean, region: boolean): string =>
  `import { html, label${chosen ? ", dark" : ""}${region ? ", night" : ""} } from "./schemes.css.ts";

document.documentElement.className = String(${chosen ? 'location.hash === "#dark" ? dark : html' : "html"});
${region ? 'document.querySelector("#region").className = String(night);\ndocument.querySelector("#inner").className = String(label);\n' : ""}document.querySelector("#label").className = String(label);
`;

const index = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>schemes</title></head><body><p id="label">Label</p><div id="region"><p id="inner">Night</p></div><script type="module" src="/main.ts"></script></body></html>`;

// An app built to `dist/<name>`, under the schemes given.
const built = async (
  name: string,
  schemes: Schemes,
  label: string,
  chosen = false,
  region = false,
): Promise<string> => {
  const root = await copied(`schemes-${name}`, {
    "index.html": index,
    "main.ts": main(chosen, region),
    "schemes.css.ts": styles(label, chosen, region),
  });

  await build({
    configFile: false,
    root,
    base: "./",
    logLevel: "silent",
    plugins: [strictCss({ schemes })],
    build: { outDir: path.join(root, "dist") },
  });

  return path.join(root, "dist");
};

const failsDark = 'Css.lightDark("#171717", "#333333")';

const failsLight = 'Css.lightDark("#cccccc", "#ededed")';

const holds = 'Css.lightDark("#171717", "#ededed")';

const builds = new Map<string, { readonly origin: string; readonly server: Server }>();

const browsers = new Map<Engine, Browser>();

beforeAll(async () => {
  for (const [name, schemes, label, chosen, region] of [
    ["light", ["light"], failsDark, false, false],
    ["dark", ["dark"], failsLight, false, false],
    ["both", ["light", "dark"], holds, true, false],
    ["region", ["light"], holds, false, true],
  ] as const) {
    builds.set(name, await serving(await built(name, schemes, label, chosen, region)));
  }

  for (const name of ["chromium", "firefox", "webkit"] as const) {
    browsers.set(name, await engines[name].launch());
  }
}, 120_000);

afterAll(async () => {
  for (const browser of browsers.values()) await browser.close();

  for (const { server } of builds.values()) server.close();
  await cleared();
});

describe("a build of the schemes stated", () => {
  // A registered token is computed where it is set: its light-dark() at the root is the root's
  // light half inside the dark region. Chromium, Firefox and WebKit drew such a label #171717 on
  // the region's black, 1.17:1, on either system (scratchpad/verify-s2-schemes region-engines).
  it("refuses a registered token of light-dark() read in a region of the other scheme", async () => {
    const registered =
      'Token.registered("builtBrand", { fg: Css.lightDark("#171717", "#ededed") }).fg';

    const vars = 'Token.vars("builtVars", { fg: Css.lightDark("#171717", "#ededed") }).fg';

    const { message } = await refused(() =>
      built("registered-refused", ["light"], registered, false, true),
    );

    expect(message).toMatch(
      /^SC114 Unresolved: schemes\.css\.ts label, dark scheme, on the surface builtNight in schemes\.css\.ts: color builtBrand\.fg reads the registered token builtBrand\.fg, which is computed where it is set/,
    );
    await expect(built("vars-taken", ["light"], vars, false, true)).resolves.toMatch(/dist$/);
  });

  it("takes a light app whose dark half fails, and refuses it where both schemes are stated", async () => {
    const { message } = await refused(() => built("refused", ["light", "dark"], failsDark));

    expect(builds.has("light")).toBe(true);
    expect(message).toMatch(
      /^SC112 LowContrast: schemes\.css\.ts label, dark scheme, at rest, on the surface builtGround in schemes\.css\.ts, #000000: text color light-dark\(#171717,#333\) \(#333333\) on no fill of its own \(#000000\) is 1\.66:1/,
    );
  });

  it("takes a light app with a region of the dark scheme, and reads its dark half there", async () => {
    const { message } = await refused(() =>
      built("region-refused", ["light"], failsDark, false, true),
    );

    expect(builds.has("region")).toBe(true);
    expect(message).toMatch(
      /^SC112 LowContrast: schemes\.css\.ts label, dark scheme, at rest, on the surface builtNight in schemes\.css\.ts, #0b1220: text color light-dark\(#171717,#333\) \(#333333\) on no fill of its own \(#0b1220\)/,
    );
  });
});

// What a page draws: the root's computed scheme, the label's color, and whether the page's fill
// is painted white or black, by a screenshot of a corner beside one of a page of each.
const drawn = async (
  engine: Engine,
  system: "light" | "dark",
  name: string,
  hash = "",
): Promise<readonly [scheme: string, label: string, painted: string]> => {
  const page: Page = await (browsers.get(engine) ?? expect.fail("No browser.")).newPage({
    colorScheme: system,
    viewport: { width: 200, height: 100 },
  });

  try {
    const clip = { x: 0, y: 0, width: 4, height: 4 };

    const shot = async (html: string): Promise<Buffer> => {
      await page.setContent(html);

      return page.screenshot({ clip });
    };

    const white = await shot('<html style="background:#ffffff"></html>');
    const black = await shot('<html style="background:#000000"></html>');

    await page.goto(`${builds.get(name)?.origin ?? ""}/index.html${hash}`);
    await page.locator("#label[class]").waitFor({ state: "attached" });

    const [scheme, label] = await page.evaluate(() => [
      getComputedStyle(document.documentElement).colorScheme,
      getComputedStyle(document.querySelector("#label") ?? document.body).color,
    ]);

    const corner = await page.screenshot({ clip });

    return [
      scheme ?? "",
      label ?? "",
      corner.equals(white) ? "white" : corner.equals(black) ? "black" : "neither",
    ];
  } finally {
    await page.close();
  }
};

const ink = "rgb(23, 23, 23)";

const lightInk = "rgb(237, 237, 237)";

describe.each(["chromium", "firefox", "webkit"] as const)("a build drawn in %s", (engine) => {
  it("of the light scheme alone draws it, and the label's light half, on a dark system too", async () => {
    expect(await drawn(engine, "light", "light")).toEqual(["light", ink, "white"]);
    expect(await drawn(engine, "dark", "light")).toEqual(["light", ink, "white"]);
  });

  it("of the dark scheme alone draws it on a light system too", async () => {
    expect(await drawn(engine, "light", "dark")).toEqual(["dark", lightInk, "black"]);
    expect(await drawn(engine, "dark", "dark")).toEqual(["dark", lightInk, "black"]);
  });

  it("of the light scheme with a dark region draws the region dark on either system", async () => {
    for (const system of ["light", "dark"] as const) {
      const page: Page = await (browsers.get(engine) ?? expect.fail("No browser.")).newPage({
        colorScheme: system,
      });

      try {
        await page.goto(`${builds.get("region")?.origin ?? ""}/index.html`);
        await page.locator("#inner[class]").waitFor({ state: "attached" });

        expect(
          await page.evaluate(() =>
            ["html", "#label", "#region", "#inner"].map((selector) => {
              const style = getComputedStyle(document.querySelector(selector) ?? document.body);

              return `${style.colorScheme} ${style.color}`;
            }),
          ),
        ).toEqual([`light ${ink}`, `light ${ink}`, "dark rgb(229, 231, 235)", `dark ${lightInk}`]);
      } finally {
        await page.close();
      }
    }
  });

  it("of both follows the system, and the app's own choice on <html> over it", async () => {
    expect(await drawn(engine, "light", "both")).toEqual(["light dark", ink, "white"]);
    expect(await drawn(engine, "dark", "both")).toEqual(["light dark", lightInk, "black"]);
    expect(await drawn(engine, "light", "both", "#dark")).toEqual(["dark", lightInk, "black"]);
  });
});
