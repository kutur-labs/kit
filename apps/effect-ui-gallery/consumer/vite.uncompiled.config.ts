// The mistake: no StyleX plugin at all. The build succeeds, and the page throws as it loads.
import { defineConfig } from "vite";

export default defineConfig({
  build: { outDir: "dist-uncompiled" },
});
