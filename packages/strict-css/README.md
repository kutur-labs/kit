# @kutur-kit/strict-css

Write CSS properties in TypeScript. Strict CSS checks the properties and conditions, then compiles them to a stylesheet and class names. You can apply those classes to plain HTML, DOM elements or components in any framework that renders HTML.

The package requires `effect`. Only the optional `effect-ui/Style` and `effect-ui/Render` modules import `effect/ui`. For ready-made Effect UI components, see [Kutur UI](https://kit.kuturlabs.com/docs/effect-ui).

## Install

```sh
pnpm add @kutur-kit/strict-css 'effect@^4.2.2'
```

Import the modules you use by subpath. There is no root export.

## Your first look

A **look** is a set of CSS declarations. Save this one as `intro.css.ts`. It stacks children vertically with a gap of `0.5rem`. At viewport widths of `48rem` and above, the gap grows to `1rem`.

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

In `intro.ts`, pass the look to `Drawing.make`. The first return value is the complete class string. This example applies it to a new DOM element.

<!-- demo: packages/strict-css/test/guide/intro.ts -->

```ts
import * as Drawing from "@kutur-kit/strict-css/Drawing";

import { stack } from "./intro.css.ts";

export function createStack() {
  const element = document.createElement("div");
  const [classes] = Drawing.make(stack);

  element.className = classes;

  return element;
}
```

Call `document.body.append(createStack())` from your browser entry point. In a template or JSX component, pass the same string to `class` or `className`.

For variants such as size or tone, use a **recipe**. Pass its props to `Drawing.make(recipe, { props })`. The second return value contains inline CSS declarations for dynamic values. If your renderer takes a style object, use `Drawing.declarations(recipe, { props })`. A custom binding must also enforce any restrictions on state attributes and inline styles. See [renderer bindings](https://kit.kuturlabs.com/docs/packages/strict-css#a-binding-for-another-renderer).

With Effect UI, import `Style` from `@kutur-kit/strict-css/effect-ui/Style` and call `Style.on(h, "div", stack)`. This binding applies the styles and checks subsequent writes to the element.

## Load the stylesheet

| Build setup                       | What to do                                                                                                                                                                                     |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Vite                              | Import `strictCss` from `@kutur-kit/strict-css/vite` and add `strictCss()` to `plugins`. Vite links the CSS from `index.html`. For server-rendered HTML, use `href` from `virtual:strict-css`. |
| Kutur UI                          | Use `effectUi()` from `@kutur-kit/ui/vite` in place of `strictCss()`. It compiles the component styles and your styles together.                                                               |
| Static HTML or another bundler    | Run `pnpm exec strict-css extract src --out app.css` and link `app.css` from your HTML. Extraction writes CSS only. It leaves your JavaScript unchanged.                                       |
| Server rendering without a plugin | Import `Sheet` from `@kutur-kit/strict-css/Sheet` and read `Sheet.css()` after the style modules have run.                                                                                     |

Without compilation, importing style modules in a browser runs the style code and inserts rules at runtime. Use the Vite plugin to keep that code out of the browser bundle. Deploy the generated CSS and JavaScript together because class names can change between builds.

## Requirements

- Use Effect 4.2.2 or a later 4.x release. This release is tested with effect 4.2.2. The optional binding depends on the `effect/ui` builder and hook order, which are experimental and may change in a patch release.
- Use TypeScript 5.4 or newer with `strict`. Enable `allowImportingTsExtensions` for the `.ts` imports in these examples.
- Target browsers that support cascade layers, `:where()`, `:has()`, `@property`, `color-mix()` and `light-dark()`. Container queries, `@scope` and `@starting-style` require browser support when you use them.
- The Vite plugin requires Vite 8.3.6 or a later 8.x release. The CLI requires Node 22.19 or newer and `@effect/platform-node`. Install the latter with `pnpm add -D '@effect/platform-node@^4.2.2'`.

## Verification

Run your TypeScript checker first. It catches invalid property values and ambiguous conditions. For example, if hover and focus set different values for the same property, specify which value applies when both match.

Run `pnpm exec strict-css check src` to validate style modules without Vite. The build checks contrast against declared surfaces and themes. It cannot see the final layout. Use `@kutur-kit/strict-css/Audit` in Vitest browser mode with the plugin or with Playwright 1.65 or newer to check rendered pixels, clipping and keyboard focus. Reading build statements from Node requires `@effect/platform-node`.

Use `Audit.checkGeometry`, `Audit.checkGroup` and `Audit.checkStability` to catch overlapping controls, mismatched corner radii and movement during interactions or lazy loading. These checks work with any CSS and require no build statements. `Audit.checkGroup` with `states: "all"` or a `sequence` requires Playwright.

Start with [`Audit.checkControls({ root: "main" })`](./reference.md#check-control-rows-and-shortcuts) in a browser test. It checks shortcut keys and simple field rows and fails on groups that need an explicit layout contract. Use `Audit.auditControls` to see which groups it recognized and which still need a contract.

For a toolbar or segmented control, use [`Audit.checkGroup`](./reference.md#catch-movement-and-overlap-in-a-component) to test clipping, click targets and selection. The Playwright presets `Audit.tabs` and `Audit.toggleGroup` exercise keyboard and pointer input on a disposable page. Tabs also check the active panel. Set `labels: "text"` to require visible button labels. Use `Audit.auditGroup` to see which inputs ran and which measurements were skipped or unavailable. Use `Audit.checkContainerWidths` to test a narrow parent on a wide page.

For a menu, listbox or combobox, use [`Audit.checkPopup`](./reference.md#check-a-popup-that-a-key-opens) with Playwright. It opens the popup by the key of its trigger, also with the trigger scrolled out of the window, and checks that the popup shows, that Escape closes it and that the focus stays on an element that is drawn. Pass `canScrollOut: false` for a trigger that the layout keeps in the window, such as one in a sticky header.

Wrap a key press that removes, disables or replaces what has the focus in [`Audit.checkFocusKept`](./reference.md#check-that-an-action-keeps-the-focus). It fails if the focus ends on nothing, on an element that is not drawn or, where some part is wider and taller than one CSS pixel, out of the window. It presses no key itself, so it runs in Vitest browser mode and with Playwright.

`Geometry.group` derives styles and test expectations from shared data. Keep it in style modules and Node tests. `Audit.checkScenarios` runs a fixture across combinations of width, direction, theme, text size, content and pointer. The fixture applies the settings. Use `Audit.verifyScenario` to check the rendered result.

See the [reference](./reference.md) for the module list, recipes, tokens, build options, audit rules, error codes and limitations.
