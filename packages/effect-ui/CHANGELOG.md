# @kutur-kit/ui

## 0.1.0-alpha.0

### Minor Changes

- First alpha release of 43 components for Effect UI, from Button to VirtualList. Import each component from its own module, such as `@kutur-kit/ui/button`. Import its recipes and override contracts from the matching style module, such as `@kutur-kit/ui/button.css`.
- Use `effectUi()` from `@kutur-kit/ui/vite` to compile the components with your app's styles. Apps without Vite can import `@kutur-kit/ui/strict.css`.
- Customize the light and dark themes with `/tokens` and `/looks`. Use the `/audit` preset with the strict-css browser audit to check rendered pages.

Requires Effect 4.2 or later in the 4.x series and `@kutur-kit/strict-css@^0.1.1`.
