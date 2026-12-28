---
"@kutur-kit/strict-css": minor
---

**Breaking change.** The checks that drive the page require `Audit.Driver`, a service that only `Audit.layerPlaywright` provides: `Audit.checkWidths`, `Audit.breakpoints`, `Audit.verifyScenario`, `Audit.popup`, `Audit.checkPopup`, `Audit.interactions` and `Audit.checkInteractions`, and `Audit.checkGroup` and `Audit.auditGroup` with a literal `states: "all"` or a `sequence`. Under `Audit.layerVitest` they compiled and always failed. Now they do not compile there.

- `Audit.interactions(options)` and `Audit.checkInteractions(options)` take no page: they drive the host's. Remove the first argument.
- An effect or a layer you annotate by hand names both services where it drives the page: `Audit.Host | Audit.Driver`. That includes a group with `states: "all"` or a `sequence`.
- A layer that wraps the host of `Audit.layerPlaywright` needs `Layer.provideMerge` in place of `Layer.provide` to keep the driver.
- `Audit.PlaywrightPage` requires the members the checks drive, which each page of Playwright has: `locator`, `mouse`, `keyboard`, `touchscreen`, `viewportSize` and `setViewportSize`. A page you write by hand needs them too. It takes in `Audit.InteractionPage`, which is gone.
- `Audit.Host` has no `page`. Read it as `yield* Audit.Driver`.
- A run that checks no types and has no driver dies with "Service not found: @kutur-kit/strict-css/Audit/Driver", where these checks failed with an `AuditError`.

Options typed as `Audit.GroupOptions`, as `Audit.tabs` and `Audit.toggleGroup` return them, still compile under both layers. If they drive the page without Playwright, the check still fails with an `AuditError` of reason `InvalidOption`, now before it measures. The types do not refuse a driven group in the `groups` of `Audit.checkControls` or `Audit.auditControls` either, even with a literal `states: "all"`. Without the driver it fails with the same `AuditError` when its turn comes, after the groups before it are checked.
