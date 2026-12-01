import antiSlop from "@kutur-kit/oxc/anti-slop";
import app from "@kutur-kit/oxc/app";
import effect from "@kutur-kit/oxc/effect";
import effectUiStylex from "@kutur-kit/oxc/effect-ui-stylex";
import { defineConfig } from "oxlint";

const examples = {
  regex: "(^|/)examples?(/|$)",
  message: "Do not import examples. Import library code or test fixtures instead.",
};

// @effect/ui-kit's entry holds every component, and each component's own module holds the same
// exports. Vite dev serves the components unbundled, so a module that imported the entry would
// load them all.
const componentModule = {
  name: "@effect/ui-kit",
  allowTypeImports: true,
  message:
    "Import the component from its own module, such as @effect/ui-kit/Button. The entry holds every component, and a drawn module loads only the one it draws.",
};

// @kutur-kit/effect-ui-stylex holds the preset, the style types and the audit, which need none
// of Effect UI at runtime. Its Vite preset counts on that: it pre-bundles @effect/ui-kit's
// modules for the packages that import them, and leaves this one out.
const effectUiTypesOnly = {
  regex: "^@effect/ui(-kit)?(/|$)",
  allowTypeImports: true,
  message:
    "Import @effect/ui and @effect/ui-kit types only. The Vite preset pre-bundles their modules for the packages that import them at runtime, and this package is not one.",
};

export default defineConfig({
  extends: [effect, antiSlop],
  options: { typeAware: true, maxWarnings: 0 },
  rules: {
    "no-restricted-imports": ["error", { patterns: [examples] }],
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
      // An override's options replace the root's, so this restates the examples pattern.
      files: ["packages/effect-ui-stylex/src/**"],
      rules: { "no-restricted-imports": ["error", { patterns: [examples, effectUiTypesOnly] }] },
    },
    {
      // The components import @effect/ui-kit's to draw them: a peer, so they share the app's
      // copy. An override's options replace the root's, so this restates the examples pattern.
      files: ["packages/effect-ui/src/**"],
      rules: {
        "no-restricted-imports": ["error", { patterns: [examples], paths: [componentModule] }],
      },
    },
    {
      // The app test:packed installs outside the workspace compiles under a plain app's tsconfig,
      // with no Effect plugin in it to permit Effect UI's experimental API or @effect/vitest.
      files: ["apps/effect-ui-gallery/consumer/**"],
      rules: {
        "effecttsgo/experimental-api-usage": "off",
        "effecttsgo/unstable-api-usage": "off",
      },
    },
    {
      // The components, the gallery and both READMEs' examples draw with StyleX as an app does,
      // so they follow the preset an app extends. An override cannot extend, so it takes the
      // preset's plugins and rules.
      files: [
        "apps/effect-ui-gallery/src/**",
        "packages/effect-ui/src/**",
        "packages/effect-ui/test/app/*.ts",
        "packages/effect-ui-stylex/test/app/*.ts",
      ],
      jsPlugins: effectUiStylex.jsPlugins,
      rules: effectUiStylex.rules,
    },
    {
      // The rule for a library of drawn elements, which the preset leaves off: a look sets no
      // property narrower than a `style` option can replace.
      files: ["packages/effect-ui/src/**"],
      jsPlugins: effectUiStylex.jsPlugins,
      rules: { "kit/effect-ui-look-level": "error" },
    },
    {
      // Playwright sends the exported functions of the testing module to a page as source, where
      // neither its imports nor the module's other bindings exist.
      files: ["packages/effect-ui-stylex/src/testing.ts"],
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
