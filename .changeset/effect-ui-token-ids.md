---
"@kutur-kit/effect-ui": minor
---

The package's token groups are labelled without the `effectUi` prefix: `palette`, `corners`, `scale`, `type`, `tone`, `box`, `device`, `layers`, `focusColor` and the ground `ground`. A group's id is the build's, so an app's own `palette` is its own group, read apart from the package's. A theme of the package's `palette` or `tone` that reads an app's own group of that label passes the types, also where the app's palette has the package's token names. An override of a component that themes an app's own `tone` in place of the package's is a type error.
