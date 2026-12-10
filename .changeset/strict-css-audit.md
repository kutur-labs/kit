---
"@kutur-kit/strict-css": minor
---

Add `/Audit`, the accessibility audit of a page in a browser, as an Effect module for an app's tests.

- `Audit.run` gives the findings of one run and `Audit.check` fails with `AuditFailed` carrying them. A finding is a class of its rule (`Edge`, `Focus`, `Target`, `Reflow`, `Clipped`, `Motion`, `State`, `Inline`, `Unmeasured`) with what was measured in its `reason`. A run that cannot measure fails with `AuditError`, whose `reason` says why.
- `Audit.layerVitest` runs the checks in Vitest browser mode's page and `Audit.layerPlaywright(page)` in a Playwright page driven from Node, with the program the package build bundles into one script. Each layer records motion from when it is built until its scope closes, through navigations and `page.setContent`.
- `Audit.layerDefaults` gives a scope its options, such as a library's preset, and `Audit.merge` joins two. `Audit.variations` are the seven browser contexts to run the audit in, as data.
