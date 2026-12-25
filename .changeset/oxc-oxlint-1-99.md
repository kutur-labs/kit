---
"@kutur-kit/oxc": minor
---

Requires Oxlint 1.99, Oxfmt 0.84 and `@effect/tsgo` 0.80. Type-aware rules run on tsrs 7.1.0.

- `anti-slop/require-readable-spacing` accepts consecutive single-line bindings without a blank line between them at module scope, as it did inside functions. A binding with its own comment still starts a new group.
