import { effectUiStylex } from "@kutur-kit/effect-ui-stylex/vite";
import { defineConfig } from "vitest/config";

// The README's Vitest setup: effectUiStylex(), as in vite.config.ts.
export default defineConfig({
  plugins: [effectUiStylex()],
  test: { include: ["src/*.test.ts"] },
});
