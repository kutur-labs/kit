# @kutur-kit/ui

## 0.1.1

### Patch Changes

- 182df9d: Export ToggleGroup and segmented Tabs audit presets. Let segments grow with enlarged text.
- 182df9d: Keep segments aligned on press, separate adjacent controls and match the inner corner radii to the measured inset in ToggleGroup and Tabs.
- 182df9d: Check grouped controls for clipping, hit targets, visual order, uniform sizes, state differences, clear gaps and expected click outcomes. Share geometry between styles and audits and exercise combinations of viewport, device and content settings. Validate delegated focus, container queries, aspect ratios and box constraints. Let ToggleGroup wrap long labels on narrow screens.
- 182df9d: Show how to use Strict CSS with the DOM and explain when to install Kutur UI.
- 182df9d: Add Playwright checks for tab and toggle group keyboard navigation, selection and focus. Check scroll position, surrounding layout, text collisions, baselines, visible indicators, fill contrast and overlap during animations. Test container widths independently of the viewport. Fix false hit reports on touching edges in Chromium and WebKit.

  Enable keyboard and interaction checks in the Kutur UI ToggleGroup and segmented tabs presets. These checks can change focus and selection on the test page.

- 182df9d: Check clipped focus rings and invisible labels in forced colors. Wait for resize observers before measuring the page. Exercise tabs and toggles by keyboard, mouse or touch, check Tab and Shift+Tab in both directions and report skipped inputs and unavailable measurements. Check every arrow step in both directions. Require visible text, named icons or screen-reader labels with `labels` and check the contrast of matching panel text with `panelContrast`. Detect clipped panels and low contrast where text crosses a gradient. Verify scenario settings in the browser and reduce failures to reproducible cases.

  Keep selected labels visible in contrast themes and focused tabs in view on narrow screens. Catch invalid lengths, incompatible recipe bounds, missing container capabilities and low contrast from relative colors during compilation.

- Updated dependencies [182df9d]
- Updated dependencies [182df9d]
- Updated dependencies [182df9d]
- Updated dependencies [182df9d]
- Updated dependencies [182df9d]
- Updated dependencies [182df9d]
- Updated dependencies [182df9d]
  - @kutur-kit/strict-css@0.1.2

## 0.1.0

### Minor Changes

- First stable release of 43 components for Effect UI, from Button to VirtualList. Import each component from its own module, such as `@kutur-kit/ui/button`. Import its recipes and override contracts from the matching style module, such as `@kutur-kit/ui/button.css`.
- Use `effectUi()` from `@kutur-kit/ui/vite` to compile the components with your app's styles. Apps without Vite can import `@kutur-kit/ui/strict.css`.
- Customize the light and dark themes with `/tokens` and `/looks`. Use the `/audit` preset with the strict-css browser audit to check rendered pages.

Requires Effect 4.2 or later in the 4.x series and `@kutur-kit/strict-css@^0.1.1`.
