// The mistake: a client entry that no document links a stylesheet for, and that imports none.
import { effectUiStylex } from "@kutur-kit/effect-ui-stylex/vite";
import { defineConfig } from "vite";

export default defineConfig({
  build: { outDir: "dist-without-css", rolldownOptions: { input: "src/main.ts" } },
  plugins: [effectUiStylex()],
});
