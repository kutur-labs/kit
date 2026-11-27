// The mistake: StyleX's own plugin in place of effectUiStylex().
import { unplugin, type UserOptions } from "@stylexjs/unplugin";
import { defineConfig, type Plugin } from "vite";

// StyleX's plugin factories return `any`; this names the plugin they return.
const stylex: (options: Partial<UserOptions>) => Plugin = unplugin.vite;

export default defineConfig({
  plugins: [stylex({})],
});
