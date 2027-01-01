# @kutur-kit/oxc

## 0.5.0

### Minor Changes

- 4b31aaa: Adds the `@kutur-kit/oxc/i18n` preset for apps that use `@kutur-kit/i18n`. `kit/i18n-no-raw-intl` reports formatting that bypasses the translator and `kit/i18n-no-dynamic-catalog-spread` reports spreads and computed keys in catalog definitions.

## 0.4.0

### Minor Changes

- 3c9b8f8: Remove `/anti-slop`, `kit-prose`, `kit/comment-prose`, `kit/no-yield-in-if`, `kit/strict-css-in-place`, `kit/strict-css-realm-key` and `import.meta.glob` resolution (`@globstar/*`). Narrow `kit/strict-css-namespace-import` to syntax-only import/export checks and `kit/strict-css-condition-key` to literal keys and arguments. Add the opt-in `@kutur-kit/oxc/effect-boundaries` preset with `kit/glue-only-in-boundary-files` and `kit/boundary-file-shape`.

## 0.3.0

### Minor Changes

- a170e6e: The `/strict-css` preset turns on `kit/strict-css-namespace-import`. It reports a style module taken as a namespace outside a style module, which the types accept and the build refuses as `SC103`: `import * as looks from "./x.css.ts"`, `export * as looks from "./x.css.ts"` and an eager `import.meta.glob` that names no export. A path with a query or a fragment is reported too, `?raw`, `?url` and `?worker` included.

  An import that nothing or only types read is reported unless it is written `import type`, since `verbatimModuleSyntax` keeps it. Where your `tsconfig.json` leaves that setting off, set the rule's option `verbatimModuleSyntax: false` and such an import passes in a TypeScript file other than `.cts`, where every namespace import is reported. Declaration files and `declare module` blocks are not read.

  An eager glob whose patterns are relative is matched against the files on disk as `vite build` matches it, with `@globstar/core` and `@globstar/walk`: the directory its patterns share, the patterns that leave files out, `base`, `exhaustive` and `caseSensitive` count. A glob from the root, behind an alias or in a package is read by its text and reported wherever a style module's name can end as a pattern does, also where no such file exists. Write such a pattern relative to the file, or add `"!**/*.css.*"` to leave style modules out. `Object.keys(import.meta.glob(…))` passes. The README lists what the rule reports beyond the build and what it cannot see. The rule needs Node 22 or later.

## 0.2.0

### Minor Changes

- e3a0a2f: Requires Oxlint 1.99, Oxfmt 0.84 and `@effect/tsgo` 0.80. Type-aware rules run on tsrs 7.1.0.

  - `anti-slop/require-readable-spacing` accepts consecutive single-line bindings without a blank line between them at module scope, as it did inside functions. A binding with its own comment still starts a new group.

## 0.1.1

### Patch Changes

- The `/effect-ui` preset recognizes components imported from `@kutur-kit/ui`. It also reports direct imports from the package's source and build directories.

## 0.1.0

### Minor Changes

- **Breaking change for alpha users.** Remove `@kutur-kit/oxc/effect-ui-stylex` from your Oxlint config. Use `@kutur-kit/oxc/effect-ui` for Effect UI components and `@kutur-kit/oxc/strict-css` for typed styles. Apps that use both can extend both presets.
- The Effect UI preset checks component usage, hover conditions, internal imports and duplicate class assignments. The strict-css preset checks condition keys, spreads in constructor arguments, direct writes to styled elements and forged symbol keys.
- `anti-slop/no-shape-in-symbol-names` now allows an exported binding named `shape`. The strict-css condition rule also checks branches passed to `Css.when`.

## 0.1.0-alpha.9

### Minor Changes

- 584d703: Add built-in and custom `kit/*` rules across `/base`, `/effect` and `/app`:

  - `/base` turns on `import/no-cycle`, `no-empty`, `no-new-func`, `no-script-url`, `typescript/only-throw-error`, `typescript/prefer-promise-reject-errors` and the new `kit/no-unsafe-html`, `kit/no-silent-catch` and `kit/no-placeholder-code` rules. In test files, `/base` also turns on `kit/no-skipped-or-focused-tests` to reject `.only`, `.skip` and `.todo` across Vitest, `@effect/vitest`, Jest and `node:test`.
  - `/effect` warns on classes that extend native `Error` through `effecttsgo/extends-native-error`.
  - `/app` turns on `node/no-process-env`, `node/no-sync` and `kit/no-unbounded-concurrency` (`Promise.all`/`Promise.allSettled` over `.map`/`.flatMap`, and `{ concurrency: "unbounded" }`).

