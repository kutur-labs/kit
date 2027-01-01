# @kutur-kit/oxc

Oxlint and Oxfmt presets for TypeScript, with optional Effect, Effect boundary, effect/ui, `@kutur-kit/i18n` and `@kutur-kit/strict-css` rules.

| Export               | Required tools                   |
| -------------------- | -------------------------------- |
| `/base`              | `oxlint`, `tsrs`                 |
| `/effect`            | `oxlint`, `@effect/tsgo`, `tsrs` |
| `/effect-boundaries` | `oxlint`, `@effect/tsgo`, `tsrs` |
| `/format`            | `oxfmt`                          |
| `/app`               | `oxlint`                         |
| `/effect-ui`         | `oxlint`                         |
| `/i18n`              | `oxlint`                         |
| `/strict-css`        | `oxlint`                         |

Type-aware rules run on [tsrs](https://github.com/oxc-project/tsrs). The package is tested with Node 26.15.1.

## Linting

`oxlint.config.ts`:

```ts
import effect from "@kutur-kit/oxc/effect";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [effect],
  options: { typeAware: true, maxWarnings: 0 },
});
```

Install the required tools in `devDependencies` and include linted files in your tsconfig. Run Oxlint for each preset:

| Preset               | Command                            |
| -------------------- | ---------------------------------- |
| `/base`              | `oxlint .`                         |
| `/effect`            | `effect-tsgo --tsrs-lint oxlint .` |
| `/effect-boundaries` | `effect-tsgo --tsrs-lint oxlint .` |

Oxlint 1.92 and later finds an installed tsrs. `effect-tsgo --tsrs-lint` runs Oxlint with the Effect rules on tsrs without patching `node_modules`; plain `oxlint` cannot load them. Check [supported tool versions](https://github.com/Effect-TS/tsgo#supported-package-versions) when upgrading.

`/effect` warns where code uses a runtime global that has an Effect service, such as `console`, `Date` or `process.env`, or extends native `Error` in place of a tagged Effect error. Its rules warn, so set `maxWarnings: 0` to fail on them. Turn a rule off with `overrides` only for files where the global is the point, such as a script that prints its result.

In test files (`*.test.*`, `*.spec.*`, `test/**` and `tests/**`), `/base` reports focused (`.only`) and skipped or todo (`.skip`, `.todo`) tests across Vitest, `@effect/vitest`, Jest and `node:test`. `/effect` also reports manual Effect runners: `Effect.runPromise`, `Effect.runSync` and the other `run*` functions, their `*With` forms and the runners of a `ManagedRuntime` made in the same file. Run effects in tests with `it.effect` from `@effect/vitest`, which provides `TestClock`, and provide services with Layers.

`/effect-boundaries` extends `/effect` and separates Effect code from host boundaries:

- Outside `*.glue.*`, `*.boundary.*`, test files and `main.ts`/`bin.ts`, `kit/glue-only-in-boundary-files` reports value imports from foreign packages, direct Effect runners, `Effect.promise`/`tryPromise`/`callback`, `Stream`/`Channel` bridges, `fromWebHandler`/`toWebHandler`, unshadowed `Promise`/`process`, dynamic `import()`, top-level `await`, `throw` and `try`. It also raises `@effect/tsgo` host-global rules (`async-function`, `new-promise`, `global-json`, `process-env`, `global-fetch`, `global-timers`, `global-date`, `global-random`, `crypto-random-uuid`, `global-console`, `extends-native-error`, `service-not-as-class`) to errors. Type-only imports, relative paths, `effect`, `@effect/*` and `@kutur-kit/*` pass by default; configure `allowImports` (exact or `pkg/*`) and `allow` in an override.
- In `*.glue.{ts,tsx,mts,cts}` and `*.boundary.{ts,tsx,mts,cts}`, `kit/boundary-file-shape` requires a leading rationale comment (skipping a shebang) and forbids defining `Context.Service` or `Context.Reference` services, `max-lines` caps the file at 100 lines and `runMain` stays forbidden.
- In `main.{ts,mts}` and `bin.{ts,mts}`, `runMain` is allowed.

`/effect-boundaries` is syntactic: it resolves direct imports and member chains without constant-folding aliases or following transitive re-exports.

`/app` is optional and is for application code. It reports every type assertion (`value as T` and `<T>value`), every `@ts-expect-error`, `@ts-ignore` and `@ts-nocheck` comment, direct `process.env` reads, synchronous Node APIs (`*Sync`), `Promise.all`/`Promise.allSettled` over `.map`/`.flatMap` and `{ concurrency: "unbounded" }`; `as const`, `satisfies` and fixed `Promise.all([a, b])` tuples pass. Decode a value of unknown shape with a schema, or narrow it with a type guard. Extend it after `/base` or `/effect`, for the files of the app:

```ts
import app from "@kutur-kit/oxc/app";
import effect from "@kutur-kit/oxc/effect";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [effect, app],
  options: { typeAware: true, maxWarnings: 0 },
});
```

`/base` reports a `switch` over a union that misses a member, and a `default` on one that names them all: the `default` would hide a member added later. It also reports import cycles, `new Function`, `javascript:` URLs, non-`Error` throws and rejections, empty `catch` blocks and empty `.catch(() => {})`/`.then(..., () => {})` rejection handlers, raw HTML sinks (`innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `createContextualFragment` and `dangerouslySetInnerHTML`) and placeholder errors such as `throw new Error("not implemented")` or `Effect.dieMessage("TODO")`.

### @kutur-kit/strict-css

`/strict-css` checks what the types of `@kutur-kit/strict-css` cannot see:

| Rule                              | Reports                                                                                                                                                                                                      |
| --------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `kit/strict-css-no-spread`        | A spread in an object a constructor is given, at any depth. Of a key that is also in the spread the later one is drawn: TypeScript reports the key written before a spread and not the one written after it. |
| `kit/strict-css-condition-key`    | A branch keyed by a literal condition's text, as `":hover"` or `"@min-width:48rem"`, a literal named pseudo-element, or a literal condition passed to a `Cond` combinator or `Css.when`.                     |
| `kit/strict-css-namespace-import` | A style module (`*.css.ts`) taken as a namespace outside a style module or declaration file, with `import * as` or `export * as … from`. The types take it, and the build refuses it as `SC103`.             |

```ts
import effect from "@kutur-kit/oxc/effect";
import strictCss from "@kutur-kit/oxc/strict-css";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [effect, strictCss],
  options: { typeAware: true, maxWarnings: 0 },
});
```

The rules recognise a constructor by its import from `@kutur-kit/strict-css`, as a namespace or by name, and read each file on its own. They report literal syntax only: they do not trace variables, records, `pipe` or `import.meta.glob` (the build reports eager globs over style modules as `SC103`).

### effect/ui

`/effect-ui` is for an app that draws with Effect UI and `@kutur-kit/ui`. It checks what the types of both cannot see:

| Rule                            | Reports                                                                                                                                                                                                                  |
| ------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `kit/effect-ui-raw-part`        | In the `view` of a component of `@kutur-kit/ui`, a part applied to a bare element where the package has a drawn function, as `dialog.popup(h.div)`, and a `trigger` or `close` on a bare element in place of a `Button`. |
| `kit/effect-ui-hover-gate`      | `Cond.hover` of `@kutur-kit/strict-css` that is not joined with `Cond.hoverable`: touch browsers keep `:hover` after a tap. `hover` of `@kutur-kit/ui/conds` is the two joined.                                          |
| `kit/effect-ui-internal-import` | An import of a module under an `internal` directory of effect/ui, such as `effect/ui/kit/internal/focus`, or of a file of the effect package, such as `effect/dist/ui/kit/Dialog.js`.                                    |

```ts
import effect from "@kutur-kit/oxc/effect";
import effectUi from "@kutur-kit/oxc/effect-ui";
import strictCss from "@kutur-kit/oxc/strict-css";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [effect, effectUi, strictCss],
  options: { typeAware: true, maxWarnings: 0 },
});
```

The rules recognise the components and `Cond` by their imports, named, aliased or as a namespace, and read each file on its own.

- `kit/effect-ui-raw-part` reads the direct form, `dialog.popup(h.div)` in the `view` the component is given. It does not follow a part kept in a variable, or a parts object given to a helper as a parameter. A context menu's `trigger` is an area of the page and takes any element.
- `kit/effect-ui-hover-gate` takes `Cond.and(Cond.hover, Cond.hoverable)`, the same around another call of `Cond`, as `Cond.and(Cond.within(row, Cond.hover), Cond.hoverable)`, and a branch nested under `[Cond.hoverable]`. A mark reads its condition in one literal, so for a hover inside `Cond.within`, `Cond.beside` or `Cond.has` the sentence puts `Cond.hoverable` around the call.
- `kit/effect-ui-internal-import` reads a module named with a literal in an import, a re-export, `import()`, `require`, `import.meta.glob`, `import.meta.resolve`, `new URL(…, import.meta.url)` and a mock. It does not read a specifier computed at run time.

### @kutur-kit/i18n

`/i18n` is for an app that takes its text from `@kutur-kit/i18n`:

| Rule                                 | Reports                                                                                                                                                                                                                                                                                                               |
| ------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kit/i18n-no-raw-intl`               | A formatter of the global `Intl`, such as `new Intl.NumberFormat("pl")`, and `toLocaleDateString`, `toLocaleTimeString` and `toLocaleString` on any value. They do not take the translator's locale. Use `Translator.format.*` or a `Param.*` parameter.                                                              |
| `kit/i18n-no-dynamic-catalog-spread` | A spread or a computed key in an object given to `catalog`, `message`, `defineCatalog`, `localeTranslations`, `assembleCatalog` or `localizedModule`, or to a call on the builder inside a message, such as `m.plural(count, { ...base })`. A key in brackets that is a string or a number, such as `["=0"]`, passes. |

