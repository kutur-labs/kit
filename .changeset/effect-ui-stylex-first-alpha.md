---
"@kutur-kit/effect-ui-stylex": minor
---

First alpha release. StyleX for the components of [@effect/ui-kit](https://github.com/Effect-TS/ui). Each component has a namespace, such as `DialogStyle`, whose `styled` wraps the component once with typed styles for each of its parts, written as StyleX styles or as functions of the part's state. The package adds the CSS a component needs to work and ships no colors, spacing or fonts. `effectUiStylex()` from `@kutur-kit/effect-ui-stylex/vite` compiles the styles, and `@kutur-kit/effect-ui-stylex/testing` checks a page in Chromium for what axe-core leaves out.

The package replaces `@kutur-kit/foldkit-stylex`, which styled `@foldkit/ui`. When moving from it, call `XStyle.styled(Component, styles)` where you called `XStyle.view(X.view, styles)`, pass `sx(...)` to an element's `.class(...)`, and rename `foldkitStylex()` to `effectUiStylex()`. Parts and state are named as @effect/ui-kit names them.

Effect UI is not on npm. Install `@effect/ui` and `@effect/ui-kit` from the commit the README names, both from the same one.
