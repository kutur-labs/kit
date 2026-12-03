---
"@kutur-kit/effect-ui": minor
---

First alpha release. 43 components of [effect/ui/kit](https://github.com/Effect-TS/effect/tree/main/packages/effect/src/ui/kit), drawn with StyleX as Effect UI view functions: each element of a component has a function that creates it, applies effect/ui/kit's part and sets its class, with a typed `style` option that is applied last.

- Actions: `Button`, `Toggle`, `ToggleGroup`, `Toolbar`.
- Forms: `Field`, `Fieldset`, `Form`, `Input`, `NumberField`, `OTPField`, `Select`, `Combobox`, `Autocomplete`, `FileDrop`.
- Choices: `Checkbox`, `CheckboxGroup`, `RadioGroup`, `Switch`, `Slider`.
- Dates: `Calendar`, `RangeCalendar`, `DateField`, `TimeField`, `DatePicker`.
- Overlays: `Dialog`, `AlertDialog`, `Drawer` with `DrawerProvider`, `Popover`, `Tooltip`, `PreviewCard`, `Toast`.
- Navigation: `Menu` with `ContextMenu`, `Menubar`, `NavigationMenu`, `Tabs`.
- Layout and display: `Accordion`, `Collapsible`, `ScrollArea`, `Separator`, `VirtualList`, `Avatar`, `Meter`, `Progress`.

Every pressable control takes the same `variant`, `tone` and `size`. An icon's box is the line of the text beside it and sits in the control's cap, a field's label and caption start where its icon does, edges are hairlines of shadow and corners are squircles where the browser draws them. The tokens in `/tokens.stylex` are StyleX variables that an app themes with `stylex.createTheme`, for the page or for one region.

Install it with `@kutur-kit/effect-ui-stylex`, a peer, which holds the Vite preset, the reset stylesheet and the browser audit.

Requires Effect 4.2.0 or later, which ships Effect UI as `effect/ui`, `effect/ui/html` and `effect/ui/kit`.