```ts
import effect from "@kutur-kit/oxc/effect";
import i18n from "@kutur-kit/oxc/i18n";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [effect, i18n],
  options: { typeAware: true, maxWarnings: 0 },
});
```

Both rules read each file on its own and no types:

- `kit/i18n-no-raw-intl` reports `toLocaleString` with no argument, `undefined` or a locale written as text, such as `"pl"` or `["pl", "en"]`. Empty arrays and other first arguments pass, since a class can define its own `toLocaleString`. It checks `Intl` on `globalThis`, `window` and `self`, and follows single-definition `const` aliases and destructured constructors such as `const { NumberFormat } = Intl`.
- `kit/i18n-no-dynamic-catalog-spread` recognises the constructors by their imports, through a `const`, on computed string-literal members, on split `Catalog.Service()` calls and on services made with `Catalog.Service` in the same file. It also reports spreads in arrays passed to `m.match`. To check services imported from another file, list their exported names in the rule options: `"kit/i18n-no-dynamic-catalog-spread": ["error", { services: ["AppI18n"] }]`. It does not read an object kept in a variable.

### Suppression comments

`kit/no-suppression-directives` reports comments that suppress Oxlint rules or Effect diagnostics, reading `oxlint-disable`, `eslint-disable` and `@effect-diagnostics` as Oxlint and tsgo read them. With `{ allowWithReason: true }`, as `/base` sets it, a comment passes when it names each rule and gives a reason after `--`:

