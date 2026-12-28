// What the docs' browser tests share: the production build, opened in Chromium or in an engine a
// test launches, with the audit's host for the page.
//
// Vitest runs a file's tests one after another and its files side by side, and the suite was one
// file. Its tests are divided by what they open: pages-<name>.test.ts the site in one of the
// audit's variations, widths.test.ts the homepage at its breakpoints, reduced-motion.test.ts the
// homepage with a smooth scroll, hydration.test.ts what a page does while it loads, and
// examples.test.ts the component examples. Nothing is served: each page's requests are answered
// from the files of the build, so the files share no port, and each launches a Chromium of its
// own.
import { existsSync, globSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import * as Audit from "@kutur-kit/strict-css/Audit";
import { preset } from "@kutur-kit/ui/audit";
import { Effect, Layer, Schema } from "effect";
import { chromium, type Browser } from "playwright";
import { afterAll, beforeAll, expect } from "vitest";

const files = new URL("../.output/public/", import.meta.url);

// All frames share one compiled bundle. Decode its statements once for the whole file.
const manifest = await Schema.decodePromise(Schema.fromJsonString(Audit.Manifest))(
  await readFile(
    new URL("../public/examples/.vite/strict-css-statements.json", import.meta.url),
    "utf8",
  ),
);

const previewStatements = Layer.succeed(Audit.Statements)({
  read: Effect.succeed(Audit.StatementsRead.cases.Read.make({ manifest })),
});

const siteStatements = Audit.layerStatementsNone({
  because: "The docs use Sheet.css directly without the Vite compiler.",
});

// Every page of the site but the examples' frame.
export const routes = globSync("**/*.html", { cwd: files })
  .values()
  .filter((file) => !file.startsWith("examples/"))
  .map((file) => "/" + file.replace(/(?:^|\/)index\.html$/, "").replace(/\.html$/, ""))
  .toArray();

// Launches the file's Chromium for its tests, and returns what opens a page of the build in it.
export const useDocs = () => {
  let browser: Browser | undefined;

  beforeAll(async () => {
    browser = await chromium.launch();
  });

  afterAll(async () => {
    await browser?.close();
  });

  const launched = () => {
    if (browser === undefined) throw new Error("Open a page inside a test, after beforeAll ran.");

    return browser;
  };

  const open = (
    variation: Audit.Variation,
    path: string,
    // `missing` serves no script file: React never hydrates, and the audits, which run in the
    // page, still can.
    scripts: "normal" | "disabled" | "missing" | "after-paint" = "normal",
    engine: Browser = launched(),
  ) =>
    Effect.gen(function* () {
      const context = yield* Effect.acquireRelease(
        Effect.promise(() =>
          engine.newContext({ ...variation.context, javaScriptEnabled: scripts !== "disabled" }),
        ),
        (current) => Effect.promise(() => current.close()),
      );

      const page = yield* Effect.promise(() => context.newPage());

      const statements = path.startsWith("/examples/") ? previewStatements : siteStatements;

      const host = yield* Layer.build(
        Layer.merge(Audit.layerPlaywright(page, { defaults: [preset] }), statements),
      );

      const errors: string[] = [];

      page.on("pageerror", (error) => errors.push(error.message));
      const gate = Promise.withResolvers<void>();

      yield* Effect.promise(async () => {
        await page.route("https://docs.test/**", async (route) => {
          if (scripts === "after-paint" && route.request().resourceType() === "script")
            await gate.promise;

          const url = new URL(route.request().url());

          if (scripts === "missing" && url.pathname.endsWith(".js")) {
            await route.abort();

            return;
          }

          const file = new URL("." + url.pathname, files);
          const index = new URL(file.href.replace(/\/?$/, "/index.html"));
          const html = new URL(file.href + ".html");
          const target = [index, file, html].find((candidate) => existsSync(candidate));

          if (!target) {
            errors.push(url.pathname);
            await route.abort();

            return;
          }

          await route.fulfill({ path: fileURLToPath(target) });
        });
        page.setDefaultTimeout(10_000);

        if (scripts === "after-paint") {
          await page.goto("https://docs.test" + path, { waitUntil: "commit" });
          await page.waitForFunction(
            () => performance.getEntriesByName("first-contentful-paint").length > 0,
          );
        } else {
          await page.goto("https://docs.test" + path);
        }
      });

      const hydrate = Effect.promise(async () => {
        gate.resolve();
        await page.waitForLoadState("networkidle");
        await page.evaluate(() => document.fonts.ready);
      });

      yield* scripts === "after-paint"
        ? Audit.checkHydration(
            {
              root: "body",
              items: "h1, h2, .kit-home header, iframe, .kit-preview + *",
            },
            hydrate,
          ).pipe(Effect.provide(host), Effect.ensuring(Effect.sync(() => gate.resolve())))
        : Effect.promise(() => page.evaluate(() => document.fonts.ready));

      const check = (root = "body") =>
        Effect.gen(function* () {
          const findings = yield* Audit.run({ root }).pipe(Effect.provide(host));

          expect(findings).toEqual([]);
          expect(errors).toEqual([]);
        });

      return { page, check, errors, host, layout: Audit.layout.pipe(Effect.provide(host)) };
    });

  return { open };
};
