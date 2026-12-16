// The preset in `vite.config.ts`, and the same in `vitest.config.ts`, in place of `strictCss()`:
// it compiles the app's style modules and the package's as one.

import { effectUi } from "@kutur-kit/effect-ui/vite";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [effectUi()] });
