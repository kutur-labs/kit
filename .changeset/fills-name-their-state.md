---
"@kutur-kit/strict-css": minor
---

The types refuse audit options that set `selectionContrast` without `distinct`, as they already refuse `indicator` and `selection` without it. Such a check always failed at run time, because the audit had no attribute to tell the selected controls from the others. Name the attribute, for example `distinct: "aria-pressed"`. Options that come without types are still checked at run time and fail with `AuditError` of reason `InvalidOption`.
