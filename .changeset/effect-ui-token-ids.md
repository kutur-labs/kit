---
"@kutur-kit/effect-ui": minor
---

The package's token groups are labelled without the `effectUi` prefix: `palette`, `corners`, `scale`, `type`, `tone`, `box`, `device`, `layers`, `focusColor` and the ground `ground`. A group's id is the build's, so an app's own `palette` is its own group, read apart from the package's. A theme of the package's `palette` that reads an app's own `palette` passes the types.
