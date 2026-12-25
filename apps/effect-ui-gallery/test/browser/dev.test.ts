// `vite dev`, started here on a free port: vite/server-rendering.ts renders each page through the
// server entry, and effectUi() links the stylesheets in the document it passes through
// Vite, so a page in dev paints styled before its scripts run, as the build's does.
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { chromium, request, type APIRequestContext, type Browser } from "playwright";
import { afterAll, beforeAll, describe, expect, inject, it, onTestFinished } from "vitest";

import { startVite, type DevServer } from "../run.ts";
import { hydration, isHydrated, isProblem, paths, recordHydration } from "./gallery.ts";

const gallery = fileURLToPath(new URL("../../", import.meta.url));

const vite = join(gallery, "node_modules/vite/bin/vite.js");

let browser: Browser | undefined;

let api: APIRequestContext | undefined;

let server: DevServer | undefined;

beforeAll(async () => {
  browser = await chromium.connect(inject("browserEndpoint"));
  api = await request.newContext();
  server = await startVite(vite, ["dev"], gallery);
}, 60_000);

afterAll(async () => {
  await browser?.close();
  await api?.dispose();
  await server?.stop();
});

const started = () => {
  if (browser === undefined || api === undefined || server === undefined) {
    throw new Error("The dev server or the browser did not start.");
  }

  const { url, output } = server;
  const requests = api;

  return {
    browser,
    url,
    output,
    get: (path: string) => requests.get(new URL(path, url).href, { failOnStatusCode: false }),
  };
};

describe("vite dev", () => {
  // src/document.ts links the looks itself, last as in the build, where dev adds the entry's after.
  it("links the entry's stylesheet and then the looks' in the document the server rendered", async () => {
    const answer = await started().get("/select");
    const html = await answer.text();
    const head = html.split("</head>")[0] ?? "";

    expect(answer.status()).toBe(200);
    expect(html).toContain('role="combobox"');
    expect(
      Array.from(head.matchAll(/<link rel="stylesheet" href="([^"]+)"/g), ([, href]) => href),
    ).toEqual(["/src/styles.css", "/@strict-css/sheet.css"]);
  });

  it("paints a page styled before its scripts run", async () => {
    const { browser, url } = started();
    const page = await browser.newPage();
    onTestFinished(() => page.close());

    // Every module, Vite's client included; the two stylesheets are no scripts, and the fonts
    // the entry's stylesheet imports are none either.
    await page.route(
      (requested) =>
        /\.ts$|^\/@(?!strict-css\/)|\/node_modules\/(?!.*\.(?:css|woff2)(?:$|\?))/.test(
          `${requested.pathname}${requested.search}`,
        ),
      (route) => route.abort(),
    );
    await page.goto(new URL("/button", url).href);

    const style = (selector: string, property: string) =>
      page
        .locator(selector)
        .evaluate(
          (element, property) => getComputedStyle(element).getPropertyValue(property),
          property,
        );

    expect(await page.locator("#root").getAttribute("data-hydrated")).toBeNull();
    // src/styles.css, which the entry imports.
    expect(await style("html", "font-family")).toContain("Geist Variable");
    // The looks' rules: the solid button's fill is its variant's, not a button's default.
    expect(await style('#demo button:text-is("Add one")', "background-color")).not.toBe(
      await style('#demo button:text-is("Ghost")', "background-color"),
    );
    expect(await style("#demo", "display")).toBe("grid");
  });

  it("hydrates the page as it rendered it and logs no error", async () => {
    const { browser, url } = started();
    const page = await browser.newPage();
    onTestFinished(() => page.close());
    const errors: Array<string> = [];
    page.on("console", (message) => {
      if (isProblem(message)) errors.push(message.text());
    });
    page.on("pageerror", (error) => errors.push(error.message));

    await page.addInitScript(recordHydration);
    await page.goto(new URL("/button", url).href);
    await page.waitForFunction(isHydrated);

    // The server and the browser compile the same sources apart, each in its own environment.
    expect(await hydration(page)).toEqual({ discarded: [], created: [], patched: [] });

    await page.locator("#demo").getByRole("button", { name: "Add one" }).click();
    await expect.poll(() => page.locator("#demo output").textContent()).toBe("Count: 1");
    expect(errors).toEqual([]);
  });

  // Effect UI checks a view in development alone, such as for two children of one component under
  // one key, and draws nothing of a component that fails. The production build has no such
  // check, so the tests of the build pass for a page that is empty here.
  it("draws every page on the server, with no error in the server's log", async () => {
    const { get, output } = started();

    const drawn = await Promise.all(
      paths.map(async (path) => {
        const answer = await get(path);

        return { path, status: answer.status(), drawn: (await answer.text()).includes("<h1") };
      }),
    );

    expect(paths.length).toBeGreaterThan(3);
    expect(drawn.filter(({ status, drawn }) => status !== 200 || !drawn)).toEqual([]);
    expect(
      output()
        .split("\n")
        .filter((line) => line.includes("ERROR")),
    ).toEqual([]);
  });

  it("answers a path that names no page with 404", async () => {
    expect((await started().get("/no-such-component")).status()).toBe(404);
  });
});
