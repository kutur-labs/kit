import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import * as Audit from "@kutur-kit/strict-css/Audit";
import { strictCss } from "@kutur-kit/strict-css/vite";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

// The modules of effect that the components, the tests and @kutur-kit/strict-css import, read
// off their sources. Vite bundles each before the first test runs: one it finds while a test
// loads is bundled then, and the page reloads under the test.
const imported = [
  ...new Set(
    ["src", "test", "../strict-css/src"].flatMap((directory) =>
      readdirSync(path.join(import.meta.dirname, directory), { recursive: true, encoding: "utf8" })
        .filter((file) => file.endsWith(".ts") && !file.includes("node_modules"))
        .flatMap((file) =>
          Array.from(
            readFileSync(path.join(import.meta.dirname, directory, file), "utf8").matchAll(
              /from "((?:effect|@effect\/vitest)(?:\/[^"]*)?)"/g,
            ),
            ([, name = ""]) => name,
          ),
        ),
    ),
  ),
].sort();

// What a browser other than Chromium does not run. The components' audit, its preset's test and
// the README's example run in Chromium once per variation, as the README tells apps to run
// theirs; @kutur-kit/strict-css tests the audit itself in each engine. The rest ask for the
// keyboard's focus ring after a script's `focus()`, which Firefox and WebKit grant in other cases
// than Chromium, or measure a transition or a sub-pixel that the two engines round another way.
// Each passes in Chromium in all seven variations.
const chromiumOnly = [
  "accordion",
  "alert-dialog",
  "audit",
  "calendar",
  "checkbox",
  "collapsible",
  "combobox",
  "date-picker",
  "dialog",
  "input",
  // Measures the popup's box while it grows in, which the two engines reach on other frames.
  "menu",
  "menubar",
  "meter",
  "preview-card",
  "rules",
  "switch",
  "tabs",
  "theme",
  "toggle",
  "welcome",
].map((name) => `test/browser/${name}.test.ts`);

const browser = { enabled: true, headless: true, screenshotFailures: false } as const;

// Firefox can suggest a value that a form was sent with before, in another field of the same name.
// With that history on, a press right after a fill sometimes reached the page as a release without
// a press. Playwright reported a click, and the page got no click and no submit. With the history
// off, none of 6,960 presses was lost. That the popup of the suggestion takes the press is likely
// and was not observed. https://github.com/microsoft/playwright/issues/44265 describes the same
// events.
const firefox = playwright({
  launchOptions: { firefoxUserPrefs: { "browser.formfill.enable": false } },
});

// Chromium runs every test, the audit's own and the README's example of it among them, once per
// variation, as the README tells apps to run their own. Firefox and WebKit run the components'
// tests once each, as a person with a mouse on a light page has them.
export default defineConfig({
  // The plugin `effectUi()` wraps, so the tests draw compiled style modules as an app's build
  // does. The preset itself names this package as a library of the app's, which here it is not:
  // its style modules are the root's own.
  plugins: [strictCss()],
  optimizeDeps: { include: imported },
  test: {
    // A poll waits out an exit animation, and seven Chromiums on a busy runner have taken more
    // than the default second to end one. The bound only caps a wait: a passing poll returns at
    // once.
    expect: { poll: { timeout: 5000 } },
    projects: [
      {
        extends: true,
        test: {
          name: "chromium",
          include: ["test/browser/**/*.test.ts"],
          browser: {
            ...browser,
            instances: Audit.variations.map(
              ({ name, context: { viewport, ...contextOptions } }) => ({
                browser: "chromium" as const,
                name,
                viewport,
                provider: playwright({ contextOptions }),
              }),
            ),
          },
        },
      },
      {
        extends: true,
        test: {
          name: "engines",
          sequence: { groupOrder: 1 },
          include: ["test/browser/**/*.test.ts"],
          exclude: chromiumOnly,
          browser: {
            ...browser,
            instances: [
              { browser: "firefox" as const, provider: firefox },
              { browser: "webkit" as const, provider: playwright() },
            ],
          },
        },
      },
    ],
  },
});
