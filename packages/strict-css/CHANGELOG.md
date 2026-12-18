# @kutur-kit/strict-css

## 0.1.2

### Patch Changes

- 182df9d: Check grouped controls for clipping, hit targets, visual order, uniform sizes, state differences, clear gaps and expected click outcomes. Share geometry between styles and audits and exercise combinations of viewport, device and content settings. Validate delegated focus, container queries, aspect ratios and box constraints. Let ToggleGroup wrap long labels on narrow screens.
- 182df9d: Derive nested corners with `Css.innerRadius`. Check groups with interaction sequences, pixel comparisons and annotated screenshots. Test hydration, viewport widths and content changes with Audit.
- 182df9d: Add `Audit.layout` to measure horizontal overflow and report layout shifts, affected elements and cumulative layout shift in browser tests.
- 182df9d: Add browser checks for box movement, overlap, alignment, spacing and nested corner radii. Playwright can also check hover, focus and press states.
- 182df9d: Show how to use Strict CSS with the DOM and explain when to install Kutur UI.
- 182df9d: Add Playwright checks for tab and toggle group keyboard navigation, selection and focus. Check scroll position, surrounding layout, text collisions, baselines, visible indicators, fill contrast and overlap during animations. Test container widths independently of the viewport. Fix false hit reports on touching edges in Chromium and WebKit.

  Enable keyboard and interaction checks in the Kutur UI ToggleGroup and segmented tabs presets. These checks can change focus and selection on the test page.

- 182df9d: Check clipped focus rings and invisible labels in forced colors. Wait for resize observers before measuring the page. Exercise tabs and toggles by keyboard, mouse or touch, check Tab and Shift+Tab in both directions and report skipped inputs and unavailable measurements. Check every arrow step in both directions. Require visible text, named icons or screen-reader labels with `labels` and check the contrast of matching panel text with `panelContrast`. Detect clipped panels and low contrast where text crosses a gradient. Verify scenario settings in the browser and reduce failures to reproducible cases.

  Keep selected labels visible in contrast themes and focused tabs in view on narrow screens. Catch invalid lengths, incompatible recipe bounds, missing container capabilities and low contrast from relative colors during compilation.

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
