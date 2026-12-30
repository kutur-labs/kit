// Runs in Node and opens Chromium on `vite dev`: verifies that unused style modules are pruned,
// re-imported modules keep updating, queried imports hot-update on dependency edits, and moving
// an import restores the module's <style>.

import { writeFile } from "node:fs/promises";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "@effect/vitest";
import { chromium, type Browser, type Page } from "playwright";
import { createServer, type ViteDevServer } from "vite";

import { strictCss } from "../../src/Vite.ts";
import { cleared, copied } from "../compiler/app.ts";

const nothing = "export {};\n";

const importing = (
  specifier = "./box.css.ts",
) => `import * as Drawing from "@kutur-kit/strict-css/Drawing";

import { box } from ${JSON.stringify(specifier)};
import { wear } from "./probe.ts";

wear(Drawing.make(box)[0]);
`;

const box = `import * as Look from "@kutur-kit/strict-css/Look";

export const box = Look.make({ paddingInlineStart: "32px" });
`;

const boxFromGap = `import * as Look from "@kutur-kit/strict-css/Look";

import { gap } from "./gap.ts";

export const box = Look.make({ paddingInlineStart: gap });
`;

const gap = (value: string) => `export const gap = ${JSON.stringify(value)};\n`;

const pageOf = (name: string, more: Readonly<Record<string, string>> = {}) =>
  Object.fromEntries(
    Object.entries({
      "index.html": `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${name}</title>
  </head>
  <body>
    <div data-probe="box">box</div>
    <script type="module" src="./main.ts"></script>
  </body>
</html>
`,
      "main.ts": `import "./first.ts";
import "./second.ts";

if (import.meta.hot) import.meta.hot.accept();
`,
      "probe.ts": `export const wear = (classes: string): void => {
  const probe = document.querySelector('[data-probe="box"]');

  if (probe !== null) probe.className = classes;
};
`,
      "first.ts": importing(),
      "second.ts": nothing,
      "box.css.ts": box,
      ...more,
    }).map(([file, text]) => [`${name}/${file}`, text]),
  );

const apps = {
  ...pageOf("drop"),
  ...pageOf("shared", { "second.ts": importing() }),
  ...pageOf("reimport"),
  ...pageOf("queried", {
    "first.ts": importing("./box.css.ts?v=1"),
    "box.css.ts": boxFromGap,
    "gap.ts": gap("32px"),
  }),
  ...pageOf("moved"),
};

afterAll(cleared);

describe("pruning style modules in vite dev", () => {
  let root = "";
  let server: ViteDevServer | undefined;
  let browser: Browser | undefined;

  const origin = (): string => server?.resolvedUrls?.local[0] ?? expect.fail("No server URL.");

  const write = (file: string, content: string) => writeFile(path.join(root, file), content);

  const open = async (name: string): Promise<Page> => {
    const page = await (browser ?? expect.fail("No browser.")).newPage();

    await page.goto(`${origin()}${name}/`);
    await page
      .locator(`style[data-strict-css="${name}/box.css.ts"]`)
      .waitFor({ state: "attached" });
    await page.evaluate(() => document.documentElement.setAttribute("data-kept", ""));

    return page;
  };

  const sheetCount = (page: Page, name: string) =>
    page.locator(`style[data-strict-css="${name}/box.css.ts"]`).count();

  const padding = (page: Page) =>
    page
      .locator('[data-probe="box"]')
      .evaluate((element) => getComputedStyle(element).paddingInlineStart);

  beforeAll(async () => {
    root = await copied("pruned", apps);
    server = await createServer({
      configFile: false,
      root,
      logLevel: "silent",
      plugins: [strictCss()],
      server: { port: 0, host: "127.0.0.1" },
    });
    await server.listen();
    browser = await chromium.launch();
  }, 60_000);

  afterAll(async () => {
    await browser?.close();
    await server?.close();
  });

  it("removes a style module's <style> when its last importer drops it", async () => {
    const page = await open("drop");

    try {
      expect(await padding(page)).toBe("32px");
      await write("drop/first.ts", nothing);
      await expect.poll(() => sheetCount(page, "drop"), { timeout: 20_000 }).toBe(0);
      expect(await padding(page)).toBe("0px");
    } finally {
      await page.close();
    }
  });

  it("keeps a style module's <style> until its last importer drops it", async () => {
    const page = await open("shared");

    try {
      await write("shared/first.ts", nothing);
      // Give HMR a moment to settle before asserting the sheet stays attached.
      await page.waitForTimeout(300);
      expect(await sheetCount(page, "shared")).toBe(1);
      expect(await padding(page)).toBe("32px");

      await write("shared/second.ts", nothing);
      await expect.poll(() => sheetCount(page, "shared"), { timeout: 20_000 }).toBe(0);
    } finally {
      await page.close();
    }
  });

  it("re-attaches a pruned style module and keeps updating on edits", async () => {
    const page = await open("reimport");

    try {
      await write("reimport/first.ts", nothing);
      await expect.poll(() => sheetCount(page, "reimport"), { timeout: 20_000 }).toBe(0);

      await write("reimport/first.ts", importing());
      await expect.poll(() => sheetCount(page, "reimport"), { timeout: 20_000 }).toBe(1);
      await expect.poll(() => padding(page), { timeout: 20_000 }).toBe("32px");

      await write("reimport/box.css.ts", box.replace("32px", "48px"));
      await expect.poll(() => padding(page), { timeout: 20_000 }).toBe("48px");
      expect(await page.evaluate(() => document.documentElement.hasAttribute("data-kept"))).toBe(
        true,
      );
    } finally {
      await page.close();
    }
  });

  it("hot-updates a queried style module when a file it reads changes", async () => {
    const page = await open("queried");

    try {
      expect(await padding(page)).toBe("32px");
      await write("queried/gap.ts", gap("44px"));
      await expect.poll(() => padding(page), { timeout: 20_000 }).toBe("44px");
      expect(await page.evaluate(() => document.documentElement.hasAttribute("data-kept"))).toBe(
        true,
      );
    } finally {
      await page.close();
    }
  });

  it("restores a style module when its import moves from one module to another", async () => {
    const page = await open("moved");

    try {
      await write("moved/first.ts", nothing);
      await expect.poll(() => sheetCount(page, "moved"), { timeout: 20_000 }).toBe(0);

      await write("moved/second.ts", importing());
      await expect.poll(() => sheetCount(page, "moved"), { timeout: 20_000 }).toBe(1);
      await expect.poll(() => padding(page), { timeout: 20_000 }).toBe("32px");
    } finally {
      await page.close();
    }
  });
});
