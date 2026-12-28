---
"@kutur-kit/strict-css": minor
---

**Breaking change.** The checks that drive the page require `Audit.Driver`, a service that only `Audit.layerPlaywright` provides. It holds nothing and says that the page can be driven. These checks are `Audit.checkWidths`, `Audit.breakpoints`, `Audit.verifyScenario`, `Audit.popup`, `Audit.checkPopup`, `Audit.interactions` and `Audit.checkInteractions`, and `Audit.checkGroup` and `Audit.auditGroup` where the type of the options says `states: "all"` or holds a `sequence`. They do not compile under `Audit.layerVitest`, which cannot drive the page.

If you pass `Audit.checkGroup` or `Audit.auditGroup` as a callback whose requirements TypeScript infers, as in `Effect.forEach(groups, Audit.checkGroup)`, it requires `Audit.Driver` for every group, also one at rest. The same holds for `pipe`, `Effect.flatMap` and `Array.prototype.map`. To check groups at rest under Vitest, write the call: `Effect.forEach(groups, (group) => Audit.checkGroup(group))`. A callback parameter that is itself typed with `Audit.Host` alone hides the requirement: a driven group checked through it compiles under Vitest and fails at run with an `AuditError` of reason `InvalidOption`.

- `Audit.interactions(options)` and `Audit.checkInteractions(options)` take no page: they drive the host's. Remove the first argument.
- An effect or a layer you annotate by hand names both services where it drives the page: `Audit.Host | Audit.Driver`. That includes a group whose options' type says `states: "all"` or holds a `sequence`. An annotation by `ReturnType<typeof Audit.checkGroup>` or `ReturnType<typeof Audit.auditGroup>` takes the last signature and so asks for the driver at rest too, so let TypeScript infer the type from the call.
- A layer that wraps the host of `Audit.layerPlaywright` needs `Layer.provideMerge` in place of `Layer.provide` to keep the driver.
- `Audit.Host` keeps its optional `page`, and a check drives the page of the host it measures through. A host that wraps another spreads it, `Audit.Host.of({ ...host, screenshot })`, to keep the page. If the driver is there and the host has no page, as one built without the spread, the check fails with an `AuditError` of reason `InvalidOption` before it resizes the window or sends an input.
- `Audit.PlaywrightPage` requires the members the checks drive, which each page of Playwright has: `locator`, `mouse`, `keyboard`, `touchscreen`, `viewportSize` and `setViewportSize`. A page you write by hand needs them too. It also needs four methods that were optional within them: `keyboard.up`, `mouse.click`, `locator().click` and `locator().tap`.
- `Audit.InteractionPage` is gone. Name `Audit.PlaywrightPage`.
- The locator of `Audit.PlaywrightPage` has no `focus` and no `press`. Call `page.locator(selector).focus()` and `page.locator(selector).press(key)` on the `Page` of Playwright that you give the layer.

Without the driver, as in a test run that checks no types, the checks fail in one of two ways:

- `checkWidths`, `breakpoints`, `verifyScenario`, `popup`, `checkPopup`, `interactions` and `checkInteractions` die with "Service not found: @kutur-kit/strict-css/Audit/Driver".
- `checkGroup` and `auditGroup` fail with an `AuditError` of reason `InvalidOption` for a group that drives the page, now before they measure. It makes no difference whether you write the options as a literal or type them as `Audit.GroupOptions`, as `Audit.tabs` and `Audit.toggleGroup` return them. In a direct call, the types refuse only options whose type says that the group is driven. `checkControls` and `auditControls` take such a group in their `groups` under both layers, and without the driver they fail with the same error when its turn comes, after the groups before it are checked.
