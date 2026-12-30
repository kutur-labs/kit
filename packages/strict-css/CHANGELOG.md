# @kutur-kit/strict-css

## 0.6.0

### Minor Changes

- 86f81a2: Remove the compile-time flash/zoom prover (`SC117`/`SC118`), `Audit.keycaps`, `Audit.interactions`, `Audit.checkInteractions`, `optical` pixel centering, and the `0.5rem` in-flow `boxShadow` reach refusal. Simplify `Audit.HtmlOptions` and `Audit.WriteHtmlOptions`, and serialize compiler passes with `Effect` `Semaphore`.
- 489be5c: Fix dev-mode pruning of unused style modules by skipping self-watching on the client and safely reading `import.meta.hot.data?.strictCss` after prune. Move dev `/@strict-css/sheet.css` freshness and link-swap updates into `@kutur-kit/strict-css/vite`, removing `@kutur-kit/ui`'s internal middleware override, emitted-JS parsing and live CSSOM `deleteRule` script in favor of a simple `<link>` refresh on style edits and deletions.
- 14a5e3f: **Breaking change** for an exhaustive `match` over the reasons of `AuditError`: it needs a case for the new reason `FocusCheckFailed`.

  Adds `Audit.checkFocusKept(during)` and `Audit.focusKept(during)`, which run an action and check where it leaves the focus without requiring `Audit.Driver`.

  - `KeyboardNavigation` reports a focus on nothing or on an element that is not drawn, and `FocusObscured` one on an element with a part wider and taller than one CSS pixel of which no part shows in the window.
  - `FocusCheckFailed` reports when no focused element was seen during the action, the page did not rest within five seconds, or the document changed.
  - Extracts shared sight and settlement helpers into `sight.ts` with open shadow-root and slot-fallback flat-tree traversal (without cross-realm iframe adoption guards).
  - Simplifies `Audit.checkPopup` scrolling to a bounded inside-out pass over each enclosing scroller (trigger bottom plus one viewport, then scroller bottom), removing the infinite-growth polling and `scrollFurther` retry loop.

## 0.5.0

### Minor Changes

- 4d7d78d: The types refuse audit options that set `selectionContrast` without `distinct`, as they already refuse `indicator` and `selection` without it. Such a check always failed at run time, because the audit had no attribute to tell the selected controls from the others. Name the attribute, for example `distinct: "aria-pressed"`. Options that come without types are still checked at run time and fail with `AuditError` of reason `InvalidOption`.

  A wrapper that takes `distinct` out of typed options and passes on the rest no longer compiles, because the rest may still hold `selectionContrast`: `const { distinct, selection, indicator, ...layout } = options`. Take `selectionContrast` out with them, or pass the whole options on where `distinct` is set, before the destructuring.

- 247623b: **Breaking change.** The checks that drive the page require `Audit.Driver`, a service that only `Audit.layerPlaywright` provides. It holds nothing and says that the page can be driven. These checks are `Audit.checkWidths`, `Audit.breakpoints`, `Audit.verifyScenario`, `Audit.popup`, `Audit.checkPopup`, `Audit.interactions` and `Audit.checkInteractions`, and `Audit.checkGroup` and `Audit.auditGroup` where the type of the options says `states: "all"` or holds a `sequence`. They do not compile under `Audit.layerVitest`, which cannot drive the page.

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

- cc41206: Adds `Audit.checkPopup({ trigger, popup, key, canScrollOut })` and `Audit.popup`, which check in a Playwright page that the popup of a trigger shows in the window when its key opens it. A menu that follows its trigger out of the window, or hides with it, opens out of sight for a reader who tabs to the trigger, scrolls and presses a key.

  - The check runs with the trigger in the window and, without a finding, again with the trigger scrolled out of it. It then puts back the scroll offsets and the focus. If it cannot, it fails unless it has a finding. It does not put back what the keys changed on the page.
  - `canScrollOut` says whether the check can scroll the trigger out of the window, down and by script, and defaults to `true`. Pass `false` for a trigger that the layout keeps there, such as one in a sticky header. The check tries it before it presses a key and fails with an `AuditError` if the page says otherwise, also later if the first visit of a trigger that scrolls out changes that.
  - `PopupVisibility`, a new finding: no part of the popup shows after the key, or a part still shows after Escape.
  - `KeyboardNavigation` also reports a key that leaves the focus on nothing or on an element that is not drawn.
  - `PopupCheckFailed`, a new reason of `AuditError`: the trigger is not one element, takes no focus or shows no part of itself, `canScrollOut` does not hold on the page, the page does not come to rest, the scroll offsets or the focus cannot be put back after a check without a finding, or the document has no scrolling element.

