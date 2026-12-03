// `vite build` of the app that installed the packed package, and the packed testing module as
// a Playwright test uses it: sent as source to the built app's page. A function that reaches
// outside its body, such as to an import its build added, throws there.
import type { audit, inlineOverrides, recordMotion } from "@kutur-kit/effect-ui-stylex/testing";

import { globSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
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

const isInlineOverrides = (input: unknown): input is typeof inlineOverrides =>
  Predicate.isFunction(input);

const Testing = Schema.Struct({
  audit: Schema.declare(isAudit),
  recordMotion: Schema.declare(isRecordMotion),
  inlineOverrides: Schema.declare(isInlineOverrides),
});

// Resolved from the app through the package's exports, as a Playwright test's import of
// `/testing` is in Node.
const testingDist = pathToFileURL(
  createRequire(join(consumer, "package.json")).resolve("@kutur-kit/effect-ui-stylex/testing"),
).href;

// One build for the file: each test reads what it wrote.
const built = succeed(process.execPath, [vite, "build"], consumer);

describe("vite build of an app that installed the packed package", () => {
  it("compiles every StyleX call and links CSS with the reset and the components' rules, light-dark() kept", async () => {
    await built;

    const bundles = globSync("dist/**/*.js", { cwd: consumer });
    const stylesheets = stylesheetsOf(read("dist/index.html"));

    // StyleX appends its rules unminified, so the assertions compare CSS without whitespace.
    const css = read(join("dist", stylesheets[0] ?? "")).replaceAll(/\s/g, "");

    expect(bundles.length).toBeGreaterThan(0);
    expect(bundles.filter((file) => read(file).includes(uncompiledStylex))).toEqual([]);
    expect(stylesheets).toHaveLength(1);
    // The app's own stylesheet with the reset it imports, then the components' looks and tokens.
    expect(css).toContain("font-family:system-ui");
    expect(css).toContain("[hidden]:where(:not([hidden=until-found])){display:none!important");
    expect(css).toContain("position:fixed");
    expect(css).toMatch(/\{--\w+:light-dark\(#/);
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

describe("the packed testing module, sent to the built app's page", () => {
  // The app under reduced motion, with the motion recorder in place before its scripts run.
  const openApp = async () => {
    await built;

    const testing = Schema.decodeUnknownSync(Testing)(await import(testingDist));

    const app = await serveStatic(join(consumer, "dist"));
    const browser = await chromium.launch();
    onTestFinished(async () => {
      await browser.close();
      await app.close();
    });

    const page = await (await browser.newContext({ reducedMotion: "reduce" })).newPage();
    await page.addInitScript(testing.recordMotion);
    await page.goto(app.url);
    await page.getByRole("button", { name: "Delete project" }).waitFor();

    return { page, testing };
  };

  // The README's route for the page's look: the root component's `head`, which Effect UI writes
  // to the document as it mounts. The brand's page color shows the theme's class is the one set.
  it("the root's head puts the theme's classes on <html> and <body>", async () => {
    const { page } = await openApp();

    expect(
      await page.evaluate(() => ({
        html: document.documentElement.className === "",
        body: document.body.className === "",
        background: getComputedStyle(document.documentElement).backgroundColor,
      })),
    ).toEqual({ html: false, body: false, background: "rgb(252, 252, 250)" });
  });

  it("audit, after recordMotion, finds nothing in the drawn dialog, open under reduced motion", async () => {
    const { page, testing } = await openApp();

    await page.getByRole("button", { name: "Delete project" }).click();
    await page.getByRole("heading", { name: "Delete the project?" }).waitFor();

    // The look loaded: the popup is the drawn panel, padded, not bare markup.
    expect(
      await page
        .locator('[data-dialog-portal] [id$="-popup"]')
        .evaluate((popup) => getComputedStyle(popup).paddingTop),
    ).not.toBe("0px");
    expect(await page.evaluate(testing.audit, { root: "[data-dialog-portal]" })).toEqual([]);
  });

  it("inlineOverrides passes the drawn dialog and reports a class its style attribute shadows", async () => {
    const { page, testing } = await openApp();

    await page.getByRole("button", { name: "Delete project" }).click();
    await page.getByRole("heading", { name: "Delete the project?" }).waitFor();

    expect(await page.evaluate(testing.inlineOverrides, {})).toEqual([]);

    // The popup's own class sets its padding, which an inline declaration now beats.
    await page
      .locator('[data-dialog-portal] [id$="-popup"]')
      .evaluate((popup) => popup.setAttribute("style", "padding-top: 1px"));

    const findings = await page.evaluate(testing.inlineOverrides, { root: "[data-dialog-portal]" });

    expect(findings.map(({ rule }) => rule)).toEqual(["inline"]);
    expect(findings[0]?.message).toMatch(/^takes padding-(?:top|block)/);
  });
});
