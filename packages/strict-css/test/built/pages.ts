// The fixture app built four ways, served from one address, and what a browser computes for
// each element the app names with `data-probe`.
import type { Page } from "playwright";

import { readFile, writeFile } from "node:fs/promises";
import { createServer, type Server } from "node:http";
import path from "node:path";

import { Predicate } from "effect";
import { build } from "vite";

import { strictCss } from "../../src/Vite.ts";
import { both, served } from "../compiler/app.ts";

const types = new Map([
  [".html", "text/html"],
  [".js", "text/javascript"],
  [".css", "text/css"],
  [".json", "application/json"],
]);

/** Serves a directory. Returns the address and the server. */
export const serving = async (
  directory: string,
): Promise<{ readonly origin: string; readonly server: Server }> => {
  const server = createServer((request, response) => {
    const file = path.join(directory, new URL(request.url ?? "/", "http://x").pathname);

    readFile(file).then(
      (body) => {
        response.setHeader("Content-Type", types.get(path.extname(file)) ?? "text/plain");
        response.end(body);
      },
      () => {
        response.statusCode = 404;
        response.end();
      },
    );
  });

  await new Promise<void>((done) => {
    server.listen(0, "127.0.0.1", done);
  });

  const address = server.address();

  if (address === null || Predicate.isString(address)) throw new Error("The server has no port.");

  return { origin: `http://127.0.0.1:${address.port}`, server };
};

/**
 * Builds the app under `root/dist`:
 *
 * - `plain/`: no plugin. The style modules run in the page and write their own `<style>`.
 * - `short/`: the plugin, as one app with its server entry; short names.
 * - `hash/`: the plugin with hashed names.
 * - `short/static.html`: the server entry's HTML and a link to the stylesheet. No script.
 */
export const built = async (root: string): Promise<void> => {
  const page = (outDir: string, plugins: ReadonlyArray<ReturnType<typeof strictCss>>) =>
    build({
      configFile: false,
      root,
      base: `/${outDir}/`,
      logLevel: "silent",
      plugins: [...plugins],
      build: { outDir: `dist/${outDir}` },
    });

  await page("plain", []);
  await page("hash", [strictCss({ names: "hash" })]);

  const app = await both(root, {}, "/short/");
  const { render, href } = await served(app.server);

  await writeFile(
    path.join(root, "dist/short/static.html"),
    `<!doctype html><html lang="en"><head><meta charset="utf-8" /><title>strict-css fixture</title><link rel="stylesheet" href="${href}"></head><body><div id="root">${await render()}</div></body></html>`,
  );
};

/** What is read of a probe: every computed property of it and of its `::before`. */
export interface Probe {
  readonly self: ReadonlyArray<readonly [string, string]>;
  readonly before: ReadonlyArray<readonly [string, string]>;
}

/** One computed property of what was read, or `undefined`. */
export const valueOf = (
  read: ReadonlyArray<readonly [string, string]> | undefined,
  property: string,
): string | undefined => read?.find(([name]) => name === property)?.[1];

/**
 * The computed style of every probe on a page, by the probe's name. Custom properties and the
 * names of keyframes are left out: a build chooses those names, and what they come to is in the
 * other properties.
 */
export const drawn = async (page: Page, address: string): Promise<ReadonlyMap<string, Probe>> => {
  await page.goto(address);
  await page.waitForSelector('[data-probe="cell"]', { state: "attached" });

  const probes = await page.evaluate(() => {
    const read = (element: Element, pseudo: string | null) => {
      const computed = getComputedStyle(element, pseudo);

      return Array.from(
        computed,
        (name) => [name, computed.getPropertyValue(name)] as const,
      ).filter(([name]) => !name.startsWith("--") && name !== "animation-name");
    };

    return Array.from(
      document.querySelectorAll("[data-probe]"),
      (element) =>
        [
          element.getAttribute("data-probe") ?? "",
          { self: read(element, null), before: read(element, "::before") },
        ] as const,
    );
  });

  return new Map(probes);
};
