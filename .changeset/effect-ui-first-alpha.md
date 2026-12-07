---
"@kutur-kit/effect-ui": minor
---

First alpha release: components of [effect/ui/kit](https://github.com/Effect-TS/effect/tree/main/packages/effect/src/ui/kit), drawn with `@kutur-kit/strict-css` as Effect UI view functions. Each element of a component has a function that makes it, applies effect/ui/kit's part and draws it with one recipe, with a `style` option for a caller's override, made for the element's contract.

It replaces `@kutur-kit/effect-ui-stylex`, which drew the same components with StyleX and gets no further releases. When upgrading, import from `@kutur-kit/effect-ui`, use `effectUi()` from `/vite` in place of the StyleX preset, and write overrides and themes with `@kutur-kit/strict-css`.

- 43 components, each an entry of its own, such as `/button`, with its style module as another, such as `/button.css`: its recipes, whose contracts an app's override is made for. They are Accordion, AlertDialog, Autocomplete, Avatar, Button, Calendar, Checkbox, CheckboxGroup, Collapsible, Combobox, DateField, DatePicker, Dialog, Drawer with DrawerProvider, Field, Fieldset, FileDrop, Form, Input, Menu with ContextMenu, Menubar, Meter, NavigationMenu, NumberField, OTPField, Popover, PreviewCard, Progress, RadioGroup, RangeCalendar, ScrollArea, Select, Separator, Slider, Switch, Tabs, TimeField, Toast, Toggle, ToggleGroup, Toolbar, Tooltip and VirtualList.
- `/tokens`, `/looks`, `/conds` and `/facts` are the design the components are made of, for an app's own style modules: the token groups a theme sets, the shared looks, the conditions, and what effect/ui/kit writes on each part.
- `/icons` draws the components' glyphs and an app's own in the box of a line.
- `/vite` is `effectUi()`, the `@kutur-kit/strict-css` plugin for an app that draws this package.
- `/reset.css` holds the two rules a look cannot express, and `/strict.css` the compiled stylesheet for an app with no plugin.
- `/testing` is a browser audit of edges, focus, targets, reflow, clipped text, motion and forced colors.
