import { ui } from "@kutur-kit/ui/vite";
import { defineConfig } from "vitest/config";

// The checks `pnpm check` runs: the files directly in test/. They read views as data and need no
// browser. test:browser and test:packed have their own configs.
export default defineConfig({
  plugins: [ui()],
  test: {
    include: ["test/*.test.ts"],
  },
});
