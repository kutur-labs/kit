import type { Plugin, UserConfig } from "vite";

import { existsSync, readdirSync, realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve, sep } from "node:path";

import * as StrictCss from "@kutur-kit/strict-css/vite";

import { devStylesheets } from "./internal/dev-stylesheets.ts";

/** The options of `@kutur-kit/strict-css/vite`: the preset hands them on. */
export type Options = StrictCss.Options;

// This package's style modules are compiled with the app's: its classes take the app's names
// and only the looks the app draws add rules. A dependency of the app's own package.json is
// found by its manifest; named here, the package is compiled where it is a dependency of a
// dependency too, and where it is linked as source.
const packages = ["@kutur-kit/effect-ui"];

// Where Node finds each package from `root`: installed in a node_modules directory, which Vite
// pre-bundles, or linked, such as a workspace package or one `pnpm link` gave, a symlink to its
// source, which Vite serves as source.
const placesFrom = (root: string, names: ReadonlyArray<string>) => {
  const fromRoot = createRequire(join(root, "package.json"));

  return names.flatMap((name) => {
    // The node_modules directories of `root` and the directories above it: not NODE_PATH, where
    // pnpm puts a link to every package of its store, a workspace's own among them.
    const directory = (fromRoot.resolve.paths(name) ?? [])
      .filter((modules) => `${root}${sep}`.startsWith(`${dirname(modules)}${sep}`))
      .map((modules) => join(modules, name))
      .find(existsSync);

    if (directory === undefined) return [];

    return [realpathSync(directory).includes(`${sep}node_modules${sep}`) ? "installed" : "linked"];
  });
};

// The modules of effect/ui/kit, as a package installed at `root` imports them: `effect/ui/kit`
// for the entry and `effect/ui/kit/Dialog` for dist/ui/kit/Dialog.js. effect's `./*` export names
// every file beside the entry and keeps `internal/` to the package. None where effect is not
// installed or has no effect/ui, which ships from 4.2.0. Sorted, since a directory lists in no
// set order and Vite keys its pre-bundle cache on the list.
const uiKitModules = (root: string) => {
  const kit = "effect/ui/kit";

  const dist = (createRequire(join(root, "package.json")).resolve.paths("effect") ?? [])
    .map((modules) => join(modules, "effect/dist/ui/kit"))
    .find(existsSync);

  return dist === undefined
    ? []
    : readdirSync(dist)
        .flatMap((file) => {
          if (!file.endsWith(".js")) return [];

          return [file === "index.js" ? kit : `${kit}/${file.slice(0, -".js".length)}`];
        })
        .sort();
};

// The modules a view module of this package imports beside effect/ui/kit's: the runtime of
// @kutur-kit/strict-css, which seals every element and joins a wrapper's override with its
// caller's, and effect's DateTime, which the calendars read. Vite serves an installed copy of this package as it is, so it finds them only as a
// page loads, and pre-bundles a second time: the page then holds two builds of effect/ui.
const runtime = [
  "@kutur-kit/strict-css/Override",
  "@kutur-kit/strict-css/effect-ui/Style",
  "effect/DateTime",
];

// What a linked copy imports from node_modules: effect's modules alone. Vite finds them only as
// a page loads its source, pre-bundles them then and reloads the page, which Vitest takes for a
// failure of every file on a cold cache. The runtime of @kutur-kit/strict-css is linked beside
// it in a workspace, and served as source.
const linkedRuntime = ["effect/DateTime"];

/**
 * `@kutur-kit/strict-css` for an Effect UI app that draws this package, in dev, build and
 * Vitest: use it in place of `strictCss()`, in vite.config.ts and vitest.config.ts. It takes the
 * same options. It compiles the app's style modules and this package's as one, and in dev each
 * document that passes through Vite's `transformIndexHtml` links the stylesheets its module
 * scripts import, so a page the server rendered paints with the app's own CSS before its scripts
 * run.
 */
// Vite takes a mutable array of plugins.
export const effectUi = (options: Options = {}): Array<Plugin> => [
  StrictCss.strictCss({
    ...options,
    libraries: [...new Set([...packages, ...(options.libraries ?? [])])],
  }),
  {
    name: "@kutur-kit/effect-ui:shared-ui-kit",
    apply: "serve",
    // Vite serves a package it keeps out of pre-bundling as it is, and what such a package
    // imports from node_modules as it is too. For this package's components, once installed,
    // those are effect/ui/kit's modules, and through them a second copy of effect/ui beside the
    // pre-bundled one the app's own imports get: a part then rejects the app's builders as none
    // of its own. Pre-bundled, the modules share the app's copy. A linked package's modules of
    // effect are named too, so that they are pre-bundled before a page loads.
    config: (config: UserConfig) => {
      const root = resolve(config.root ?? "");
      const places = placesFrom(root, packages);

      if (places.includes("installed")) {
        return { optimizeDeps: { include: [...runtime, ...uiKitModules(root)] } };
      }

      return places.includes("linked")
        ? { optimizeDeps: { include: [...linkedRuntime, ...uiKitModules(root)] } }
        : {};
    },
  },
  // Vitest's documents run no app entry: the links are for a dev server's alone.
  { ...devStylesheets, apply: (_config, env) => env.command === "serve" && env.mode !== "test" },
];