## 0.1.0-alpha.8

### Minor Changes

- afef502: Add the `/app` preset for application code. It reports every type assertion and every `@ts-expect-error`, `@ts-ignore` and `@ts-nocheck` comment; `as const` and `satisfies` pass. Extend it after `/base` or `/effect`.

  `/base` now also reports a `default` case on a `switch` that already names every member of its union, where the `default` would hide a member added later. Remove the `default`.

- afef502: The `/effect-ui-stylex` preset replaces `/foldkit-stylex`, which is removed: it lints apps that draw with `@kutur-kit/effect-ui-stylex`, the successor of `@kutur-kit/foldkit-stylex-theme` and `@kutur-kit/foldkit-stylex`. When upgrading, import `@kutur-kit/oxc/effect-ui-stylex`, or extend `dist/effect-ui-stylex.json` in `.oxlintrc.json`, and rename the rules in your overrides and suppression comments:

  | Before                             | After                                                                                                                                                                                                              |
  | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
  | `kit/foldkit-stylex-attributes`    | `kit/effect-ui-class`. It reports a class chained on a drawn element or set on the element a drawn function is given, and a second class call on any element. `stylex.attrs` is how an element gets its class now. |
  | `kit/foldkit-stylex-unstyled-view` | `kit/effect-ui-raw-part`. It reports a part of a component of `@kutur-kit/effect-ui-stylex` on a bare element where the library has a drawn function, such as `dialog.popup(h.div)`.                               |
  | `kit/foldkit-stylex-condition-key` | `kit/effect-ui-stylex-condition-key` for a bare attribute key, media order and focus rank, and `kit/effect-ui-state-key` for keys on data attributes.                                                              |
  | `kit/foldkit-stylex-hover-gate`    | `kit/effect-ui-stylex-hover-gate`, unchanged.                                                                                                                                                                      |
  | `kit/foldkit-stylex-styles`        | Removed. `stylex.createTheme` is how an app themes the tokens.                                                                                                                                                     |
  | `kit/foldkit-stylex-vite`          | Removed.                                                                                                                                                                                                           |

  `kit/effect-ui-state-key` reports a StyleX key on a data attribute that effect/ui/kit does not write, one with conditions under it, and two on one property that one element can match. `kit/effect-ui-look-level`, which the preset leaves off, is for a library of drawn elements: it reports a look that sets one side or one physical axis, which a caller's `style` could not replace.

  The preset also holds imports to what each package exports. `kit/effect-ui-internal-import` reports a module under an `internal` directory of effect/ui, such as `effect/ui/kit/internal/focus`, and a file of the effect package, such as `effect/dist/ui/kit/Dialog.js`. `kit/effect-ui-stylex-subpath` reports a file under the `src` or `dist` of `@kutur-kit/effect-ui-stylex`, and names the module to import where the package exports the file.

  `kit/effect-ui-stylex-layers`, which the preset leaves off, is for the source of `@kutur-kit/effect-ui-stylex` itself: it reports an import that crosses the package's mechanism, design and components the wrong way, and a file of `src/components` that the package does not export.

## 0.1.0-alpha.7

### Minor Changes

- e0a1733: Requires Oxlint 1.94, Oxfmt 0.79 and `@effect/tsgo` 0.70. The anti-slop rules use `@oxlint/plugins` 1.94. Type-aware rules run on tsrs alone: Oxlint finds an installed tsrs, so `/base` runs as `oxlint .`, and the READMEs no longer cover `oxlint-tsgolint` or TypeScript 7. `/effect` gains the two rules `@effect/tsgo` 0.70 adds to its recommended preset: `effecttsgo/on-exit-failure-to-on-error` and `effecttsgo/flat-map-provide-service-to-provide-service-effect`.

