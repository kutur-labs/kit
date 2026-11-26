import antiSlop from "@kutur-kit/oxc/anti-slop";
import effect from "@kutur-kit/oxc/effect";
import foldkitStylex from "@kutur-kit/oxc/foldkit-stylex";
import { defineConfig } from "oxlint";

const examples = {
  regex: "(^|/)examples?(/|$)",
  message: "Do not import examples. Import library code or test fixtures instead.",
};

// Foldkit's tripwire, which the theme's override below still takes its restricted names from. The
// theme's port to Effect UI replaces both.
const buildsNoElements =
  "@kutur-kit/foldkit-stylex builds no elements, so its dist needs no Foldkit branding. Building one needs brandDistDirectory from @foldkit/vite-plugin after tsrs and a packed check of view identity; do that work, then delete this tripwire.";

// The foldkit root re-exports foldkit/html as Html, inertHtml included.
const foldkitHtml = { name: "foldkit", importNames: ["Html"], message: buildsNoElements };

// The HtmlBuilder a view gets, which Foldkit's views and this package's wrappers name `h`. A wrapper
// only passes it on to @foldkit/ui's view.
const htmlBuilder = { object: "h", message: buildsNoElements };

// The theme's helpers take no `h`: inertHtml binds no handlers, so an app calls them anywhere in its
// view. One module draws every mark, so they share one size, stroke and motion.
const marksOnly =
  "Draw the theme's marks in src/internal/marks.ts with inertHtml and call them from the namespace's helpers. Helpers take no h, and the marks share one size, stroke and motion.";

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

export default defineConfig({
  extends: [effect, antiSlop],
  options: { typeAware: true, maxWarnings: 0 },
  rules: {
    "no-restricted-imports": ["error", { patterns: [examples] }],
  },
  overrides: [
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
      // The files that may define styles: the core's functional CSS and compile guard.
      files: [
        "packages/effect-ui-stylex/src/internal/functional-styles.ts",
        "packages/effect-ui-stylex/src/internal/compiled.ts",
      ],
      rules: { "no-restricted-properties": "off" },
    },
    {
      // The theme imports @foldkit/ui's values to theme them: a peer, so it shares the app's copy.
      // Its build brands dist with Foldkit's view identity, so it may build elements.
      files: ["packages/foldkit-stylex-theme/src/**"],
      rules: {
        "no-restricted-imports": [
          "error",
          {
            patterns: [examples],
            paths: [
              { name: "foldkit/html", importNames: ["inertHtml"], message: marksOnly },
              { ...foldkitHtml, message: marksOnly },
            ],
          },
        ],
        "no-restricted-properties": ["error", { ...htmlBuilder, message: marksOnly }],
      },
    },
    {
      files: ["packages/foldkit-stylex-theme/src/internal/marks.ts"],
      rules: { "no-restricted-imports": ["error", { patterns: [examples] }] },
    },
    {
      // The gallery, the looks and the core README's example use @kutur-kit/foldkit-stylex as an app
      // does, so they follow the preset an app extends. An override cannot extend, so it takes the
      // preset's plugins and rules.
      files: [
        "apps/foldkit-stylex-gallery/src/**",
        "packages/foldkit-stylex-theme/src/**",
        "packages/foldkit-stylex/test/app/checkbox.ts",
      ],
      jsPlugins: foldkitStylex.jsPlugins,
      rules: foldkitStylex.rules,
    },
    {
      // Playwright sends the exported functions of the testing modules to a page as source, where
      // neither their imports nor the module's other bindings exist.
      files: [
        "packages/effect-ui-stylex/src/testing.ts",
        "packages/foldkit-stylex-theme/src/testing.ts",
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
