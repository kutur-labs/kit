---
"@kutur-kit/oxc": minor
---

The `/foldkit-stylex` preset is removed with the packages it linted, and `@stylexjs/eslint-plugin` is no longer a peer. Their successor, `@kutur-kit/effect-ui`, draws with `@kutur-kit/strict-css`, whose style modules the `/strict-css` preset lints. When upgrading, remove `@kutur-kit/oxc/foldkit-stylex` and `dist/foldkit-stylex.json` from your config, and the `kit/foldkit-stylex-*` rules from your overrides and suppression comments.

The new `/effect-ui` preset is for an app that draws with Effect UI. `kit/effect-ui-internal-import` reports an import of a module under an `internal` directory of effect/ui, or of a file of the effect package: effect exports neither, so both change without a version.
