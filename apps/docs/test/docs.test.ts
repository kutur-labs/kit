import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import { describe, expect, it } from "@effect/vitest";
import * as Audit from "@kutur-kit/strict-css/Audit";
import { preset } from "@kutur-kit/ui/audit";
import { Effect, Layer, Schema } from "effect";
import { chromium, type Browser } from "playwright";
import { afterAll, beforeAll } from "vitest";

import { entries } from "../../effect-ui-gallery/src/catalog.ts";

let browser: Browser;

beforeAll(async () => {
  browser = await chromium.launch();
});

afterAll(async () => {
  await browser.close();
});

const files = new URL("../.output/public/", import.meta.url);

// All frames share one compiled bundle. Decode its statements once for the whole suite.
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

const open = (variation: Audit.Variation, path: string, javaScriptEnabled = true) =>
  Effect.gen(function* () {
    const context = yield* Effect.acquireRelease(
      Effect.promise(() => browser.newContext({ ...variation.context, javaScriptEnabled })),
      (current) => Effect.promise(() => current.close()),
    );

    const page = yield* Effect.promise(() => context.newPage());

    const statements = path.startsWith("/examples/") ? previewStatements : siteStatements;

    const host = yield* Layer.build(
      Layer.merge(Audit.layerPlaywright(page, { defaults: [preset] }), statements),
    );

    const errors: string[] = [];

    page.on("pageerror", (error) => errors.push(error.message));
    yield* Effect.promise(async () => {
      await page.route("https://docs.test/**", async (route) => {
        const url = new URL(route.request().url());
        const file = new URL("." + url.pathname, files);
        const index = new URL(file.href.replace(/\/?$/, "/index.html"));
        const target = existsSync(index) ? index : file;

        if (!existsSync(target)) {
          errors.push(url.pathname);
          await route.abort();

          return;
        }

        await route.fulfill({ path: fileURLToPath(target) });
      });
      page.setDefaultTimeout(10_000);
      await page.goto("https://docs.test" + path);
      await page.evaluate(() => document.fonts.ready);
    });

    const check = (root = "body") =>
      Effect.gen(function* () {
        const findings = yield* Audit.run({ root }).pipe(Effect.provide(host));

        expect(findings).toEqual([]);
        expect(errors).toEqual([]);
      });

    return { page, check };
  });

it.effect("disables the playground before JavaScript loads", () =>
  Effect.gen(function* () {
    const { page } = yield* open(Audit.variations[0], "/docs/guides/storage", false);
    const run = page.getByRole("button", { name: "Run example" });
    expect(yield* Effect.promise(() => run.isDisabled())).toBe(true);
  }),
);

describe.each(Audit.variations)("docs in $name", (variation) => {
  it.effect("audits the homepage and its action sizes", () =>
    Effect.gen(function* () {
      const { page, check } = yield* open(variation, "/");
      const header = page.locator(".kit-home header");

      for (const name of ["Documentation", "GitHub"]) {
        const link = header.getByRole("link", { name, exact: true });
        const box = yield* Effect.promise(() => link.boundingBox());

        expect(box?.height).toBe(variation.context.hasTouch ? 44 : 32);
      }

      yield* check();
    }),
  );

  it.effect("audits the docs index", () =>
    Effect.gen(function* () {
      const { check } = yield* open(variation, "/docs");
      yield* check();
    }),
  );

  it.effect.each(["permissions", "storage"])("audits the %s playground after a run", (guide) =>
    Effect.gen(function* () {
      const { page, check } = yield* open(variation, "/docs/guides/" + guide);
      yield* Effect.promise(async () => {
        await page.getByRole("button", { name: "Run example" }).click();
        await page.locator("output").filter({ hasText: "Saved" }).waitFor();
      });
      yield* check();
    }),
  );

  it.effect("audits the component reference with a working embedded example", () =>
    Effect.gen(function* () {
      const { page, check } = yield* open(variation, "/docs/effect-ui/components/actions");
      yield* Effect.promise(async () => {
        const example = page.frameLocator('iframe[title="Button examples"]');
        await example.getByRole("button", { name: "Add one" }).click();
        await example.getByText("Count: 1").waitFor();
      });
      yield* check();
    }),
  );

  // Audit.run reads a single document. Open each frame URL directly to inspect its controls.
  it.effect.each(entries)("audits the $title preview", ({ page: slug, title }) =>
    Effect.gen(function* () {
      const { page, check } = yield* open(variation, "/examples/?page=" + slug);
      yield* Effect.promise(() => page.locator("section:visible figcaption code").waitFor());
      expect(yield* Effect.promise(() => page.title())).toBe(title);
      yield* check();
    }),
  );

  it.effect("audits the expanded navigation", () =>
    Effect.gen(function* () {
      const { page, check } = yield* open(variation, "/docs");
      const mobile = variation.context.viewport.width < 768;
      yield* Effect.promise(async () => {
        if (mobile) await page.getByRole("button", { name: "Open Sidebar" }).click();
        await page.getByRole("button", { name: "Kutur UI", exact: true }).click();
        await page.getByRole("link", { name: "The design system", exact: true }).waitFor();
      });
      yield* check(mobile ? "#nd-sidebar-mobile" : "#nd-sidebar");
    }),
  );

  it.effect("audits search results", () =>
    Effect.gen(function* () {
      const { page, check } = yield* open(variation, "/docs");
      yield* Effect.promise(async () => {
        await page.keyboard.press("Control+k");
        await page.locator('[role="dialog"] input').fill("strict-css");
        await page.getByRole("option").first().waitFor();
      });
      yield* check('[role="dialog"]');
    }),
  );
});
