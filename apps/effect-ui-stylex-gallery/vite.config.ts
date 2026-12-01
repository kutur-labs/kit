import { ui } from "@kutur-kit/ui/vite";
import { defineConfig } from "vite";

import { serverRendering } from "./vite/server-rendering.ts";

export default defineConfig({
  plugins: [
    // @kutur-kit/ui's preset, which compiles the two packages it replaces as well.
    ui(),
    serverRendering({ clientEntry: "src/entry.ts", serverEntry: "src/entry.server.ts" }),
  ],
  // StyleX keeps the three packages out of pre-bundling, so Vite's scan does not read them, finds
  // the @effect/ui-kit modules they import only once the browser asks, and reloads the first page
  // of a cold start. Scanning their sources finds those modules before the first request.
  optimizeDeps: {
    entries: [
      "src/entry.ts",
      "../../packages/effect-ui-stylex{,-theme}/src/*.ts",
      "../../packages/ui/src/*.ts",
    ],
  },
});
