import { effectUiStylex } from "@kutur-kit/effect-ui-stylex/vite";
import { defineConfig } from "vitest/config";

// The checks `pnpm check` runs: the files directly in test/. They read views as data and need no
// browser. test:browser and test:packed have their own configs.
export default defineConfig({
  plugins: [effectUiStylex()],
  test: {
    include: ["test/*.test.ts"],
  },
});
