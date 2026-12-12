// The app's Vite config. In a Vitest config the plugin is optional: with it, tests import the
// compiled style modules.
import { strictCss } from "@kutur-kit/strict-css/vite";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [strictCss()] });
