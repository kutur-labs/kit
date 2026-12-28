---
"@kutur-kit/strict-css": minor
---

**Breaking change.** The checks that drive the page require `Audit.Driver`, a service that only `Audit.layerPlaywright` provides: `Audit.checkWidths`, `Audit.breakpoints`, `Audit.verifyScenario`, `Audit.popup`, `Audit.checkPopup`, `Audit.interactions` and `Audit.checkInteractions`, and `Audit.checkGroup` and `Audit.auditGroup` with a literal `states: "all"` or a `sequence`. They do not compile under `Audit.layerVitest`, which cannot drive the page.

- `Audit.interactions(options)` and `Audit.checkInteractions(options)` take no page: they drive the host's. Remove the first argument.
- An effect or a layer you annotate by hand names both services where it drives the page: `Audit.Host | Audit.Driver`. That includes a group with `states: "all"` or a `sequence`.
- A layer that wraps the host of `Audit.layerPlaywright` needs `Layer.provideMerge` in place of `Layer.provide` to keep the driver.
- A check that drives the page fails with an `AuditError` of the new reason `DriverMismatch`, before it resizes the window or sends an input, if the host and the driver are not of one page. That is so where a wrapped host was given with `Layer.provide` inside the layer of another page, and where a host built by hand names no page. Spread the host you wrap, `Audit.Host.of({ ...host, screenshot })`, and it keeps its page. Under `Audit.checkWidths` a check that measures through the host of another page than the resized one fails with the same reason.
- `Audit.PlaywrightPage` requires the members the checks drive, which each page of Playwright has: `locator`, `mouse`, `keyboard`, `touchscreen`, `viewportSize` and `setViewportSize`. A page you write by hand needs them too.
- `Audit.InteractionPage` is gone. Name `Audit.PlaywrightPage`.
- The locator of `Audit.PlaywrightPage` has no `focus` and no `press`. Call `page.locator(selector).focus()` and `page.locator(selector).press(key)` on the `Page` of Playwright that you give the layer.
- `Audit.Host` has no `page`. Read it as `yield* Audit.Driver`.

Without the driver, as in a test run that checks no types, the checks fail in one of two ways:

- `checkWidths`, `breakpoints`, `verifyScenario`, `popup`, `checkPopup`, `interactions` and `checkInteractions` die with "Service not found: @kutur-kit/strict-css/Audit/Driver".
- `checkGroup` and `auditGroup` fail with an `AuditError` of reason `InvalidOption` for a group that drives the page, now before they measure. It makes no difference whether you write the options as a literal or type them as `Audit.GroupOptions`, as `Audit.tabs` and `Audit.toggleGroup` return them. Only a literal is also refused by the types. `checkControls` and `auditControls` take such a group in their `groups` under both layers, and without the driver they fail with the same error when its turn comes, after the groups before it are checked.
