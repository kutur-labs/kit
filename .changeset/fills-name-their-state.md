---
"@kutur-kit/strict-css": minor
---

The types refuse audit options that set `selectionContrast` without `distinct`, as they already refuse `indicator` and `selection` without it. Such a check always failed at run time, because the audit had no attribute to tell the selected controls from the others. Name the attribute, for example `distinct: "aria-pressed"`. Options that come without types are still checked at run time and fail with `AuditError` of reason `InvalidOption`.

A wrapper that takes `distinct` out of typed options and passes on the rest no longer compiles, because the rest may still hold `selectionContrast`: `const { distinct, selection, indicator, ...layout } = options`. Take `selectionContrast` out with them, or pass the whole options on where `distinct` is set, before the destructuring.
