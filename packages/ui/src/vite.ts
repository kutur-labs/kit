// The Vite preset. Its code is @kutur-kit/effect-ui-stylex's until that package is retired and the
// preset moves here: this module adds this package to what StyleX compiles and what server
// rendering loads through Vite.
import type { Plugin } from "vite";

import { effectUiStylex, type Options } from "@kutur-kit/effect-ui-stylex/vite";

export type { Options } from "@kutur-kit/effect-ui-stylex/vite";

const name = "@kutur-kit/ui";

/**
 * StyleX for an Effect UI app that uses @kutur-kit/ui, in dev, build and Vitest. Use it in place
 * of `@stylexjs/unplugin/vite`, in vite.config.ts and vitest.config.ts; it takes the same options
 * except `styleResolution`, since the `style` option's types follow StyleX's default order. In
 * dev, each document that passes through Vite's `transformIndexHtml` links the stylesheets its
 * module scripts import, so pages paint styled before the scripts run. Under Vitest,
 * `runtimeInjection` defaults to `true`, so browser tests see the styles.
 */
// Vite takes a mutable array of plugins.
export const ui = (options: Options = {}): Array<Plugin> => [
  ...effectUiStylex({
    ...options,
    externalPackages: [name, ...(options.externalPackages ?? [])],
  }),
  {
    name: "@kutur-kit/ui:ssr",
    // Server rendering and Vitest must load the package through Vite, which compiles its styles.
    config: () => ({ ssr: { noExternal: [name] } }),
  },
];
