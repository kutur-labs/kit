# anti-slop

Source: https://github.com/dmmulroy/anti-slop
Revision: `c44ef22ca116d0ba62a3ff663a0bd13a3f3fa40b`

Copied `src/` without upstream test files. Licenses, including the nested eslint-stylistic license, are retained.

Used by the `/anti-slop` preset. Vendored files are typechecked but excluded from linting and formatting. Keep `@oxlint/plugins` pinned to the Oxlint version.

Local change: `shared/dictionary-types.ts` uses `?? null` for an indexed access to compile with `noUncheckedIndexedAccess`. Preserve this when updating.

Local change: `rules/no-shape-in-symbol-names.ts` skips a property key or JSX attribute that names a CSS or SVG property, such as `shapeOutside` or `cornerShape`, because CSS owns those names. It also skips the exported binding named `shape`, a constructor named for the CSS function `shape()`, as `Css.shape` of `@kutur-kit/strict-css` is; a local binding or any other name with `shape` in it is still reported. Preserve this when updating.

Local change: `rules/no-runtime-typeof.ts` reads its option as `option["allowInTypeGuards"]` to compile with `noPropertyAccessFromIndexSignature`. Preserve this when updating.
