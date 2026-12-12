// What `vite build` wrote to dist/, read from disk and from the server global-setup.ts runs: the
// document, its stylesheet and the two bundles.
import { globSync, readFileSync } from "node:fs";
import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import * as Audit from "@kutur-kit/strict-css/Audit";
import { chromium, request } from "playwright";
import { describe, expect, inject, it, onTestFinished } from "vitest";

import { authoring } from "../run.ts";
import { loadServerEntry } from "../serve.ts";
import { computed, useGallery } from "./gallery.ts";

const { open } = useGallery();

const dist = fileURLToPath(new URL("../../dist/", import.meta.url));

const read = (path: string) => readFileSync(join(dist, path), "utf8");

const filesIn = (pattern: string) => globSync(pattern, { cwd: dist });

const documentAt = async (path: string) => {
  const api = await request.newContext();

  try {
    return await (await api.get(new URL(path, inject("galleryUrl")).href)).text();
  } finally {
    await api.dispose();
  }
};

const stylesheetsOf = (html: string) =>
  Array.from(
    html.matchAll(/<link rel="stylesheet"[^>]* href="([^"]+)"/g),
    ([, href]) => href ?? "",
  );

describe("the production build", () => {
  it("links the app's stylesheet and the looks', ahead of the script", async () => {
    const html = await documentAt("/button");
    const stylesheets = stylesheetsOf(html);

    expect(stylesheets).toHaveLength(2);
    expect(html.lastIndexOf('<link rel="stylesheet"')).toBeLessThan(
      html.indexOf('<script type="module"'),
    );

    const [app = "", looks = ""] = stylesheets.map((href) => read(join("client", href)));

    // src/styles.css with the reset it imports.
    expect(app.replaceAll(/\s/g, "")).toContain(
      "[hidden]:where(:not([hidden=until-found])){display:none!important",
    );
    // The looks' own stylesheet, which @kutur-kit/strict-css writes: its two layers, the page's
    // scheme, and the tokens with the pair of each scheme kept.
    expect(looks).toMatch(/^@layer sc,so;/);
    expect(looks).toContain("color-scheme:light dark");
    expect(looks).toMatch(/--\w+:light-dark\(#/);
    expect(app).not.toContain("@layer sc");
  });

  // What a style module is made with stays out of what ships: a bundle holds a look as its
  // classes, and neither the stylesheet's writer nor an error a style module throws.
  it("compiles every style module out of both bundles", () => {
    const bundles = [...filesIn("client/**/*.js"), ...filesIn("server/**/*.js")];

    expect(bundles.length).toBeGreaterThanOrEqual(2);
    expect(bundles.filter((file) => authoring.some((text) => read(file).includes(text)))).toEqual(
      [],
    );
  });

  // A host runs the entry without the workspace's node_modules.
  it("bundles the server entry with everything it imports", async () => {
    const directory = await mkdtemp(join(tmpdir(), "effect-ui-gallery-server-"));
    onTestFinished(() => rm(directory, { recursive: true, force: true }));
    await cp(join(dist, "server/fetch.js"), join(directory, "fetch.mjs"));

    const entry = await loadServerEntry(pathToFileURL(join(directory, "fetch.mjs")));
    const answer = await entry.fetch(new Request("http://localhost/select"));

    expect(answer.status).toBe(200);
    expect(await answer.text()).toContain('role="combobox"');
  });

  // The server's HTML carries every class, and the stylesheet is linked in the head, so the first
  // paint is the styled page: nothing waits for the script.
  it("paints a page styled before its script runs", async () => {
    const browser = await chromium.connect(inject("browserEndpoint"));
    onTestFinished(() => browser.close());
    const page = await browser.newPage();

    await page.route(/\.js$/, (route) => route.abort());
    await page.goto(new URL("/button", inject("galleryUrl")).href);

    const { page: hydrated } = await open("/button", Audit.variation("light"));
    const button = (name: string) => `#demo button:text-is("${name}")`;

    expect(await page.locator("#root").getAttribute("data-hydrated")).toBeNull();
    expect(await computed(page.locator("html"), "font-family")).toContain("Geist Variable");

    for (const property of ["background-color", "color", "min-height", "border-radius"]) {
      expect(await computed(page.locator(button("Add one")), property), property).toBe(
        await computed(hydrated.locator(button("Add one")), property),
      );
    }

    // The fill is the solid variant's, not a button's default.
    expect(await computed(page.locator(button("Add one")), "background-color")).not.toBe(
      await computed(page.locator(button("Ghost")), "background-color"),
    );
  });
});
