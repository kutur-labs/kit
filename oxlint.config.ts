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
// exports. Vite dev serves the theme unbundled, so a themed module that imported the entry would
// load them all.
const componentModule = {
  name: "@effect/ui-kit",
  allowTypeImports: true,
  message:
    "Import the component from its own module, such as @effect/ui-kit/Button. The entry holds every component, and a themed module loads only the one it styles.",
};

// @kutur-kit/effect-ui-stylex calls the components the app passes in and the methods of the
// builders the app made, so it needs none of Effect UI at runtime.
const effectUiTypesOnly = {
  regex: "^@effect/ui(-kit)?(/|$)",
  allowTypeImports: true,
  message:
    "Import @effect/ui and @effect/ui-kit types only. The app passes @effect/ui-kit's components in and builds every element, so Vite dev, which serves this package unbundled, keeps one copy of both.",
};

// Package tsconfigs list @stylexjs/stylex in namespaceImportPackages, so a named import of these
// fails effecttsgo(prefer-namespace-import). The CSS budget test catches another namespace alias.
const styleDefinitions = [
  "create",
  "defineVars",
  "defineMarker",
  "defineConsts",
  "createTheme",
  "keyframes",
].map((property) => ({
  object: "stylex",
  property,
  message:
    "Put StyleX definitions in src/internal/functional-styles.ts, with the reason for each rule. Stryker's mutants inside stylex.create break StyleX's compile, so that file is outside `mutate`, and the CSS budget test compiles it.",
}));

// The preset for code that draws with @kutur-kit/ui: StyleX's rules and the rule that keeps
// :hover under (hover: hover), without the rules for @kutur-kit/effect-ui-stylex's own API.
const uiRules = {
  ...effectUiStylex.rules,
  "kit/effect-ui-stylex-class": "off",
  "kit/effect-ui-stylex-condition-key": "off",
  "kit/effect-ui-stylex-module-scope": "off",
  "kit/effect-ui-stylex-styles": "off",
  "kit/effect-ui-stylex-trigger-order": "off",
  "kit/effect-ui-stylex-unstyled": "off",
  "kit/effect-ui-stylex-vite": "off",
} as const;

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
      rules: {
        "no-restricted-imports": ["error", { patterns: [examples, effectUiTypesOnly] }],
        "no-restricted-properties": ["error", ...styleDefinitions],
      },
    },
    {
      // The fixtures compile under tsconfig.errors.json, which the linter does not read, so they
      // miss the tsconfig.json option that permits Effect UI's experimental API in this package.
      files: ["packages/effect-ui-stylex/test/errors/**"],
      rules: { "effecttsgo/experimental-api-usage": "off" },
    },
    {
      // The app test:packed installs outside the workspace compiles under a plain app's tsconfig,
      // with no Effect plugin in it to permit Effect UI's experimental API or @effect/vitest.
      files: ["apps/effect-ui-stylex-gallery/consumer/**"],
      rules: {
        "effecttsgo/experimental-api-usage": "off",
        "effecttsgo/unstable-api-usage": "off",
      },
    },
    {
      // The files that may define styles: the core's functional CSS and compile guard.
      files: [
        "packages/effect-ui-stylex/src/internal/functional-styles.ts",
        "packages/effect-ui-stylex/src/internal/compiled.ts",
      ],
      rules: { "no-restricted-properties": "off" },
    },
    {
      // The theme imports @effect/ui-kit's components to style them: a peer, so it shares the
      // app's copy. An override's options replace the root's, so this restates the examples
      // pattern.
      files: ["packages/effect-ui-stylex-theme/src/**"],
      rules: {
        "no-restricted-imports": ["error", { patterns: [examples], paths: [componentModule] }],
      },
    },
    {
      // The gallery, the looks and both READMEs' examples use @kutur-kit/effect-ui-stylex as an
      // app does, so they follow the preset an app extends. An override cannot extend, so it takes
      // the preset's plugins and rules.
      files: [
        "apps/effect-ui-stylex-gallery/src/**",
        "packages/effect-ui-stylex-theme/src/**",
        "packages/effect-ui-stylex-theme/test/app/*.ts",
        "packages/effect-ui-stylex/test/app/*.ts",
      ],
      jsPlugins: effectUiStylex.jsPlugins,
      rules: effectUiStylex.rules,
    },
    {
      // @kutur-kit/ui, its README's examples and the gallery's pages that show it set a class
      // with stylex.attrs, on an element they create. They take StyleX's own rules and the one
      // for :hover. The preset's other rules are about @kutur-kit/effect-ui-stylex's API, which
      // this code does not call, and kit/effect-ui-stylex-class reports every stylex.attrs call.
      // After the gallery's entry above, so it wins for the pages both name.
      files: [
        "packages/ui/src/**",
        "packages/ui/test/app/*.ts",
        "apps/effect-ui-stylex-gallery/src/ui/**",
      ],
      jsPlugins: effectUiStylex.jsPlugins,
      rules: uiRules,
    },
    {
      // Playwright sends inlineOverrides to a page as source, where the module's other bindings
      // do not exist. The module re-exports the audit it shares with @kutur-kit/effect-ui-stylex,
      // so it may import.
      files: ["packages/ui/src/testing.ts"],
      rules: { "kit/self-contained-function": "error" },
    },
    {
      // Playwright sends the exported functions of the testing modules to a page as source, where
      // neither their imports nor the module's other bindings exist.
      files: [
        "packages/effect-ui-stylex/src/testing.ts",
        "packages/effect-ui-stylex-theme/src/testing.ts",
      ],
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
