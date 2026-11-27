import { effectUiStylex } from "@kutur-kit/effect-ui-stylex/vite";
import { defineConfig } from "vite";

import { serverRendering } from "./vite/server-rendering.ts";

export default defineConfig({
  plugins: [
    effectUiStylex(),
    serverRendering({ clientEntry: "src/entry.ts", serverEntry: "src/entry.server.ts" }),
  ],
  // StyleX keeps the two packages out of pre-bundling, so Vite's scan does not read them, finds
  // the @effect/ui-kit modules they import only once the browser asks, and reloads the first page
  // of a cold start. Scanning their sources finds those modules before the first request.
  optimizeDeps: {
    entries: ["src/entry.ts", "../../packages/effect-ui-stylex{,-theme}/src/*.ts"],
  },
});
