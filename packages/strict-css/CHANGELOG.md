# @kutur-kit/strict-css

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