## 0.4.2

### Patch Changes

- 6d08491: A build ends when a module has an `import.meta.glob` pattern that starts with `**`, such as `**/*.md`. The plugin's search for style modules read such a pattern from the root of the file system and did not finish. It now reads the pattern from the app's root, as the bundle does.

## 0.4.1

### Patch Changes

- b676c43: An audit that read a page's pixels answers once the page has drawn as the run put it back. Chromium drew the first frame after the run scrolled back without what it had to paint again while that was out of view, such as a card's `box-shadow`, so the page screenshot of `Audit.layerArtifactsFile` and `Audit.layerArtifactsMemory`, taken straight after the run, was sometimes one of two images of the same page. A run that reads pixels takes two frames longer.

## 0.4.0

### Minor Changes

- c93f2e1: Compare the screenshot files of a diff's two sides with `Audit.diffScreenshots(diff, { before, after })`. It compares the bytes of the PNG files, not decoded pixels, and gives each paired page as `Identical`, `Differs` or `NotCompared`, with their counts. `Audit.formatText` and `Audit.formatMarkdown` print the result. `strict-css audit diff --format text` and `--format markdown` print it after the diff when given both `--before-artifacts` and `--after-artifacts`. A screenshot file that differs refuses no diff.

  The HTML of a report's diff leaves out the two page images of a compared page when both are held in the document, hold the same bytes and were captured at the same viewport size, and the page is comparable with no finding on either side. The page's section says `Screenshot files identical on both sides, not shown`. A diff with no finding change reads `No finding changes`. A report's diff has the screenshot counts beside that verdict, and a page of it whose screenshot files differ while no finding changed is marked in its section and in the table by page, and listed with a link. The diff of one page shows both images, with no counts and no mark. A page of a diff read from a file whose two snapshots a report does not pair keeps both images and has no mark.

  The options of `Audit.formatHtml` and `Audit.writeHtml` follow the artifact, as `Audit.HtmlOptions<T>` and `Audit.WriteHtmlOptions<T>`. A snapshot or a report takes one bundle or directory. A diff takes `{ before, after }` with one side at least, and a link for a side that has a bundle. `links` and `embed: false` are taken where the screenshots they link are given. A value typed `Audit.Reportable`, `any` or by a type parameter takes a `title` alone. `writeHtml` reads a directory once when both sides of a diff are given the same path.

  A finding's `Show before`, `Show after` and `Show on the page` links appear only where the screenshot that holds its box is drawn.

## 0.3.0

### Minor Changes

- 24707b2: Record audit snapshots and compare them with saved baselines. Keep the baselines as files from Node with `Audit.layerSnapshotsFile` or from Vitest browser mode with `Audit.layerSnapshotsVitest`. Audit checks report regressions, duplicate snapshots and gaps in coverage. The CLI prints reports and diffs as text, Markdown or JSON.

  Save viewport screenshots and cropped findings separately from audit snapshots. Attach video and trace paths to the saved captures. A run that cannot save its screenshots fails with `AuditError` of reason `ArtifactsUnsaved`.

  Print a snapshot, a report or a diff as one self-contained HTML document with `Audit.formatHtml`, `Audit.writeHtml`, `strict-css audit report --format html` or `strict-css audit diff --format html`. Given the saved captures (`--artifacts`, or `--before-artifacts` and `--after-artifacts` for a diff), it boxes each finding on its page's screenshot and compares the two sides of a diff side by side or overlaid.

  `AuditedPage` has the viewport's `height`, and its `width` counts a scrollbar, as media queries do. The message of `AuditFailed` gives both, as `1280×720px`.

