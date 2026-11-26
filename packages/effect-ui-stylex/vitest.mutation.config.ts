import { defineConfig, mergeConfig } from "vitest/config";

import base from "./vitest.config.ts";

// The diagnostics, budget and drift tests check types, compiled CSS and @effect/ui-kit's shape,
// which no runtime mutant changes, and they spawn compilers on every run.
export default mergeConfig(
  base,
  defineConfig({
    test: {
      include: [
        "test/contract/**/*.test.ts",
        "test/class-list.test.ts",
        "test/popup.test.ts",
        "test/slot.test.ts",
        "test/state.test.ts",
        "test/vite.test.ts",
      ],
    },
  }),
);
