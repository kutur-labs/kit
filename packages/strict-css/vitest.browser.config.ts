import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

// The three engines draw the looks the tests make, with no plugin: a style module that runs in a
// page writes its rules into one <style>. A fourth run asks for less motion, which a token's
// default answers.
export default defineConfig({
  test: {
    include: ["test/browser/**/*.test.ts"],
    browser: {
      enabled: true,
      headless: true,
      screenshotFailures: false,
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
});
