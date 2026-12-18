# @kutur-kit/strict-css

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
