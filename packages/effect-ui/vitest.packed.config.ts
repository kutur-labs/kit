import { defineConfig } from "vitest/config";

// test/packed packs the package and @kutur-kit/strict-css as they would publish and installs
// them into an app outside the workspace, once, then checks, builds and runs that app.
export default defineConfig({
  test: {
    include: ["test/packed/*.test.ts"],
    fileParallelism: false,
    hookTimeout: 300_000,
    testTimeout: 120_000,
  },
});
