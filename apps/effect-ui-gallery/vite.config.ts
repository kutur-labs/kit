import { effectUi } from "@kutur-kit/effect-ui/vite";
import { defineConfig } from "vite";

import { serverRendering } from "./vite/server-rendering.ts";

export default defineConfig({
  plugins: [
    effectUi(),
    serverRendering({ clientEntry: "src/entry.ts", serverEntry: "src/entry.server.ts" }),
  ],
});
