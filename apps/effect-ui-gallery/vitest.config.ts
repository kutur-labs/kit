import { effectUi } from "@kutur-kit/effect-ui/vite";
import { defineConfig } from "vitest/config";

// The checks `pnpm check` runs: the files directly in test/. They read views as data and need no
// browser.
export default defineConfig({
  plugins: [effectUi()],
  test: {
    include: ["test/*.test.ts"],
  },
});
