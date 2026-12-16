import { defineConfig } from "vitest/config";

// Builds of the fixture app, drawn in Chromium, Firefox and WebKit. The tests run in Node: they
// build the app with Vite, serve the output and open it with Playwright, which is the only way
// to load a production build's page as a browser does, with JavaScript on or off.
export default defineConfig({
  test: {
    include: ["test/built/**/*.test.ts"],
    testTimeout: 60_000,
    hookTimeout: 120_000,
  },
});
