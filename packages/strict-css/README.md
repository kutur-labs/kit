# @kutur-kit/strict-css

Write typed styles in `*.css.ts` modules. The Vite plugin compiles them to static CSS and replaces each exported look with its class names. A recipe selects classes from a table of variants. The core works with any renderer. The [Effect UI](https://github.com/Effect-TS/effect/tree/main/packages/effect/src/ui) binding applies a drawing to an element and prevents a second class or inline style from overriding it.

For ready-made buttons, dialogs and other Effect UI components, use [Kutur UI](https://github.com/kutur-labs/kit/tree/main/packages/effect-ui). Its `effectUi()` Vite preset compiles your styles and the components together.

## Requirements

- Effect 4.2.0 or a later 4.x release: Effect UI ships in it as `effect/ui`. This release is tested with effect 4.2.0. Every export of `effect/ui` is marked unstable. The binding reads four fields of its element builder, typed by effect, so a release that renames one fails this package's typecheck. It also relies on effect/ui keeping the `forward` hooks a builder holds first, in the order they were set: this package's tests fail if a release changes that.
- A browser with cascade layers, `:where()`, `:has()`, `@property`, `color-mix()` and `light-dark()`, which browsers released since mid-2024 have. `Cond.minInlineSize` and the other queries of a mark need container queries, `Cond.scope` needs `@scope`, and `Cond.starting` needs `@starting-style`.
- TypeScript 5.4 or later, with `strict`: the types use `const` type parameters and `NoInfer`. This release is checked with tsrs 0.25.0 (TypeScript 7.1 beta) and with TypeScript 5.9.3, which refuse the same statements on the same lines. The examples import their own files with the `.ts` extension, which TypeScript takes under `allowImportingTsExtensions`.
- For the audit, Vitest browser mode with the plugin, or Playwright 1.65 or later driven from Node with `@effect/platform-node` to read the build's statements.
- For the plugin, Vite 8.3.6 or a later 8.x release. For the `strict-css` command, `@effect/platform-node` and Node 22.15 or later. Both are optional peers: the other modules need neither.

```sh
pnpm add @kutur-kit/strict-css@^0.1.0 'effect@^4.2.0'
```

## Your first look

Add `strictCss()` from `@kutur-kit/strict-css/vite` to your Vite plugins. In `intro.css.ts`, define the space between items once and override it for wider screens.

<!-- demo: packages/strict-css/test/guide/intro.css.ts -->

```ts
import * as Cond from "@kutur-kit/strict-css/Cond";
import * as Look from "@kutur-kit/strict-css/Look";

export const stack = Look.make({
  display: "flex",
  flexDirection: "column",
  gap: { rest: "0.5rem", [Cond.minWidth("48rem")]: "1rem" },
});
```

Import `stack` by name in your view. With `Style` from `@kutur-kit/strict-css/effect-ui/Style`, use `Style.on(h, "div", stack)`. If two conditions can both apply and neither is more specific, the type checker asks you to define the overlap.

## Verification

Run `strict-css check src` to check style modules without Vite. Use `strict-css extract src --out app.css` to write a static stylesheet. The build checks text, borders, SVG paint and focus rings against the surfaces and themes you declare. Use the browser audit to check actual layout, clipping and rendered pixels.

See the [reference](./reference.md) for tokens, recipes, component contracts, build options, audit rules, error codes and limitations.