```ts
// oxlint-disable-next-line no-debugger -- the page demonstrates the debugger
// @effect-diagnostics-next-line floatingEffect:off -- the test asserts the type only
```

Blanket comments, `*:off`, `skip-file` and comments that disable `unicorn/no-abusive-eslint-disable` or `typescript/ban-ts-comment` still fail. Without the option, every suppression fails. `@ts-*` comments are left to `typescript/ban-ts-comment`.

A comment that disables `kit/no-suppression-directives` itself turns the rule off for its file, so the comment suppresses nothing and `reportUnusedDisableDirectives` fails on it. `/base` sets that option to `"error"`. Your own `options` merge with the preset's, so it stays on unless you override it.

tsgo also reads `@effect-diagnostics` in string literals, which the rule does not check.

### Functions sent to a page

`kit/self-contained-function` reports an exported function that reads a binding of its own module other than a type, such as a helper, a constant or an import. Playwright's `page.evaluate` and `page.addInitScript` send a function to the page as source, where those bindings do not exist. No preset turns it on. With `/base` or `/effect`, enable it for the modules that export such functions:

```ts
export default defineConfig({
  extends: [effect],
  overrides: [{ files: ["src/testing.ts"], rules: { "kit/self-contained-function": "error" } }],
});
```

It checks functions exported where they are declared, not ones exported later with `export { name }`, and reads each module on its own.

## Formatting

`oxfmt.config.ts`:

```ts
import format from "@kutur-kit/oxc/format";
import { defineConfig } from "oxfmt";

export default defineConfig({
  ...format,
  ignorePatterns: ["**/dist/**", "**/coverage/**"],
});
```
