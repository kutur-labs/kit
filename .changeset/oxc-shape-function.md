---
"@kutur-kit/oxc": patch
---

`anti-slop/no-shape-in-symbol-names` no longer reports an exported binding named `shape`: a constructor named for the CSS function `shape()`, as `Css.shape` of `@kutur-kit/strict-css` is. A local binding named `shape`, and any other name with `shape` in it, is still reported.

`kit/strict-css-condition-key` reads the first of each branch given to `Css.when` as it reads a condition given to `Cond.and`: a test typed as text, such as `"@supports:display:grid"` or `"style(--tone=loud)"`, is reported, since no constructor checked it.
