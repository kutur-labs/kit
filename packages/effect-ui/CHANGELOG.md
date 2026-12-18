# @kutur-kit/ui

## 0.1.1

### Patch Changes

- Import `toggleGroup` and `segmentedTabs` from `@kutur-kit/ui/audit` to test keyboard navigation, selection, focus and pointer interactions. The presets can move focus and change selection on the test page.
- Keep ToggleGroup and segmented Tabs aligned when pressed. Separate adjacent controls and match their inner corner radii to the inset.
- Let segments grow with enlarged text and wrap long ToggleGroup labels on narrow screens. Keep focused tabs in view and selected labels visible in forced colors.

Requires `@kutur-kit/strict-css@^0.1.2`.

## 0.1.0

### Minor Changes

- First stable release of 43 components for Effect UI, from Button to VirtualList. Import each component from its own module, such as `@kutur-kit/ui/button`. Import its recipes and override contracts from the matching style module, such as `@kutur-kit/ui/button.css`.
- Use `effectUi()` from `@kutur-kit/ui/vite` to compile the components with your app's styles. Apps without Vite can import `@kutur-kit/ui/strict.css`.
- Customize the light and dark themes with `/tokens` and `/looks`. Use the `/audit` preset with the strict-css browser audit to check rendered pages.

Requires Effect 4.2 or later in the 4.x series and `@kutur-kit/strict-css@^0.1.1`.
