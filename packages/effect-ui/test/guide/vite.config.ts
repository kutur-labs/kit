// The preset in place of `@stylexjs/unplugin/vite`, in `vite.config.ts` and in `vitest.config.ts`:
// it compiles the app's styles and the package's.

import { effectUiStylex } from "@kutur-kit/effect-ui-stylex/vite";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [effectUiStylex()] });
