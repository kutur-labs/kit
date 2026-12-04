// The app's Vite config, and its Vitest config: the plugin compiles style modules in both.
import { strictCss } from "@kutur-kit/strict-css/vite";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [strictCss()] });
