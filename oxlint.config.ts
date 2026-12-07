import antiSlop from "@kutur-kit/oxc/anti-slop";
import app from "@kutur-kit/oxc/app";
import effect from "@kutur-kit/oxc/effect";
import effectUi from "@kutur-kit/oxc/effect-ui";
import strictCss from "@kutur-kit/oxc/strict-css";
import { defineConfig } from "oxlint";

const examples = {
  regex: "(^|/)examples?(/|$)",
  message: "Do not import examples. Import library code or test fixtures instead.",
};

// effect/ui/kit's entry holds every component, and each component's own module holds the same
// exports. Vite dev serves the components unbundled, so a module that imported the entry would
// load them all. effect/ui's and effect/ui/html's entries hold every module of theirs likewise.
const entries = [
  {
    name: "effect/ui/kit",
    allowTypeImports: true,
    message:
      "Import the component from its own module, such as effect/ui/kit/Button. The entry holds every component, and a drawn module loads only the one it draws.",
  },
  {
    name: "effect/ui",
    allowTypeImports: true,
    message:
      "Import from the module that exports this, such as effect/ui/Component or effect/ui/View. The entry holds every module of effect/ui, and a drawn module loads only those it uses.",
  },
  {
    name: "effect/ui/html",
    allowTypeImports: true,
    message:
      "Import from the module that exports this, such as effect/ui/html/Html. The entry holds every module of effect/ui/html, and a drawn module loads only those it uses.",
  },
];

// What draws nothing in @kutur-kit/effect-ui loads without Effect UI's modules: the Vite preset
// runs in a Vite config and the audit in a page.
const effectUiTypesOnly = {
  regex: "^effect/ui(/|$)",
  allowTypeImports: true,
  message:
    "Import effect/ui types only. This module draws nothing, so the Vite preset and the audit load without Effect UI's modules.",
};

export default defineConfig({
  extends: [effect, antiSlop],
  options: { typeAware: true, maxWarnings: 0 },
  rules: {
    "no-restricted-imports": ["error", { patterns: [examples] }],
    // Every file imports effect/ui as an app does: by the modules it exports. `/effect`
    // registers the plugin.
    "kit/effect-ui-internal-import": "error",
  },
  overrides: [
    {
      // The apps are application code, so they take the preset an app extends. An override cannot
      // extend, so it takes the preset's rules.
      files: ["apps/*/src/**"],
      rules: app.rules,
    },
    {
      // The link check, the canary pins, the benches and `kit-prose` report by printing.
      files: [
        "apps/docs/scripts/**",
        "scripts/*.ts",
        "integration-tests/**/*.bench.ts",
        "packages/oxc/src/prose/cli.ts",
      ],
      rules: { "effecttsgo/global-console": "off" },
    },
    {
      // Unbundled Node and Metro load every module an `effect` barrel re-exports, and esbuild
      // keeps whole namespace objects, so published code imports Effect modules by subpath.
      // Package tsconfigs set the rule's options for `src` only, so tests and docs keep the barrel
      // imports that Effect's docs teach. `topLevelNamedReexports: "follow"` also reports
      // functions such as `pipe` imported from the barrel.
      files: ["packages/*/src/**"],
      rules: { "effecttsgo/prefer-namespace-import": "error" },
    },
    {
      // The components import effect/ui/kit's to draw them. effect is a peer, so they share the
      // app's copy. An override's options replace the root's, so this restates the examples
      // pattern.
      files: ["packages/effect-ui/src/**"],
      rules: {
        "no-restricted-imports": ["error", { patterns: [examples], paths: entries }],
      },
    },
    {
      // This override's options replace the one above, so it restates them.
      files: [
        "packages/effect-ui/src/vite.ts",
        "packages/effect-ui/src/internal/**",
        "packages/effect-ui/src/testing.ts",
      ],
      rules: {
        "no-restricted-imports": [
          "error",
          { patterns: [examples, effectUiTypesOnly], paths: entries },
        ],
      },
    },
    {
      // The style modules an app would write: the test app, the README's examples and the built
      // fixtures follow the preset an app extends. The type tests, the unit tests and the guide's
      // list of refused statements write what the rules report on purpose. An override cannot
      // extend, so it takes the preset's plugins and rules.
      files: [
        "packages/strict-css/test/{app,site,vitest-app}/**",
        "packages/strict-css/test/guide/{button,gallery,page,tabs,tokens}*.ts",
        // The package and the gallery draw with strict-css as an app does.
        "packages/effect-ui/src/**",
        "packages/effect-ui/test/{usage,app,guide}/*.ts",
        "packages/effect-ui/test/**/*.css.ts",
        "apps/effect-ui-gallery/src/**",
        "apps/effect-ui-gallery/consumer/src/**",
      ],
      jsPlugins: strictCss.jsPlugins,
      rules: strictCss.rules,
    },
    {
      // The package, the gallery and the README's examples draw effect/ui/kit's components as an
      // app does, so they follow the preset an app extends: no part on a bare element where a
      // drawn function exists, and no hover that sticks after a tap. This override's rules join
      // the one above, where a file is in both.
      files: [
        "packages/effect-ui/src/**",
        "packages/effect-ui/test/{usage,app,guide}/*.ts",
        "packages/effect-ui/test/**/*.css.ts",
        "apps/effect-ui-gallery/src/**",
        "apps/effect-ui-gallery/consumer/src/**",
      ],
      jsPlugins: effectUi.jsPlugins,
      rules: effectUi.rules,
    },
    {
      // Playwright sends the exported functions of the audit module to a page as source, where
      // neither its imports nor the module's other bindings exist.
      files: ["packages/effect-ui/src/audit.ts"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [
              {
                regex: ".*",
                allowTypeImports: true,
                message:
                  "Import types only. Playwright sends this module's functions to the page as source, where no import resolves.",
              },
            ],
          },
        ],
        "kit/self-contained-function": "error",
      },
    },
  ],
  ignorePatterns: [
    "apps/docs/.output/**",
    "apps/docs/src/route-tree.gen.ts",
    "apps/docs/.source/**",
    "apps/docs/content/docs/packages/**",
    "apps/docs/content/docs/guides/**",
    "apps/docs/content/docs/index.mdx",
    "**/dist/**",
    "**/coverage/**",
    "**/tmp/**",
    "**/scratchpad/**",
    "packages/oxc/src/vendor/anti-slop/**",
  ],
});
