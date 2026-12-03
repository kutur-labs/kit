---
"@kutur-kit/effect-ui-stylex": minor
---

First alpha release. StyleX for [Effect UI](https://github.com/Effect-TS/effect/tree/main/packages/effect/src/ui) apps, under `@kutur-kit/effect-ui` and under an app's own drawn elements. `effectUiStylex()` from `/vite` compiles the styles in dev, build and Vitest. `/style` holds the types of a drawn element's `style` option, `/reset.css` the two rules StyleX cannot express, and `/compiled` the guard that names the fix when no plugin compiled the styles. `/testing` checks a page in Chromium for what axe-core leaves out, and for a class that an inline style of effect/ui/kit's shadows.

Requires Effect 4.2.0 or later, which ships Effect UI as `effect/ui`.

The package replaces `@kutur-kit/foldkit-stylex`, which styled `@foldkit/ui`. It has no `XStyle.view` or `sx`: draw an element with `stylex.attrs(...)` in the function that creates it, or use the components of `@kutur-kit/effect-ui`. Rename `foldkitStylex()` to `effectUiStylex()`.
