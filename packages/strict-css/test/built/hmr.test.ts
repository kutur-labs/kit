// Runs in Node and opens Chromium, Firefox and WebKit on `vite dev`. The claim: an edit of a
// token's default, of a look and of a theme is drawn with no reload of the page.

import { readFile } from "node:fs/promises";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "@effect/vitest";
import { chromium, firefox, webkit, type Browser, type Page } from "playwright";
import { createServer, type ViteDevServer } from "vite";

import { strictCss } from "../../src/Vite.ts";
import { cleared, copied } from "../compiler/app.ts";
import { connected, edits, type Edits } from "./edits.ts";

const engines = { chromium, firefox, webkit };

afterAll(cleared);

describe.each(["chromium", "firefox", "webkit"] as const)("%s", (name) => {
  let root = "";
  let server: ViteDevServer | undefined;
  let browser: Browser | undefined;
  let page: Page | undefined;
  let files: Edits | undefined;

  const tab = (): Page => page ?? expect.fail("No page.");

  const edited = async (file: string, from: string, to: string): Promise<void> => {
    const whole = path.join(root, file);
    const text = await readFile(whole, "utf8");

    expect(text).toContain(from);
    await (files ?? expect.fail("No server.")).written(whole, text.replace(from, to));
  };

  // Waits until a probe's computed property is a value. A page that never draws it times out.
  const computed = (probe: string, property: string, value: string) =>
    tab().waitForFunction(
      ([selector, each, wanted]) => {
        const element = document.querySelector(`[data-probe="${selector}"]`);

        return (
          element !== null && getComputedStyle(element).getPropertyValue(each ?? "") === wanted
        );
      },
      [probe, property, value] as const,
      { timeout: 20_000 },
    );

  // A mark on the document's root, which no render writes: a reload would lose it.
  const kept = (): Promise<boolean> =>
    tab().evaluate(() => document.documentElement.hasAttribute("data-kept"));

  beforeAll(async () => {
    root = await copied(`hmr-${name}`);

    server = await createServer({
      configFile: false,
      root,
      // The copy's own: with none named, every copy's server writes the dependencies it bundles
      // to the package's one folder, and a server that bundles there while a page of another
      // loads takes that page's dependencies from under it.
      cacheDir: path.join(root, "node_modules/.vite"),
      logLevel: "silent",
      plugins: [strictCss()],
      server: { port: 0, host: "127.0.0.1" },
    });

    await server.listen();
    files = edits(server);
    browser = await engines[name].launch();
    page = await browser.newPage();

    const ready = connected(page);

    await page.goto(server.resolvedUrls?.local[0] ?? "");
    await ready;
    await computed("card", "padding-inline-start", "32px");
    await page.evaluate(() => {
      document.documentElement.setAttribute("data-kept", "");
    });
  });

  afterAll(async () => {
    await browser?.close();
    await server?.close();
  });

  it("draws an edited token default with no reload", async () => {
    await computed("card", "background-color", "rgb(240, 240, 240)");
    await edited("tokens.css.ts", 'bg: "#f0f0f0"', 'bg: "#e0e0e0"');
    await computed("card", "background-color", "rgb(224, 224, 224)");

    expect(await kept()).toBe(true);
  });

  it("draws an edited look with no reload", async () => {
    await edited("page.css.ts", 'paddingInline: "32px"', 'paddingInline: "40px"');
    await computed("card", "padding-inline-start", "40px");

    expect(await kept()).toBe(true);
  });

  it("draws an edited theme with no reload", async () => {
    await edited("page.css.ts", "fill: wash(20)", "fill: tone.base");
    await computed("large", "background-color", "rgb(124, 58, 237)");
    await edited("page.css.ts", 'base: "#7c3aed"', 'base: "#00aa00"');
    await computed("large", "background-color", "rgb(0, 170, 0)");
    await computed("bar", "background-color", "rgb(0, 104, 214)");

    expect(await kept()).toBe(true);
  });
});
