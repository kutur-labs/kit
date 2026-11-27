---
"@kutur-kit/effect-ui-stylex-theme": minor
---

First alpha release. The components of [@effect/ui-kit](https://github.com/Effect-TS/ui), styled with `@kutur-kit/effect-ui-stylex`: a token-driven look with light and dark schemes. Each component the core has a namespace for has a module, such as `@kutur-kit/effect-ui-stylex-theme/dialog`, which exports it themed under @effect/ui-kit's name, with `restyle` to layer your styles over the theme's. `/tokens.stylex` holds the tokens, and `/testing` checks their contrast in a browser.

The package replaces `@kutur-kit/foldkit-stylex-theme`, which styled `@foldkit/ui`. When moving from it, rename the `--fks-*` custom properties to `--eus-*`, and call a component's module export where you called its namespace's `view`.

Effect UI is not on npm. Install `@effect/ui` and `@effect/ui-kit` from the commit the README names, both from the same one.
