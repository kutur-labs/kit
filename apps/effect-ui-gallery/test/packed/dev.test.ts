import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";

import { chromium, type Browser } from "playwright";
import { afterAll, beforeAll, describe, expect, inject, it, onTestFinished } from "vitest";

import { startVite, succeed, type DevServer } from "../run.ts";

const consumer = inject("consumer");

const vite = join(consumer, "node_modules/vite/bin/vite.js");

const guard =
  'StyleX did not compile @kutur-kit/effect-ui-stylex, or the package drawn with it, in this Vite or Vitest run. Add effectUiStylex() from "@kutur-kit/effect-ui-stylex/vite" to the plugins of the config that ran it, vitest.config.ts included, in place of any other StyleX plugin.';

let browser: Browser | undefined;

beforeAll(async () => {
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser?.close();
});

// Loads the app and returns what it logged, once it has drawn its button or a script threw.
// Network idleness would not do: on a slow CPU the network goes quiet while the browser still
// evaluates the module graph. An app that draws nothing is reported with what it logged and
// what its server printed, not as a timeout.
const errorsOn = async (server: DevServer) => {
  if (browser === undefined) throw new Error("The browser did not start.");
  const page = await browser.newPage();
  onTestFinished(() => page.close());
  const errors: Array<string> = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });

  const threw = new Promise<void>((resolve) => {
    page.on("pageerror", (error) => {
      errors.push(error.message);
      resolve();
    });
  });

  const button = page.getByRole("button", { name: "Delete project" });

  try {
    await page.goto(server.url);

    const drawn = await Promise.race([
      threw.then(() => false),
      button.waitFor({ timeout: 20_000 }).then(
        () => true,
        () => false,
      ),
    ]);

    return {
      errors: drawn || errors.length > 0 ? errors : [`The app drew nothing:\n${server.output()}`],
      // A drawn button's edge is a shadow, so it has no border; a bare one has the browser's 2px.
      edge: drawn
        ? await button.evaluate((element) => getComputedStyle(element).borderTopWidth)
        : "no button",
    };
  } finally {
    await page.close();
  }
};

// Each server runs alone: they share the app's dependency cache in node_modules/.vite.
describe("vite dev in an app that installed the packed packages", () => {
  // StyleX finds the packages to compile from the working directory's package.json, which a
  // server started elsewhere, as Alchemy's is, does not have.
  it("serves the app compiled and styled when Vite starts in the parent directory", async () => {
    const server = await startVite(vite, [consumer], dirname(consumer));

    try {
      expect(await errorsOn(server)).toEqual({ errors: [], edge: "0px" });
      // A first `vite dev` after an install: the server built its dependency cache as it started.
      expect(server.output()).toMatch(/optimiz/i);
      expect(
        readdirSync(join(consumer, "node_modules/.vite/deps")).filter((file) =>
          file.includes("kutur"),
        ),
      ).toEqual([]);
    } finally {
      await server.stop();
    }
  });

  // Every module of the components reaches their tokens, whose first import is the compile
  // guard, so the guard reports.
  //
  // Under StyleX's plugin alone, a server that starts with no dependency cache may never answer a
  // module: Vite holds its first pre-bundle until the modules requested as it starts have been
  // transformed, and StyleX's transform waits for the pre-bundle of what a module imports. No
  // wait after the server answers keeps a browser out of that, and the server builds no cache
  // until a browser asks. The guard is this test's subject, not the cold start, which is
  // StyleX's to fix: Vite builds the cache first, with no server, and the server starts on it.
  it("shows the compile guard in the browser when StyleX's own plugin replaces effectUiStylex()", async () => {
    const config = ["--config", "vite.stylex.config.ts"];

    await succeed(process.execPath, [vite, "optimize", "--force", ...config], consumer);

    const server = await startVite(vite, config, consumer, { dependencyCache: "kept" });

    try {
      expect((await errorsOn(server)).errors.join("\n")).toContain(guard);
      // The server found the cache whole: it built nothing as it started or as the page loaded.
      expect(server.output()).not.toMatch(/optimiz/i);
    } finally {
      await server.stop();
    }
  });
});
