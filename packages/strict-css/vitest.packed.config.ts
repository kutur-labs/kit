import { defineConfig } from "vitest/config";

// test/packed packs the package as it would publish and installs it into an app outside the
// workspace, once, then builds, checks and compiles that app.
export default defineConfig({
  test: {
    include: ["test/packed/*.test.ts"],
    fileParallelism: false,
    hookTimeout: 300_000,
    testTimeout: 120_000,
  },
});
