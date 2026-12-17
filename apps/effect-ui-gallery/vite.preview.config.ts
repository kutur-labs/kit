import { effectUi } from "@kutur-kit/ui/vite";
import { defineConfig } from "vite";

export default defineConfig({
  root: "preview",
  base: "/examples/",
  plugins: [effectUi()],
  build: { outDir: "../../docs/public/examples", emptyOutDir: true },
});
