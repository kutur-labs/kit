import { effectUi } from "@kutur-kit/effect-ui/vite";
import { defineConfig } from "vite";

// A server build run apart from its client build takes the client's class names.
export default defineConfig({
  plugins: [effectUi({ names: { from: "dist/.vite/strict-css.json" } })],
  build: { ssr: "render.ts", outDir: "dist-server", target: "esnext" },
});
