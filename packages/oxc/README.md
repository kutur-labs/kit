# @kutur-kit/oxc

Oxlint and Oxfmt presets for TypeScript, with optional Effect, effect/ui and `@kutur-kit/strict-css` rules.

| Export        | Required tools                   |
| ------------- | -------------------------------- |
| `/base`       | `oxlint`, `tsrs`                 |
| `/effect`     | `oxlint`, `@effect/tsgo`, `tsrs` |
| `/format`     | `oxfmt`                          |
| `/anti-slop`  | `oxlint`                         |
| `/app`        | `oxlint`                         |
| `/effect-ui`  | `oxlint`                         |
| `/strict-css` | `oxlint`                         |

Type-aware rules run on [tsrs](https://github.com/oxc-project/tsrs). `kit-prose` matches file names with Node's `fs.globSync` and needs Node 22.14 or later, and `/strict-css` needs Node 22 or later. The package is tested with Node 26.15.1.

## Linting

`oxlint.config.ts`:

```ts
import antiSlop from "@kutur-kit/oxc/anti-slop";
import effect from "@kutur-kit/oxc/effect";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [effect, antiSlop],
  options: { typeAware: true, maxWarnings: 0 },
});
```

Install the required tools in `devDependencies` and include linted files in your tsconfig. Run Oxlint for each preset:

| Preset    | Command                            |
| --------- | ---------------------------------- |
| `/base`   | `oxlint .`                         |
| `/effect` | `effect-tsgo --tsrs-lint oxlint .` |

Oxlint 1.92 and later finds an installed tsrs. `effect-tsgo --tsrs-lint` runs Oxlint with the Effect rules on tsrs without patching `node_modules`; plain `oxlint` cannot load them. Check [supported tool versions](https://github.com/Effect-TS/tsgo#supported-package-versions) when upgrading.

`/effect` also warns where code uses a runtime global that has an Effect service, such as `console`, `Date` or `process.env`, or extends native `Error` in place of a tagged Effect error. Its rules warn, so set `maxWarnings: 0` to fail on them. Turn a rule off with `overrides` only for files where the global is the point, such as a script that prints its result.

In test files (`*.test.*`, `*.spec.*`, `test/**` and `tests/**`), `/base` reports focused (`.only`) and skipped or todo (`.skip`, `.todo`) tests across Vitest, `@effect/vitest`, Jest and `node:test`. `/effect` also reports manual Effect runners: `Effect.runPromise`, `Effect.runSync` and the other `run*` functions, their `*With` forms and the runners of a `ManagedRuntime` made in the same file. Run effects in tests with `it.effect` from `@effect/vitest`, which provides `TestClock`, and provide services with Layers. The rule also reports runners at module scope: compute a value that a test file needs before its tests run, such as an environment flag, in `vitest.config.ts` and read it with Vitest's `provide` and `inject`.

`/anti-slop` is optional and includes the generic and Effect rules from [anti-slop](https://github.com/dmmulroy/anti-slop), and `kit/comment-prose` (see [Prose](#prose)).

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

A library whose generic API needs an assertion keeps `/base`, with `/anti-slop` to ask each one for a comment that says why it is safe.

`/base` reports a `switch` over a union that misses a member, and a `default` on one that names them all: the `default` would hide a member added later. It also reports import cycles, `new Function`, `javascript:` URLs, non-`Error` throws and rejections, empty `catch` blocks and empty `.catch(() => {})`/`.then(..., () => {})` rejection handlers, raw HTML sinks (`innerHTML`, `outerHTML`, `insertAdjacentHTML`, `document.write`, `createContextualFragment` and `dangerouslySetInnerHTML`) and placeholder errors such as `throw new Error("not implemented")` or `Effect.dieMessage("TODO")`.

### @kutur-kit/strict-css

`/strict-css` checks what the types of `@kutur-kit/strict-css` cannot see. Two rules read what a constructor of the package is given, such as `Look.make`, `Look.keyframes`, `Token.vars`, `Recipe.make` and `Part.make`, the third reads every file for names of effect/ui, the fourth for the keys the package marks its values under and the fifth for namespaces of style modules:

| Rule                              | Reports                                                                                                                                                                                                                                                                                                                                                                |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kit/strict-css-no-spread`        | A spread in an object a constructor is given, at any depth. Of a key that is also in the spread the later one is drawn: TypeScript reports the key written before a spread and not the one written after it.                                                                                                                                                           |
| `kit/strict-css-condition-key`    | A branch keyed by a condition's text, as `":hover"` or `"@min-width:48rem"`, in place of the value `Cond` makes. The package takes the text, and checks a mark or an `@supports` value only when the style module runs. A test of `Css.when` typed as text is reported too.                                                                                            |
| `kit/strict-css-in-place`         | The effect/ui builder fields `elementAttrs` and `elementProps`, read, written or named in a record or a class, and `View.build`, `View.toNode` and `View.withFields`, also destructured from `View`, with `View` read under another name or handed on with `export … from`, and `import()` of effect/ui. Each reaches an element drawn with the package past its seal. |
| `kit/strict-css-realm-key`        | `Symbol.for` given `"strict-css"`, the key the package marks a look or a recipe under, or a key of its stores (`"@kutur-kit/strict-css/…"`); `Symbol.for` given a key computed where it is written; and `Symbol` or `Symbol.for` read under another name or handed on. A list written with the mark is drawn as a recipe.                                              |
| `kit/strict-css-namespace-import` | A style module (`*.css.ts`) taken as a namespace outside a style module, with `import * as`, `export * as … from` or an eager `import.meta.glob` that names no export. The types take it, and the build refuses it as `SC103`.                                                                                                                                         |

```ts
import effect from "@kutur-kit/oxc/effect";
import strictCss from "@kutur-kit/oxc/strict-css";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [effect, strictCss],
  options: { typeAware: true, maxWarnings: 0 },
});
```

The rules recognise a constructor by its import from `@kutur-kit/strict-css`, as a namespace or by name, and read each file on its own. They do not read a record built in a variable and given to a constructor by name, or what another function is given.

`kit/strict-css-in-place` reads names, and no types: Oxlint gives a plugin's rule none. It reports the names above on any value, and no general JavaScript: `Object.assign`, `Reflect`, a getter, a proxy or `delete` on a drawn element, and the effect/ui fields `hooks` and `owned`, which are words an app uses for its own data, are outside what `@kutur-kit/strict-css` refuses and are not reported. A drawn element's `hooks` is read-only in its type, so a write to it by index or by a method is a type error already; one the types take goes through a type that reads it as writable, which no name shows. `kit/strict-css-realm-key` reads the key `Symbol.for` is given where it is written as text, and reports one computed there.

`kit/strict-css-namespace-import` reports a namespace import that nothing or only types read, since the build refuses one that `verbatimModuleSyntax` keeps, as `@kutur-kit/tsconfig` sets it. Remove the import or write it as `import type`. Where your `tsconfig.json` leaves the setting off, pass it to the rule and such an import passes in a TypeScript file:

```ts
"kit/strict-css-namespace-import": ["error", { verbatimModuleSyntax: false }],
```

The rule follows `vite build` with `strictCss()` and its default `include`:

- It reads a specifier that is a path to the module, with or without its extension or a query such as `?raw`, and one behind an alias that starts as no package's name can, such as `@/`, `~/`, `$lib/` or `#`.
- It reads a glob called on `import.meta` with literal patterns and options, also where TypeScript assertions stand around them. Where every pattern that takes files starts with `./` or `../`, and so does `base` if it is set, the call is matched against the files on disk by the library that `vite build` of Vite 8.4 matches with, `globstar`. It applies `exhaustive`, `caseSensitive` and the patterns that leave files out as the build does. The dev server matches with another library, which the rule does not follow. A glob that is the only argument of `Object.keys` imports nothing and passes.

It reports more than the build refuses where the file does not say enough:

- Any other pattern or `base` starts from Vite's root, behind an alias or in a package, which the file does not locate. Each pattern of such a call is read by its text and reported unless no style module's name can end as it does. So `/src/icons/*.ts` is reported whatever it matches, and `/src/pages/*.tsx` is not. The same holds for a call that is not a valid glob, or whose directories cannot be read.
- A pattern that leaves files out is ignored where it starts from the root, behind an alias or in a package, as `!/src/page.css.ts`. In a call read by its text only one written as `!**/*` and the end of a file name counts: `!**/*.css.*` leaves out every style module.
- A pattern that matches a style module in `node_modules` is reported whether or not `libraries` of `strictCss()` names its package.
- Where the file system ignores case, as on macOS and Windows, a pattern that names a directory in another case than the disk can be reported though the build matches nothing with it.
- Every namespace import in a `.cts` file is reported, whatever reads it and whatever the option says: Vite leaves the types of such a file to the bundler.

Write the patterns relative to the file, or add `!**/*.css.*`, where such a report is wrong.

It is silent on what the build refuses and an import's specifier does not show:

- an import of a package's module, such as `@kutur-kit/ui/button.css`, or of a file under another alias
- an import of an alias or a path from the root without the extension
- a file that only the compiler's `include` option names
- `export *`, `import()` and a glob that is not eager, which the build refuses only where the module exports something a compiled one does not hold
- code outside JavaScript and TypeScript files, such as a component file of another framework, and what another plugin writes

The compiler reads tests only where its plugin is in the Vitest config, so turn the rule off for tests that run without it.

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

## Prose

`kit/comment-prose`, which `/anti-slop` turns on, checks comments. The `kit-prose` command checks Markdown. Both report vague words such as `lands`, `gated` or `leverage`, and dashes used as punctuation: an em dash anywhere, or an en dash, `-` or `--` with a space on each side. Each message names the fix. Put a literal use, such as an identifier, in a code span.

Code spans, fenced code, URLs, link targets, autolinks and HTML comments are not checked. In comments, JSDoc margins and a directive's keyword and rules, up to the `--` before its reason, are skipped too; the reason is checked. String literals are never checked, so product copy can use a spaced en dash.

`kit-prose` expands quoted glob patterns and skips symlinks and `node_modules`:

```sh
kit-prose --budget AGENTS.md=7400 '*.md' 'packages/*/README.md'
```

It prints each problem as `<file>:<line>` and exits with 1 on any failure. `--budget <file>=<characters>` fails when the file has more characters than the limit, counted as Unicode code points. A budget whose file no pattern matches fails, and so does a pattern that matches no file, so a typo cannot switch a check off.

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
