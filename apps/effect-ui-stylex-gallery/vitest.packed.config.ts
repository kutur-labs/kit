import { defineConfig } from "vitest/config";

// Packs and installs the packages once in test/packed/setup.ts; each file then drives that app's
// Vite and Vitest. The files run one after another: they share the app's directory, its
// dependency cache included, and one of them starts seven browsers.
export default defineConfig({
  test: {
    include: ["test/packed/*.test.ts"],
    globalSetup: ["test/packed/setup.ts"],
    fileParallelism: false,
    hookTimeout: 300_000,
    testTimeout: 120_000,
  },
});