## 0.2.0

### Minor Changes

- e3a0a2f: Requires Effect 4.2.2 or later. That release changed how `effect/ui` types a view's content, so 0.1 does not type-check with it. Elements drawn with `Style.on` are accepted as children and returned from views again.

  Chromium 161, Firefox 162 and a newer WebKit 27.2 answered for the table of properties, from the W3C's current data:

  - `engines: 3` takes `Css.random`, `ViewTransition`'s `navigation` and `types` and `Cond.displayMode("picture-in-picture")`. `engines: 2` takes `Cond.heading`, `Cond.headingLevel`, the `integrity` of `Css.urlWith`, `borderShape` and the `animationTrigger` and `timelineTrigger` keys.
  - A look takes `displayVisibility`, which WebKit reads.
  - **Breaking change.** `positionVisibility` takes `"anchor-visible"`, the W3C's spelling, in place of `"anchors-visible"`.
  - **Breaking change.** WebKit no longer applies to `::first-line` and `::first-letter` the properties CSS leaves out there. Keys that WebKit alone took, such as `boxDecorationBreak`, are refused, and `engines: 2` refuses `paddingInlineEnd` on a first letter.
  - **Breaking change.** A contrast check refuses a color in `rec2020`. CSS Color 4 changed its curve, which WebKit reads and Chromium and Firefox do not, so one ratio does not hold in every browser. Write the color in `display-p3` or `oklch`.
  - The audit passes over a control that an open modal hides with `aria-hidden` and takes focus back from, as Effect 4.2.2's `Dialog` does. It reported the control's focus as covered. A modal that hides the page and lets the keyboard into it is still reported.
  - Checks under forced colors read Chromium 161's palettes.
  - The audit counts a change of `display-visibility` as no motion under reduced motion, as it does `display`.

## 0.1.3

### Patch Changes

- Use `Audit.checkControls` to check shortcut keys and field rows in pages built with any CSS. Use `Audit.auditControls` to find groups that still need a layout contract.
- Check field and button heights with `Audit.controlRow` and shortcut key proportions with `Audit.keycaps`. Set `optical` with `paint: "pixels"` to check the position and size of painted labels and icons.

## 0.1.2

### Patch Changes

- Use `Audit.layout` to measure horizontal overflow and cumulative layout shift. Check which elements moved during hydration, resizing or content changes.
- Use `Css.innerRadius` to derive nested corners. Check alignment, spacing, overlap and corner radii in the browser, including during hover, focus and press.
- Use `Audit.auditGroup` to test tabs and toggles with a keyboard, mouse or touch. Check focus, selection, scroll position and panel content. The report lists skipped inputs and measurements the browser could not make.
- Declare visible text, named icons or screen-reader labels with `labels`. Check matching panel text with `panelContrast`. Pixel checks catch clipped focus rings, missing labels and low contrast across gradients.
- Test container widths independently of the viewport. Verify scenario settings in the browser and reduce failures to reproducible cases.
- Catch invalid lengths, incompatible recipe bounds, missing container capabilities and low contrast from relative colors at compile time.

## 0.1.1

### Patch Changes

- Check focus ring contrast against Chromium's Linux selection colors as well as its macOS colors under forced colors.

## 0.1.0

### Minor Changes

- First public release of `@kutur-kit/strict-css`. Write typed styles in `*.css.ts` modules and compile them to static CSS with the Vite plugin or the `strict-css` command.

  - Define looks, tokens, themes, responsive conditions and recipes with typed variants. The build shares repeated declarations and variant tables.
  - Use `Drawing.make` with any renderer or apply styles to Effect UI elements with `Style.on`. Part contracts control which styles callers can override.
  - Check contrast, focus indicators, forced colors and reduced motion at build time. Run the browser audit to check rendered pixels, clipping and layout.

  Requires Effect 4.2 or later in the 4.x series. The Vite plugin and CLI have separate optional peers.