## 0.1.0-alpha.6

### Minor Changes

- 12f43b9: `/foldkit-stylex` reports a `:hover` style outside `@media (hover: hover)`, through the new `kit/foldkit-stylex-hover-gate` rule, because touch browsers keep `:hover` after a tap. Chained keys such as `:hover:not(:focus-visible)` and `stylex.when.*(":hover")` keys count as hover too. When upgrading, write `":hover": { default: null, "@media (hover: hover)": value }`. StyleX takes no condition under a chained or `stylex.when` key, so put that key under `"@media (hover: hover)"` instead.

  `kit/foldkit-stylex-unstyled-view` names the theme's namespace, such as `Listbox` from `@kutur-kit/foldkit-stylex-theme/listbox`, as the first fix for an unwrapped @foldkit/ui view, then the core's wrapper for a look of your own.

- 12f43b9: The new `kit/self-contained-function` rule reports an exported function that reads a binding of its own module other than a type, such as a helper, a constant or an import. Playwright sends such functions to a page as source, where those bindings do not exist. No preset turns it on; enable it in `overrides` for the modules that export functions for `page.evaluate` or `page.addInitScript`.

## 0.1.0-alpha.5

### Minor Changes

- 14e769e: The new `/foldkit-stylex` preset lints apps that use `@kutur-kit/foldkit-stylex`, with StyleX's ESLint rules; `.oxlintrc.json` extends it as `dist/foldkit-stylex.json`. It needs `@stylexjs/eslint-plugin` 0.19, an optional peer.

  `/effect` reports manual Effect runners in test files, module scope included, through the new `kit/no-manual-effect-runtime-in-tests` rule: `Effect.runPromise`, `Effect.runSync`, the other `run*` functions, their `*With` forms and the runners of a `ManagedRuntime`. When upgrading, write those tests with `it.effect` from `@effect/vitest`. Compute a value that a test file needs before its tests run, such as an environment flag, in `vitest.config.ts` and read it with `provide` and `inject`.

### Patch Changes

- 14e769e: `anti-slop/no-shape-in-symbol-names` no longer reports a property key or JSX attribute that names a CSS or SVG property, such as `shapeOutside` in a StyleX style or `shapeRendering` on an SVG element.

## 0.1.0-alpha.4

### Patch Changes

- 75921ca: A `kit-prose` budget failure also says to delete rules that a check or the code already holds.

## 0.1.0-alpha.3

### Minor Changes

- cc08b1e: `/effect` warns on runtime globals that have an Effect service (`console`, `Date`, `fetch`, `Math.random`, timers, `crypto.randomUUID` and `process.env`) and on `Context.Service` used as a value instead of a class.
- cc08b1e: `/anti-slop` reports vague words such as `lands` or `leverage` and dashes used as punctuation in comments, through the new `kit/comment-prose` rule. The new `kit-prose` command reports the same in Markdown files and can hold a file to a character budget. When upgrading, reword what the rule reports, or put a literal use in a code span.
- cc08b1e: `/base` reports suppression comments that do not name their rules and give a reason, through the new `kit/no-suppression-directives` rule. It also enables `unicorn/no-abusive-eslint-disable`, `typescript/ban-ts-comment` (a `@ts-expect-error` with a description passes) and `reportUnusedDisableDirectives: "error"`. When upgrading, give each `oxlint-disable`, `eslint-disable` and `@effect-diagnostics` comment its rules and a reason after `--` and describe each `@ts-expect-error`. Otherwise delete the comments and fix what they hid.

## 0.1.0-alpha.2

### Minor Changes

- 829c058: Requires Oxlint 1.91, Oxfmt 0.77 and `@effect/tsgo` 0.67. The anti-slop rules use `@oxlint/plugins` 1.91. Type-aware rules run on tsrs or `oxlint-tsgolint`; the READMEs show how to run each without patching `node_modules`.

## 0.1.0-alpha.1

### Minor Changes

- 38d99e2: Requires Oxlint 1.89, Oxfmt 0.74 and `@effect/tsgo` 0.56. The anti-slop rules use `@oxlint/plugins` 1.89.

## 0.1.0-alpha.0

### Minor Changes

- 9ff8769: First alpha release.
