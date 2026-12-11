---
"@kutur-kit/effect-ui": minor
---

The package's surfaces are labelled without the `effectUi` prefix (`raised`, `band`, `field`): a surface's id is the build's, so an app's own `band` is its own. Surfaces that were written twice are one now, imported where they are drawn: `field.capButton` and `field.capButtonActive` (a button in a field's cap, and a combobox's clear button), `segments.clear` (a tab segment at rest) and `segments.raised` (a tab list's indicator and a combobox's chip).
