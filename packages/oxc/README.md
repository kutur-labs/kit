# @kutur-kit/oxc

Oxlint and Oxfmt presets for TypeScript, with optional Effect, `@kutur-kit/effect-ui-stylex` and `@kutur-kit/strict-css` rules.

| Export              | Required tools                      |
| ------------------- | ----------------------------------- |
| `/base`             | `oxlint`, `tsrs`                    |
| `/effect`           | `oxlint`, `@effect/tsgo`, `tsrs`    |
| `/format`           | `oxfmt`                             |
| `/anti-slop`        | `oxlint`                            |
| `/app`              | `oxlint`                            |
| `/effect-ui-stylex` | `oxlint`, `@stylexjs/eslint-plugin` |
| `/strict-css`       | `oxlint`                            |

Type-aware rules run on [tsrs](https://github.com/oxc-project/tsrs).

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

`/effect` also warns where code uses a runtime global that has an Effect service, such as `console`, `Date` or `process.env`. Its rules warn, so set `maxWarnings: 0` to fail on them. Turn a rule off with `overrides` only for files where the global is the point, such as a script that prints its result.

In test files (`*.test.*`, `*.spec.*`, `test/**` and `tests/**`), `/effect` also reports manual Effect runners: `Effect.runPromise`, `Effect.runSync` and the other `run*` functions, their `*With` forms and the runners of a `ManagedRuntime` made in the same file. Run effects in tests with `it.effect` from `@effect/vitest`, which provides `TestClock`, and provide services with Layers. The rule also reports runners at module scope: compute a value that a test file needs before its tests run, such as an environment flag, in `vitest.config.ts` and read it with Vitest's `provide` and `inject`.

`/anti-slop` is optional and includes the generic and Effect rules from [anti-slop](https://github.com/dmmulroy/anti-slop), and `kit/comment-prose` (see [Prose](#prose)).

`/app` is optional and is for application code. It reports every type assertion (`value as T` and `<T>value`) and every `@ts-expect-error`, `@ts-ignore` and `@ts-nocheck` comment; `as const` and `satisfies` pass. Decode a value of unknown shape with a schema, or narrow it with a type guard. Extend it after `/base` or `/effect`, for the files of the app:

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

`/base` reports a `switch` over a union that misses a member, and a `default` on one that names them all: the `default` would hide a member added later.

### @kutur-kit/strict-css

`/strict-css` checks two things the types of `@kutur-kit/strict-css` cannot see in what a constructor of the package is given, such as `Look.make`, `Look.keyframes`, `Token.vars`, `Recipe.make` and `Part.make`:

| Rule                           | Reports                                                                                                                                                                                                                 |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kit/strict-css-no-spread`     | A spread in an object a constructor is given, at any depth. Of a key that is also in the spread the later one is drawn: TypeScript reports the key written before a spread and not the one written after it.            |
| `kit/strict-css-condition-key` | A branch keyed by a condition's text, as `":hover"` or `"@min-width:48rem"`, in place of the value `Cond` makes. The package takes the text, and checks a mark or an `@supports` value only when the style module runs. |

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

### @kutur-kit/effect-ui-stylex

`/effect-ui-stylex` checks what the types of `@kutur-kit/effect-ui-stylex` cannot see:

| Rule                                 | Reports                                                                                                                                                                                                                                |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `kit/effect-ui-class`                | `.class(...)`, `.attr("class", ...)` or `.attrs(stylex.attrs(...))` chained on a drawn element, or set on the element a drawn function is given: either replaces a class. On any element, a second call that sets its class.           |
| `kit/effect-ui-raw-part`             | In the `view` of a component of `@kutur-kit/effect-ui-stylex`, a part applied to a bare element where the library has a drawn function, as `dialog.popup(h.div)`, and a `trigger` or `close` on a bare element in place of a `Button`. |
| `kit/effect-ui-state-key`            | A StyleX key on a data attribute that effect/ui/kit does not write, one with conditions under it, and two on one property that one element can match.                                                                                  |
| `kit/effect-ui-stylex-condition-key` | A bare attribute key; a media query that never matches; `:focus-visible` or `:has(:focus-visible)` next to a key that outranks it.                                                                                                     |
| `kit/effect-ui-stylex-hover-gate`    | A `:hover` style outside `@media (hover: hover)`, which touch browsers keep after a tap.                                                                                                                                               |
| `kit/effect-ui-internal-import`      | An import of a module under an `internal` directory of effect/ui, such as `effect/ui/kit/internal/focus`, or of a file of the effect package, such as `effect/dist/ui/kit/Dialog.js`.                                                  |
| `kit/effect-ui-stylex-subpath`       | An import of a file under the `src` or `dist` of `@kutur-kit/effect-ui-stylex`, through the package or by a path into it. The message names the module to import where the package exports the file.                                   |

It also turns on StyleX's ESLint rules. Each message names the fix. Add `@stylexjs/eslint-plugin` to your `devDependencies` beside Oxlint, then extend the preset in `oxlint.config.ts`:

```ts
import effect from "@kutur-kit/oxc/effect";
import effectUiStylex from "@kutur-kit/oxc/effect-ui-stylex";
import { defineConfig } from "oxlint";

export default defineConfig({
  extends: [effect, effectUiStylex],
  options: { typeAware: true, maxWarnings: 0 },
});
```

Or in `.oxlintrc.json`, which extends configs by path:

```json
{
  "extends": ["./node_modules/@kutur-kit/oxc/dist/effect-ui-stylex.json"]
}
```

The rules recognise the drawn functions and StyleX by their imports, named, aliased or as a namespace, and read each file on its own. They take two things from how a view is written:

- A parts object is the parameter of a `view` option, as `dialog` in `Dialog(h, { view: (dialog) => … })`.
- A part or a view function takes its element as its argument or as `element`, as in `select.item({ element: h.div, value })`, and what is chained on its result reaches the same element.

They read the direct form, `dialog.popup(h.div)` and `Button(h).class(...)`, and miss what reaches the same element another way: a function of your own that wraps a drawn one, a parts object that is destructured or passed to a function, a part kept in a variable or read with a computed key, as `dialog["popup"]`, and a class on a builder kept in a variable.

The three import rules, `kit/effect-ui-internal-import`, `kit/effect-ui-stylex-subpath` and `kit/effect-ui-stylex-layers` below, read a module named with a literal in an import, a re-export, `import()`, `require`, `import.meta.glob`, `import.meta.resolve`, `new URL("…", import.meta.url)` and Vitest's `vi.importActual` and `vi.mock`. They miss a specifier computed at run time.

`kit/effect-ui-state-key` is for the few states effect/ui/kit hands the view no value for. Every other state is a value: `stylex.attrs(styles.base, dialog.open && styles.open)`.

A library of drawn elements of your own turns on one more rule, which the preset leaves off. `kit/effect-ui-look-level` reports a look that sets one side or one physical axis, such as `paddingInlineEnd` or `overflowY`: StyleX applies it over a caller's `paddingInline` whatever the order. Write the look at the level above, or exclude that level from the function's `style` option and disable the rule for the line, with the reason:

```ts
export default defineConfig({
  extends: [effect, effectUiStylex],
  overrides: [{ files: ["src/components/**"], rules: { "kit/effect-ui-look-level": "error" } }],
});
```

The plugin has one more rule, for the source of `@kutur-kit/effect-ui-stylex` itself. `kit/effect-ui-stylex-layers` reads a file's layer from its path under `src` and reports an import the layers do not allow:

| Layer     | Files              | Imports of the package's own                                                                                                             |
| --------- | ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Mechanism | `src/mechanism/**` | The mechanism.                                                                                                                           |
| Design    | `src/design/*`     | The design, and `style.ts` and `compiled.ts` of the mechanism.                                                                           |
| Component | `src/components/*` | `looks.ts`, `tokens.stylex.ts` and `icons.ts` of the design, `style.ts` of the mechanism, and named imports of the components beside it. |
| Testing   | `src/testing.ts`   | The mechanism.                                                                                                                           |

It also reports a file of `src` in none of these, a file of `src/components` that the package does not export, and an import by path that leaves `src`. Type-only imports count. The rule takes a file's place from the last `src` in its path, so turn it on for that directory alone.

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
