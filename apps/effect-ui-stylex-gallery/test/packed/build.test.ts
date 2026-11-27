// `vite build` of the app that installed the packed packages, and the packed testing modules as
// a Playwright test uses them: sent as source to the built app's page. A function that reaches
// outside its body, such as to an import its build added, throws there.
import type { tokenContrast } from "@kutur-kit/effect-ui-stylex-theme/testing";
import type { audit, recordMotion } from "@kutur-kit/effect-ui-stylex/testing";

import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

import { Predicate, Schema } from "effect";
import { chromium } from "playwright";
import { describe, expect, inject, it, onTestFinished } from "vitest";

import { run, succeed, uncompiledStylex } from "../run.ts";
import { serveStatic } from "./static.ts";

const consumer = inject("consumer");

const vite = join(consumer, "node_modules/vite/bin/vite.js");

const read = (path: string) => readFileSync(join(consumer, path), "utf8");

const stylesheetsOf = (html: string) =>
  Array.from(
    html.matchAll(/<link rel="stylesheet"[^>]* href="([^"]+)"/g),
    ([, href]) => href ?? "",
  );

// The dist is plain JavaScript, so this checks each export is a function and trusts the packed
// declarations, which types.test.ts checks, for its signature.
const isAudit = (input: unknown): input is typeof audit => Predicate.isFunction(input);

const isRecordMotion = (input: unknown): input is typeof recordMotion =>
  Predicate.isFunction(input);

const isTokenContrast = (input: unknown): input is typeof tokenContrast =>
  Predicate.isFunction(input);

const CoreTesting = Schema.Struct({
  audit: Schema.declare(isAudit),
  recordMotion: Schema.declare(isRecordMotion),
});

const ThemeTesting = Schema.Struct({ tokenContrast: Schema.declare(isTokenContrast) });

const testingDist = (name: string) =>
  pathToFileURL(join(consumer, "node_modules", name, "dist/testing.js")).href;

// One build for the file: each test reads what it wrote.
const built = succeed(process.execPath, [vite, "build"], consumer);

describe("vite build of an app that installed the packed packages", () => {
  it("compiles every StyleX call and links CSS with both packages' rules, light-dark() kept", async () => {
    await built;

    const bundles = globSync("dist/**/*.js", { cwd: consumer });
    const stylesheets = stylesheetsOf(read("dist/index.html"));

    // StyleX appends its rules unminified, so the assertions compare CSS without whitespace.
    const css = read(join("dist", stylesheets[0] ?? "")).replaceAll(/\s/g, "");

    expect(bundles.length).toBeGreaterThan(0);
    expect(bundles.filter((file) => read(file).includes(uncompiledStylex))).toEqual([]);
    expect(stylesheets).toHaveLength(1);
    // The app's own stylesheet, the core's functional CSS and the theme's tokens.
    expect(css).toContain("font-family:system-ui");
    expect(css).toContain("position:fixed");
    expect(css).toContain("var(--eus-color-surface,light-dark(");
    expect(css).not.toContain("var(--lightningcss");
  });

  // What the check above looks for: a build with no StyleX plugin succeeds, and its bundle keeps
  // the calls with the function that throws from them.
  it("leaves StyleX's runtime error in a bundle that no plugin compiled", async () => {
    await succeed(
      process.execPath,
      [vite, "build", "--config", "vite.uncompiled.config.ts"],
      consumer,
    );

    const bundles = globSync("dist-uncompiled/**/*.js", { cwd: consumer });

    expect(bundles.filter((file) => read(file).includes(uncompiledStylex))).toHaveLength(1);
  });

  it("fails when the client links no stylesheet, and says what to add", async () => {
    const { code, output } = await run(
      process.execPath,
      [vite, "build", "--config", "vite.without-css.config.ts"],
      consumer,
    );

    expect(code).not.toBe(0);
    expect(output).toContain(
      "Import a CSS file from the client entry or link one from index.html, even an empty one.",
    );
  });
});

describe("the packed testing modules, sent to the built app's page", () => {
  // The app under reduced motion, with the motion recorder in place before its scripts run.
  const openApp = async () => {
    await built;

    const core = Schema.decodeUnknownSync(CoreTesting)(
      await import(testingDist("@kutur-kit/effect-ui-stylex")),
    );

    const theme = Schema.decodeUnknownSync(ThemeTesting)(
      await import(testingDist("@kutur-kit/effect-ui-stylex-theme")),
    );

    const app = await serveStatic(join(consumer, "dist"));
    const browser = await chromium.launch();
    onTestFinished(async () => {
      await browser.close();
      await app.close();
    });

    const page = await (await browser.newContext({ reducedMotion: "reduce" })).newPage();
    await page.addInitScript(core.recordMotion);
    await page.goto(app.url);
    await page.getByRole("button", { name: "Delete project" }).waitFor();

    return { page, core, theme };
  };

  it("audit, after recordMotion, finds nothing in the themed dialog, open under reduced motion", async () => {
    const { page, core } = await openApp();

    await page.getByRole("button", { name: "Delete project" }).click();
    await page.getByRole("heading", { name: "Delete the project?" }).waitFor();

    // The look loaded: the popup is the theme's panel, padded, not bare markup.
    expect(
      await page
        .locator('dialog [id$="-popup"]')
        .evaluate((popup) => getComputedStyle(popup).paddingTop),
    ).not.toBe("0px");
    expect(await page.evaluate(core.audit, { root: "dialog" })).toEqual([]);
  });

  it("tokenContrast passes the theme's colors and reports a preset's muted text", async () => {
    const { page, theme } = await openApp();

    const findings = await page.evaluate(theme.tokenContrast, {
      preset: { "--eus-color-muted": "light-dark(#a1a1aa, #52525b)" },
    });

    expect(await page.evaluate(theme.tokenContrast, {})).toEqual([]);
    expect(findings.length).toBeGreaterThan(0);
    expect(new Set(findings.map(({ rule, at }) => `${rule}: ${at.split(" on ")[0]}`))).toEqual(
      new Set(["contrast: color.muted"]),
    );
  });
});
