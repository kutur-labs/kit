# @kutur-kit/effect-ui-stylex

## 0.1.0-alpha.0

### Minor Changes

- afef502: First alpha release. 43 components of [effect/ui/kit](https://github.com/Effect-TS/effect/tree/main/packages/effect/src/ui/kit), drawn with StyleX as Effect UI view functions, and the StyleX setup an app needs to compile them. Each element of a component has a function that creates it, applies effect/ui/kit's part and sets its class, with a typed `style` option that is applied last.

  - Actions: `Button`, `Toggle`, `ToggleGroup`, `Toolbar`.
  - Forms: `Field`, `Fieldset`, `Form`, `Input`, `NumberField`, `OTPField`, `Select`, `Combobox`, `Autocomplete`, `FileDrop`.
  - Choices: `Checkbox`, `CheckboxGroup`, `RadioGroup`, `Switch`, `Slider`.
  - Dates: `Calendar`, `RangeCalendar`, `DateField`, `TimeField`, `DatePicker`.
  - Overlays: `Dialog`, `AlertDialog`, `Drawer` with `DrawerProvider`, `Popover`, `Tooltip`, `PreviewCard`, `Toast`.
  - Navigation: `Menu` with `ContextMenu`, `Menubar`, `NavigationMenu`, `Tabs`.
  - Layout and display: `Accordion`, `Collapsible`, `ScrollArea`, `Separator`, `VirtualList`, `Avatar`, `Meter`, `Progress`.

  Every pressable control takes the same `variant`, `tone` and `size`. An icon's box is the line of the text beside it and sits in the control's cap, a field's label and caption start where its icon does, edges are hairlines of shadow and corners are squircles where the browser draws them. The tokens in `/tokens.stylex` are StyleX variables that an app themes with `stylex.createTheme`, for the page or for one region. `/looks` and `/icons` hold what the components share, for elements of your own.

  The package ships `stylex.create` calls and no CSS. `effectUiStylex()` from `/vite` compiles them and the app's own styles in dev, build and Vitest. `/style` holds the types of a drawn element's `style` option, `/reset.css` the two rules StyleX cannot express, and `/compiled` the guard that names the fix when no plugin compiled the styles. `/testing` checks a page in Chromium for what axe-core leaves out, and for a class that an inline style of effect/ui/kit's shadows.

  Requires Effect 4.2.0 or later, which ships Effect UI as `effect/ui`, `effect/ui/html` and `effect/ui/kit`.

  The package replaces `@kutur-kit/foldkit-stylex` and `@kutur-kit/foldkit-stylex-theme`, which styled `@foldkit/ui`. It has no `XStyle.view` or `sx`: draw an element with `stylex.attrs(...)` in the function that creates it, or use the package's components. Rename `foldkitStylex()` to `effectUiStylex()`.
