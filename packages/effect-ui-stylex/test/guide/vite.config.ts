// The preset in `vite.config.ts`, and the same in `vitest.config.ts`, in place of any other StyleX
// plugin: it compiles the app's styles and the package's.

import { effectUiStylex } from "@kutur-kit/effect-ui-stylex/vite";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [effectUiStylex()] });
