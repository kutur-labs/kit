import { defineConfig } from "vitest/config";

// The mistake: a Vitest config without effectUiStylex().
export default defineConfig({
  test: { include: ["src/*.test.ts"] },
});
