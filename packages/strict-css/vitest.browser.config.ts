import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";

import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

import { variations } from "./src/internal/audit/variation.ts";

const browser = { enabled: true, headless: true, screenshotFailures: false } as const;

// The modules of effect that the sources and the tests import, read off their text. Vite bundles
// each before the first test runs: one it finds while a test loads, as the audit's page program
// is loaded when a layer is built, is bundled then, and the page reloads under the test.
const imported = [
  ...new Set(
    // Not all of test: the fixture apps hold node_modules, whose links lead back into the
    // workspace.
    ["src", "test/browser", "test/guide"].flatMap((directory) =>
      readdirSync(path.join(import.meta.dirname, directory), { recursive: true, encoding: "utf8" })
        .filter((file) => file.endsWith(".ts"))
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

// The three engines draw the looks the tests make, with no plugin: a style module that runs in a
// page writes its rules into one <style>. A fourth run asks for less motion, which a token's
// default answers.
//
// The audit's tests run once per variation in Chromium, as the README tells apps to run their
// own, and once in Firefox and in WebKit, as a person with a mouse on a light page has them.
export default defineConfig({
  optimizeDeps: { include: imported },
  test: {
    projects: [
      {
        test: {
          name: "engines",
          include: ["test/browser/**/*.test.ts"],
          exclude: ["test/browser/audit/**"],
          browser: {
            ...browser,
            instances: [
              { browser: "chromium", provider: playwright() },
              { browser: "firefox", provider: playwright() },
              { browser: "webkit", provider: playwright() },
              {
                browser: "chromium",
                name: "chromium-reduced-motion",
                provider: playwright({ contextOptions: { reducedMotion: "reduce" } }),
              },
            ],
          },
        },
      },
      {
        test: {
          name: "audit",
          include: ["test/browser/audit/**/*.test.ts", "test/guide/audit/*.test.ts"],
          browser: {
            ...browser,
            instances: [
              ...variations.map(({ name, context: { viewport, ...contextOptions } }) => ({
                browser: "chromium" as const,
                name: `audit-chromium-${name}`,
                viewport,
                provider: playwright({ contextOptions }),
              })),
              { browser: "firefox", name: "audit-firefox", provider: playwright() },
              { browser: "webkit", name: "audit-webkit", provider: playwright() },
            ],
          },
        },
      },
    ],
  },
});
