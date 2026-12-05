import antiSlop from "@kutur-kit/oxc/anti-slop";
import app from "@kutur-kit/oxc/app";
import effect from "@kutur-kit/oxc/effect";
import effectUiStylex from "@kutur-kit/oxc/effect-ui-stylex";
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

// The mechanism of @kutur-kit/effect-ui-stylex is the Vite preset, the style types, the compile
// guard and the audit. It draws nothing, so it loads without Effect UI's modules: the preset runs
// in a Vite config, the audit in a page, and the guard in every app before it draws.
const effectUiTypesOnly = {
  regex: "^effect/ui(/|$)",
  allowTypeImports: true,
  message:
    "Import effect/ui types only. The mechanism draws nothing, so the Vite preset, the style types and the audit load without Effect UI's modules.",
};

export default defineConfig({
  extends: [effect, antiSlop],
  options: { typeAware: true, maxWarnings: 0 },
  rules: {
    "no-restricted-imports": ["error", { patterns: [examples] }],
    // Every file imports effect/ui and @kutur-kit/effect-ui-stylex as an app does: by the modules
    // each exports. `/effect` registers the plugin.
    "kit/effect-ui-internal-import": "error",
    "kit/effect-ui-stylex-subpath": "error",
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
      files: ["packages/effect-ui-stylex/src/**"],
      rules: {
        "no-restricted-imports": ["error", { patterns: [examples], paths: entries }],
      },
    },
    {
      // This override's options replace the one above, so it restates them.
      files: [
        "packages/effect-ui-stylex/src/mechanism/**",
        "packages/effect-ui-stylex/src/testing.ts",
      ],
      rules: {
        "no-restricted-imports": [
          "error",
          { patterns: [examples, effectUiTypesOnly], paths: entries },
        ],
      },
    },
    {
      // The package is one, so its layers are held by lint: the mechanism knows no look, and a
      // component reaches the design through looks, tokens and icons. The rule reads a file's
      // place from its path under `src`, so it is on for `src` alone.
      files: ["packages/effect-ui-stylex/src/**"],
      rules: { "kit/effect-ui-stylex-layers": "error" },
    },
    {
      // The app test:packed installs outside the workspace compiles under a plain app's tsconfig,
      // with no Effect plugin in it to permit Effect UI's unstable API or @effect/vitest.
      files: ["apps/effect-ui-gallery/consumer/**"],
      rules: { "effecttsgo/unstable-api-usage": "off" },
    },
    {
      // The package, the gallery and the README's examples draw with StyleX as an app does, so
      // they follow the preset an app extends. An override cannot extend, so it takes the preset's
      // plugins and rules.
      files: [
        "apps/effect-ui-gallery/src/**",
        "packages/effect-ui-stylex/src/**",
        "packages/effect-ui-stylex/test/app/*.ts",
      ],
      jsPlugins: effectUiStylex.jsPlugins,
      rules: effectUiStylex.rules,
    },
    {
      // The style modules an app would write: the test app, the README's examples and the built
      // fixtures follow the preset an app extends. The type tests, the unit tests and the guide's
      // list of refused statements write what the rules report on purpose. An override cannot
      // extend, so it takes the preset's plugins and rules.
      files: [
        "packages/strict-css/test/{app,site,vitest-app}/**",
        "packages/strict-css/test/guide/{button,gallery,page,tabs,tokens}*.ts",
      ],
      jsPlugins: strictCss.jsPlugins,
      rules: strictCss.rules,
    },
    {
      // The rule for a library of drawn elements, which the preset leaves off: a look sets no
      // property narrower than a `style` option can replace.
      files: ["packages/effect-ui-stylex/src/**"],
      jsPlugins: effectUiStylex.jsPlugins,
      rules: { "kit/effect-ui-look-level": "error" },
    },
    {
      // Playwright sends the exported functions of the audit module to a page as source, where
      // neither its imports nor the module's other bindings exist.
      files: ["packages/effect-ui-stylex/src/mechanism/audit.ts"],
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
