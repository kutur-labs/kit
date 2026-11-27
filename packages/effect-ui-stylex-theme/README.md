# @kutur-kit/effect-ui-stylex-theme

[@effect/ui-kit](https://github.com/Effect-TS/ui)'s components, styled with `@kutur-kit/effect-ui-stylex`. Each component's module exports it styled by the theme, to call as you would @effect/ui-kit's, with `restyle` to layer your styles over the theme's and helpers that draw marks inside your elements, such as a close button's X. The look is built on tokens that an app overrides app-wide, per part or at runtime. Colors follow `color-scheme`; under reduced motion, parts still fade but no longer move. Controls are 32px tall with a 24px pointer target under a mouse, and 44px for both under a finger.

This release themes every component `@kutur-kit/effect-ui-stylex` has a namespace for: Accordion, AlertDialog, Autocomplete, Avatar, Button, Calendar, Checkbox, CheckboxGroup, Collapsible, Combobox, DateField, DatePicker, Dialog, Drawer, Field, Fieldset, FileDrop, Form, Input, Menu, Menubar, Meter, NavigationMenu, NumberField, OTPField, Popover, PreviewCard, Progress, RadioGroup, RangeCalendar, ScrollArea, Select, Separator, Slider, Switch, Tabs, Toast, Toggle, ToggleGroup, Toolbar, Tooltip and VirtualList.

Effect UI is not on npm. This release is tested with commit `87a704bef41b40de8fa7bced97cae5d69c4233a0` of `@effect/ui` and `@effect/ui-kit`, the one `@kutur-kit/effect-ui-stylex` names:

```sh
pnpm add @kutur-kit/effect-ui-stylex@alpha @kutur-kit/effect-ui-stylex-theme@alpha '@stylexjs/stylex@~0.19.1' effect \
  https://pkg.pr.new/Effect-TS/ui/@effect/ui@87a704bef41b40de8fa7bced97cae5d69c4233a0 \
  https://pkg.pr.new/Effect-TS/ui/@effect/ui-kit@87a704bef41b40de8fa7bced97cae5d69c4233a0
pnpm add -D '@stylexjs/unplugin@~0.19.1' 'unplugin@^2.3.11'
```

## Setup

Set up `@kutur-kit/effect-ui-stylex` as its README describes: `effectUiStylex()` in `vite.config.ts` and `vitest.config.ts`, and a stylesheet the page links. `effectUiStylex()` compiles this package too. Put `color-scheme` in that stylesheet, so the colors follow the system's light or dark mode:

```css
:root {
  color-scheme: light dark;
  font-family: system-ui, sans-serif;
}
```

## Use a component

Each component has its own module, which exports it under @effect/ui-kit's name. Call it in a view where you would call @effect/ui-kit's: it takes the same `h` and options, and its parts take the elements you build. A helper draws what the theme adds inside them:

<!-- demo: packages/effect-ui-stylex-theme/test/app/project.ts -->

```ts
import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { sx } from "@kutur-kit/effect-ui-stylex";
import { Button } from "@kutur-kit/effect-ui-stylex-theme/button";
import { Dialog } from "@kutur-kit/effect-ui-stylex-theme/dialog";
import { space } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const styles = stylex.create({
  page: { padding: space.lg },
  actions: {
    display: "flex",
    justifyContent: "flex-end",
    gap: space.sm,
    marginBlockStart: space.md,
  },
});

// The theme's Button with a layer over it, made once.
const Primary = Button.restyle(Button.primary);

const ProjectMessage = UiSchema.TaggedEnum({
  RequestedOpen: {},
  RequestedClose: {},
  PressedDelete: {},
});

export const Project = Html.component({
  name: "Project",
  model: Schema.Struct({ confirming: Schema.Boolean }),
  message: ProjectMessage,
}).make({
  init: () => ({ confirming: false }),
  update: {
    RequestedOpen: ($) => $.evolve({ confirming: true }),
    RequestedClose: ($) => $.evolve({ confirming: false }),
    PressedDelete: ($) => $.evolve({ confirming: false }),
  },
  view: (h, model) =>
    Dialog(h, {
      props: { open: model.confirming },
      onEmit: {
        RequestedOpen: () => ProjectMessage.RequestedOpen(),
        RequestedClose: () => ProjectMessage.RequestedClose(),
        Settled: () => undefined,
      },
      view: (dialog) =>
        h.main
          .class(sx(styles.page))
          .children(
            dialog.trigger(h.button).children("Delete project"),
            dialog
              .portal(h.dialog)
              ?.children(
                dialog.backdrop(h.div),
                dialog
                  .viewport(h.div)
                  .children(
                    dialog
                      .popup(h.div)
                      .children(
                        dialog.title(h.h2).children("Delete the project?"),
                        dialog.description(h.p).children("This cannot be undone."),
                        dialog.close(Dialog.closeButton(h)).attr("aria-label", "Close"),
                        h.div
                          .class(sx(styles.actions))
                          .children(
                            dialog.close(h.button).children("Cancel"),
                            Primary(h, { onPress: ProjectMessage.PressedDelete() }).children(
                              "Delete",
                            ),
                          ),
                      ),
                  ),
              ),
          ),
    }),
});
```

| Component      | Module                                              | Exports                              | Helpers                                                                                                                                                                                                                                                                |
| -------------- | --------------------------------------------------- | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Accordion      | `@kutur-kit/effect-ui-stylex-theme/accordion`       | `Accordion`, `AccordionItem`         | `AccordionItem.chevron`, the mark at the end of `item.trigger`                                                                                                                                                                                                         |
| AlertDialog    | `@kutur-kit/effect-ui-stylex-theme/alert-dialog`    | `AlertDialog`                        | `AlertDialog.closeButton`, the Dialog's corner button, for `alertDialog.close`                                                                                                                                                                                         |
| Autocomplete   | `@kutur-kit/effect-ui-stylex-theme/autocomplete`    | `Autocomplete`                       | `Autocomplete.chevron`, the mark for `autocomplete.icon`; `Autocomplete.cross`, the X of the clear button                                                                                                                                                              |
| Avatar         | `@kutur-kit/effect-ui-stylex-theme/avatar`          | `Avatar`                             |                                                                                                                                                                                                                                                                        |
| Button         | `@kutur-kit/effect-ui-stylex-theme/button`          | `Button`                             | `Button.primary` and `Button.quiet`, layers for `restyle`                                                                                                                                                                                                              |
| Calendar       | `@kutur-kit/effect-ui-stylex-theme/calendar`        | `Calendar`                           | `Calendar.previousIcon` and `Calendar.nextIcon`, the arrows inside `calendar.previous` and `calendar.next`                                                                                                                                                             |
| Checkbox       | `@kutur-kit/effect-ui-stylex-theme/checkbox`        | `Checkbox`                           | `Checkbox.mark`, the tick or the dash inside `checkbox.indicator`                                                                                                                                                                                                      |
| CheckboxGroup  | `@kutur-kit/effect-ui-stylex-theme/checkbox-group`  | `CheckboxGroup`                      |                                                                                                                                                                                                                                                                        |
| Collapsible    | `@kutur-kit/effect-ui-stylex-theme/collapsible`     | `Collapsible`                        | `Collapsible.chevron`, the mark at the end of `collapsible.trigger`                                                                                                                                                                                                    |
| Combobox       | `@kutur-kit/effect-ui-stylex-theme/combobox`        | `Combobox`                           | `Combobox.chevron`, the mark for `combobox.icon`; `Combobox.cross`, the X of the clear button and of a chip's remove button; `Combobox.tick`, the mark for `combobox.itemIndicator`                                                                                    |
| DateField      | `@kutur-kit/effect-ui-stylex-theme/date-field`      | `DateField`                          |                                                                                                                                                                                                                                                                        |
| DatePicker     | `@kutur-kit/effect-ui-stylex-theme/date-picker`     | `DatePicker`                         | `DatePicker.triggerIcon`, the calendar inside `picker.trigger`; `DatePicker.previousIcon` and `DatePicker.nextIcon`, the arrows inside `picker.previous` and `picker.next`                                                                                             |
| Dialog         | `@kutur-kit/effect-ui-stylex-theme/dialog`          | `Dialog`, `DialogTrigger`            | `Dialog.closeButton`, a quiet button with an X in the popup's corner, for `dialog.close`                                                                                                                                                                               |
| Drawer         | `@kutur-kit/effect-ui-stylex-theme/drawer`          | `Drawer`, `DrawerProvider`           | `Drawer.closeButton`, the Dialog's corner button, for `drawer.close`                                                                                                                                                                                                   |
| Field          | `@kutur-kit/effect-ui-stylex-theme/field`           | `Field`                              | `Field.input` and `Field.textarea`, an `<input>` and a `<textarea>` with the Input's look, for `field.control`                                                                                                                                                         |
| Fieldset       | `@kutur-kit/effect-ui-stylex-theme/fieldset`        | `Fieldset`                           |                                                                                                                                                                                                                                                                        |
| FileDrop       | `@kutur-kit/effect-ui-stylex-theme/file-drop`       | `FileDrop`                           |                                                                                                                                                                                                                                                                        |
| Form           | `@kutur-kit/effect-ui-stylex-theme/form`            | `Form`                               |                                                                                                                                                                                                                                                                        |
| Input          | `@kutur-kit/effect-ui-stylex-theme/input`           | `Input`                              |                                                                                                                                                                                                                                                                        |
| Menu           | `@kutur-kit/effect-ui-stylex-theme/menu`            | `Menu`, `MenuTrigger`, `ContextMenu` | `Menu.chevron`, a chevron after a trigger's label that turns while the menu is open; `Menu.tick`, the mark for `menu.checkboxItemIndicator`; `Menu.submenuArrow`, the arrow at the end of an item that opens a submenu; `Menu.cross`, the X of a filter's clear button |
| Menubar        | `@kutur-kit/effect-ui-stylex-theme/menubar`         | `Menubar`                            |                                                                                                                                                                                                                                                                        |
| Meter          | `@kutur-kit/effect-ui-stylex-theme/meter`           | `Meter`                              |                                                                                                                                                                                                                                                                        |
| NavigationMenu | `@kutur-kit/effect-ui-stylex-theme/navigation-menu` | `NavigationMenu`                     | `NavigationMenu.vertical`, a layer for `restyle` that stands the links in a column                                                                                                                                                                                     |
| NumberField    | `@kutur-kit/effect-ui-stylex-theme/number-field`    | `NumberField`                        | `NumberField.minus` and `NumberField.plus`, the marks inside the two buttons; `NumberField.scrub`, the mark inside `numberField.scrubAreaCursor`                                                                                                                       |
| OTPField       | `@kutur-kit/effect-ui-stylex-theme/otp-field`       | `OTPField`                           |                                                                                                                                                                                                                                                                        |
| Popover        | `@kutur-kit/effect-ui-stylex-theme/popover`         | `Popover`, `PopoverTrigger`          |                                                                                                                                                                                                                                                                        |
| PreviewCard    | `@kutur-kit/effect-ui-stylex-theme/preview-card`    | `PreviewCard`, `PreviewCardTrigger`  |                                                                                                                                                                                                                                                                        |
| Progress       | `@kutur-kit/effect-ui-stylex-theme/progress`        | `Progress`                           |                                                                                                                                                                                                                                                                        |
| RadioGroup     | `@kutur-kit/effect-ui-stylex-theme/radio-group`     | `RadioGroup`                         |                                                                                                                                                                                                                                                                        |
| RangeCalendar  | `@kutur-kit/effect-ui-stylex-theme/range-calendar`  | `RangeCalendar`                      | `RangeCalendar.previousIcon` and `RangeCalendar.nextIcon`, the arrows inside `calendar.previous` and `calendar.next`                                                                                                                                                   |
| ScrollArea     | `@kutur-kit/effect-ui-stylex-theme/scroll-area`     | `ScrollArea`                         |                                                                                                                                                                                                                                                                        |
| Select         | `@kutur-kit/effect-ui-stylex-theme/select`          | `Select`                             | `Select.chevron`, the mark for `select.icon` and the scroll arrows; `Select.tick`, the mark for `select.itemIndicator`                                                                                                                                                 |
| Separator      | `@kutur-kit/effect-ui-stylex-theme/separator`       | `Separator`                          |                                                                                                                                                                                                                                                                        |
| Slider         | `@kutur-kit/effect-ui-stylex-theme/slider`          | `Slider`                             |                                                                                                                                                                                                                                                                        |
| Switch         | `@kutur-kit/effect-ui-stylex-theme/switch`          | `Switch`                             |                                                                                                                                                                                                                                                                        |
| Tabs           | `@kutur-kit/effect-ui-stylex-theme/tabs`            | `Tabs`                               |                                                                                                                                                                                                                                                                        |
| Toast          | `@kutur-kit/effect-ui-stylex-theme/toast`           | `ToastProvider`                      | `ToastProvider.closeIcon`, the X inside `toastProvider.close`                                                                                                                                                                                                          |
| Toggle         | `@kutur-kit/effect-ui-stylex-theme/toggle`          | `Toggle`                             |                                                                                                                                                                                                                                                                        |
| ToggleGroup    | `@kutur-kit/effect-ui-stylex-theme/toggle-group`    | `ToggleGroup`                        |                                                                                                                                                                                                                                                                        |
| Toolbar        | `@kutur-kit/effect-ui-stylex-theme/toolbar`         | `Toolbar`                            |                                                                                                                                                                                                                                                                        |
| Tooltip        | `@kutur-kit/effect-ui-stylex-theme/tooltip`         | `Tooltip`                            |                                                                                                                                                                                                                                                                        |
| VirtualList    | `@kutur-kit/effect-ui-stylex-theme/virtual-list`    | `VirtualList`                        | `VirtualList.rows`, a layer for `restyle` that draws each item as a row of text                                                                                                                                                                                        |

A themed component is a function with the call signature of @effect/ui-kit's, not the component itself. Keep @effect/ui-kit's own where its identity matters, such as a Scene's `givenChild(Dialog, model)` or `Story.parts(Dialog, ...)`: `import { Dialog as UiDialog } from "@effect/ui-kit"`.

The helpers take the view's `h` and carry no text: copy and names stay yours, such as the close button's `.attr("aria-label", "Close")`.

Some components need something from your view:

- Accordion: draw the items with the theme's `AccordionItem`, each `item.trigger(h.button)` inside its `item.header(h.h3)`, and `AccordionItem.chevron(h, item)` after the trigger's label. A hairline ends each item. The panel opens over its height as a Collapsible's does. `orientation: "horizontal"` puts the items side by side.
- AlertDialog: the Dialog's look on the Dialog's parts. `AlertDialog.restyle` takes the styles objects `Dialog.restyle` takes, and the themed `DialogTrigger` opens it.
- Autocomplete: as Combobox, with `Autocomplete.cross` and `Autocomplete.chevron`. It selects nothing, so it has no chips and no item indicator.
- Avatar: a circle as tall as a button. Give the image an `alt`, and layer `inlineSize` and `blockSize` on `root` for another size.
- Button: a part that is a button takes the Button's look, so `dialog.trigger(h.button)` and `dialog.close(h.button)` need nothing more. For another look there, apply your button last, as `Primary(h, { element: dialog.close(h.button) })`: of two styled parts on one element, the one applied last wins.
- Button: a disabled button takes no pointer, so with `focusableWhenDisabled` a tooltip on it opens from the keyboard only.
- Calendar: draw `calendar.heading(h.h2)`, the two arrows and `calendar.grid(h.table)` as children of `calendar.root(h.div)`, which lays them out: the month between the arrows, over the grid. Draw `Calendar.previousIcon(h)` and `Calendar.nextIcon(h)` inside `calendar.previous(h.button)` and `calendar.next(h.button)`, and name both buttons. The calendar is seven `size.control` days wide, which is 308px under a finger: a 320px page holds it with 6px of padding on each side.
- Checkbox: draw `checkbox.indicator(h.span).children(Checkbox.mark(h, checkbox))` inside `checkbox.root(h.button)`, and name the checkbox with a `<label>`. The box centres itself on the label's first line.
- CheckboxGroup: the root is a column. Put each checkbox in it with its label, and draw the checkboxes with the theme's `Checkbox`.
- Collapsible: draw `Collapsible.chevron(h, collapsible)` after the trigger's label. The panel opens and closes over its height and fades, and leaves the page when that ends; under reduced motion it fades only. With `hiddenUntilFound`, a match the browser finds in the panel takes its room at once. The panel clips what reaches outside it.
- Combobox: draw the input inside `combobox.inputGroup(h.div)`, followed by the clear button, the trigger or both, as direct children of the group: they lie over the input's end, which leaves room for as many as there are. Name each, since it holds a mark alone: `combobox.clear({ element: h.button })?.attr("aria-label", "Clear").children(Combobox.cross(h))` and `combobox.trigger(h.button.attr("aria-label", "Show options")).children(combobox.icon(h.span).children(Combobox.chevron(h)))`. End each item in `combobox.itemIndicator({ element: h.span, value })?.children(Combobox.tick(h))`, and give `combobox.empty(h.div)` the message for a text that matches nothing. With `multiple`, draw the chips and then the input inside `combobox.chips(h.div)`, which wraps them, and key each: `combobox.chip({ element: h.div.key(value), value })` and `combobox.input(h.input.key("input"))`. Without keys a new chip takes the input's place among its siblings, and the input that is built after it has lost the focus. Between two groups, draw `combobox.separator` for the eye alone, as the Select's entry says. The popup is at least as wide as the group; pass `sideOffset` for a gap between the two. With `inputInPopup` the trigger is the field, and the theme has no look for that yet: restyle `trigger` there.
- DateField: the input fills its container, as an Input does. Name it with a `<label>`.
- DatePicker: lay out `picker.input(h.input)` and `picker.trigger(h.button)` yourself, such as in a row, with `DatePicker.triggerIcon(h)` inside the trigger, which needs an `aria-label`. Draw the calendar's parts inside `picker.popup(h.div)` as for a Calendar. @effect/ui-kit gives a date picker no transition status: the popup plays an animation as it shows and fades out while the positioner stays shown, so do not set `display` on `positioner`. Under a finger the calendar is 344px tall, more than a 640px screen leaves above or below an input in its middle, where @effect/ui-kit lets the popup reach off the page: pass `collisionAvoidance: { side: "shift", fallbackAxisSide: "none" }` for it to slide over the input instead.
- Dialog: the popup and the backdrop fade from the transition status @effect/ui-kit gives them, and the dialog leaves the page when the popup's exit ends. A dialog a server renders open shows once the page's script runs. `Dialog.closeButton(h)` sets its own class, so a `.class(...)` of yours on it replaces its look.
- Drawer: the popup is a sheet at the edge `swipeDirection` names, the bottom unless you pass one. It slides in from that edge and follows a swipe, and the other parts look as a Dialog's. `drawer.swipeArea({ element: h.div })` is a strip one pointer target thick along that edge of the window, which covers what the page has there. For the page to step back from an open drawer, draw `provider.indentBackground(h.div)` and then the page inside `provider.indent(h.div)`, with the themed `DrawerProvider`.
- Field: the root stacks the label, the control, the description and the error. The control takes its look from the themed component drawn on it, as `Input(h, { element: field.control(h.input), props })` or `checkbox.root(field.control(h.button))`. For a `<textarea>`, or an `<input>` the browser keeps the value of, pass the helper: `field.control(Field.textarea(h))`. An invalid field draws the edge and the focus ring of its control and of each `field.member` in `color.danger`, whichever of the two parts on the element is applied last. A disabled field dims them and draws no invalid edge, as it shows no error. Pass `disabled: field.disabled` to the control's own component, as @effect/ui-kit says, so that its other parts follow.
- Fieldset: it has no frame. The root spaces the fields under the legend, which may be a `<legend>` or the usual `<div>`. A disabled fieldset dims its legend, and each `Field` inside dims its own parts.
- FileDrop: the root is a dashed zone that centres what you put in it: the trigger, which is a button like any other, and text of yours that says what the zone takes, which it draws muted. A disabled zone keeps the pointer, so the browser does not open a file dropped on it.
- Form: the theme sets nothing on a form, whose layout is yours. Lay your forms out once with `Form.restyle({ root: styles.form })`.
- Input: it fills its container. A `readonly` attribute of yours draws it as a well.
- Menu: a trigger is a button like any other; end its label in `Menu.chevron(h)`, for a `MenuTrigger` too. An item shows its label. End a checkbox item in `menu.checkboxItemIndicator({ element: h.span, value })?.children(Menu.tick(h))` and a radio item in `menu.radioItemIndicator({ element: h.span, value })`, which draws its own dot, and the item that opens a submenu in `Menu.submenuArrow(h)`. The popup is 12rem wide at least and lays its items out in a column; a horizontal menu's layout is yours. @effect/ui-kit centres a menu under its trigger: pass `align: "start"` to line the two up, and `sideOffset` for a gap. With a filter, draw `menu.input(h.input)` first in the popup and `menu.clear(h.button)?.children(Menu.cross(h))` after it, which lies over the input's end, then the items in `menu.list(h.div)`, which scrolls under the input. A change @effect/ui-kit marks as instant, such as a menu the keyboard opens, skips the fade. `ContextMenu` and `MenuTrigger` take the styles objects `Menu.restyle` takes: a context menu reads `contextTrigger` for its area, which shows the focus ring.
- Menubar: draw each menu inside `menubar.root(h.div)` with this package's `Menu`. Its trigger then draws as an item of the bar: its label alone, filled under the pointer and while its menu is open. The root lays the menus out in a row, or in a column with `orientation: "vertical"`.
- Meter: draw `meter.label(h.span)` and `meter.value(h.span)` in the root, then `meter.indicator(h.div)` inside `meter.track(h.div)`. The label and the value share a line over the track.
- NavigationMenu: the links stand in a row, and the one drawn with `active: true` is filled. @effect/ui-kit writes `orientation` on no part, so for a column pass the layer too: `NavigationMenu.restyle(NavigationMenu.vertical)`.
- NumberField: draw `NumberField.minus(h)` and `NumberField.plus(h)` inside the two buttons, and `NumberField.scrub(h)` inside `numberField.scrubAreaCursor(h.span)`. The root stacks the scrub area, which usually holds the label, over the group, a row of the input and the buttons in the order you draw them. The scrub area shows a horizontal drag: set your own `cursor` on it with `direction: "vertical"`.
- OTPField: the root is a row of slots that wraps. Six slots fit a 320px page with 1rem of padding.
- Popover: draw `popover.arrow(h.div)` inside the popup for a diamond that points at the trigger, and pass a `sideOffset` of 8 or more to leave it room. Give the trigger an `id` of your own, as `popover.trigger({ element: h.button.id("share") })`: @effect/ui-kit numbers a trigger that has none and counts on when the dialog inside the popover renders by itself, which leaves the trigger of an open popover at `aria-expanded="false"`. The trigger and `popover.close(h.button)` take the Button's look; the backdrop takes none.
- PreviewCard: the trigger is an underlined link in the color of the text around it. Draw `previewCard.arrow(h.div)` inside the popup as for a Popover.
- Progress: the parts are the Meter's. While the value is `null`, a segment sweeps across the track, or fades in place under reduced motion.
- RadioGroup: draw `radioGroup.indicator({ element: h.span, value })` inside each `radioGroup.radio({ element: h.button, value })`, and name each radio with a `<label>`. The root is a column, and the ring centres itself on the label's first line.
- RangeCalendar: the Calendar's layout and helpers. A band joins the days of the range, with the accent on its first and last day. While another range is picked, the days of the value keep the band without its ends.
- ScrollArea: give the root a height with a class of your own or a layer; the viewport fills it. Draw both `scrollArea.scrollbar({ element: h.div, thumb: h.div })` and the corner after the viewport. The scrollbars show while the pointer is over the area or it scrolls.
- Select: draw `select.value(h.span)` and `select.icon(h.span).children(Select.chevron(h))` inside the trigger, and in each item `select.itemText(h.div)` before `select.itemIndicator({ element: h.span, value })?.children(Select.tick(h))`. The popup is at least as wide as the trigger and no taller than the room beside it. It scrolls its items itself; with the scroll arrows, draw the items in `select.list(h.div)` between `select.scrollUpArrow({ element: h.div })?.children(Select.chevron(h))` and the same for `scrollDownArrow`. Laid over its trigger, as @effect/ui-kit places a select by default, the popup fades without scaling. A listbox holds options and groups of them alone, and axe-core reports `select.separator` in one: draw it for the eye, as `select.separator(h.div).attrs({ role: "presentation", "aria-orientation": undefined })`.
- Separator: a hairline with no margin. A vertical one is as tall as the flex row it stands in.
- Slider: draw `slider.indicator(h.div)` inside `slider.track(h.div)`, and the track and each `slider.thumb({ element: h.div, input: h.input })` inside `slider.control(h.div)`. The control ends half a thumb short of the root at each end, so a thumb stays inside the root. Name each thumb on its input. A vertical slider is as tall as its container.
- Switch: draw `parts.thumb(h.span)` inside `parts.root(h.button)`, and name the switch with a `<label>`. The track centres itself on the label's first line.
- Tabs: the active tab is underlined. Draw `tabs.indicator(h.span)` inside the list, after the tabs, for a line that slides between them: the tab keeps its own line until @effect/ui-kit has measured the indicator in the browser, so server HTML marks the active tab too. Pass `orientation: "vertical"` for a list beside its panels.
- Toast: draw each toast as `toastProvider.root`, then `toastProvider.content` around the title, the description, an action and the close button, which takes `ToastProvider.closeIcon(h)` and an `aria-label`. The toasts are a column in the corner at the end of the page's last line, the newest at the bottom, and the column does not collapse. The viewport inherits its font from where you draw it. A toast whose `type` is `"error"` shows its title in `color.danger`.
- Toggle: the theme's button, with the accent on its edge and a deeper fill while pressed.
- ToggleGroup: the root is a row of the items, or a column when vertical, and each item is a toggle.
- Toolbar: the root is a row that wraps, or a column when vertical. `toolbar.button` and `toolbar.input` take their look from the component you draw them with, as `Button(h, { element: toolbar.button({ element: h.button, value }) })` or `toolbar.button({ element: toggleGroup.item({ element: h.button, value }), value })`; the toolbar dims an item it disables. `toolbar.link` is a quiet button.
- Tooltip: the trigger takes no look, so apply it to a themed control, as `Button(h, { element: tooltip.trigger(h.button) })`. Draw `tooltip.arrow(h.div)` inside the popup as for a Popover. The popup plays an animation as it shows and fades out while the positioner stays shown, so do not set `display` on `positioner`.
- VirtualList: the viewport is a bordered panel 20rem high; layer a `blockSize` on `viewport` for another height. The items take no look unless you layer one, such as `VirtualList.rows` for rows of text. The list part takes no padding, so reset a `<ul>`'s own on the element, as `virtualList.list(h.ul.class(sx(styles.flush)))`.

## Tokens

`@kutur-kit/effect-ui-stylex-theme/tokens.stylex` exports the token groups, `ThemeOverrides` and `ThemePreset`. Each token reads its `--eus-*` custom property and falls back to the default. The greys mix `color.text` into `color.surface` in OKLab, so a preset that sets those two gets matching greys.

| Token               | Custom property            | Default                                                                                                                                                                                                                                                                                                     | Used for                                                                                                                                                                  |
| ------------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `color.surface`     | `--eus-color-surface`      | `light-dark(#ffffff, #111113)`                                                                                                                                                                                                                                                                              | Backgrounds of controls and panels, and the switch's thumb while off                                                                                                      |
| `color.text`        | `--eus-color-text`         | `light-dark(#18181b, #ededed)`                                                                                                                                                                                                                                                                              | Text                                                                                                                                                                      |
| `color.subtle`      | `--eus-color-subtle`       | `color-mix(in oklab, var(--eus-color-text) 5%, var(--eus-color-surface))`                                                                                                                                                                                                                                   | The resting fill of fields, buttons and triggers; hovered quiet buttons, links and calendar days, the active item, the current link, today's date and drag-and-drop lists |
| `color.border`      | `--eus-color-border`       | `color-mix(in oklab, var(--eus-color-text) 10%, var(--eus-color-surface))`                                                                                                                                                                                                                                  | Hairlines: separators, the resting edges of fields, buttons, triggers and draggable items, the arrow's edge, and the empty part of slider, meter and progress tracks      |
| `color.control`     | `--eus-color-control`      | `color-mix(in oklab, var(--eus-color-text) 50%, var(--eus-color-surface))`                                                                                                                                                                                                                                  | The edges of checkboxes, radios and switches, and of a hovered field, button or trigger; the switch's track while off, and the edge of a file drop's zone                 |
| `color.muted`       | `--eus-color-muted`        | `color-mix(in oklab, var(--eus-color-text) 62%, var(--eus-color-surface))`                                                                                                                                                                                                                                  | Descriptions, placeholders, group headings, chevrons, quiet buttons, and inactive tabs and links                                                                          |
| `color.accent`      | `--eus-color-accent`       | `var(--eus-color-text)`                                                                                                                                                                                                                                                                                     | Focus rings, checked and selected controls, primary buttons, the active tab's line, and the fill of sliders, meters and progress bars                                     |
| `color.onAccent`    | `--eus-color-on-accent`    | `var(--eus-color-surface)`                                                                                                                                                                                                                                                                                  | Marks and text on the accent: the tick, the switch's thumb once on, the selected date and a primary button's label                                                        |
| `color.danger`      | `--eus-color-danger`       | `light-dark(#b91c1c, #f87171)`                                                                                                                                                                                                                                                                              | Invalid fields, error toasts and a meter at its worst                                                                                                                     |
| `color.overlay`     | `--eus-color-overlay`      | `light-dark(rgb(0 0 0 / 0.4), rgb(0 0 0 / 0.6))`                                                                                                                                                                                                                                                            | The backdrop behind a dialog                                                                                                                                              |
| `space.xs`          | `--eus-space-xs`           | `0.25rem`                                                                                                                                                                                                                                                                                                   | Padding of lists and panels; gaps between a field's label and its control, between a number field's input and its buttons, and between a code's slots                     |
| `space.sm`          | `--eus-space-sm`           | `0.5rem`                                                                                                                                                                                                                                                                                                    | Gaps between a control and its label; padding of list items                                                                                                               |
| `space.md`          | `--eus-space-md`           | `0.75rem`                                                                                                                                                                                                                                                                                                   | Padding of buttons, fields and popovers; gaps between the fields of a fieldset                                                                                            |
| `space.lg`          | `--eus-space-lg`           | `1rem`                                                                                                                                                                                                                                                                                                      | Padding of dialogs                                                                                                                                                        |
| `space.xl`          | `--eus-space-xl`           | `1.5rem`                                                                                                                                                                                                                                                                                                    | Gaps between groups, such as the fieldsets of a form                                                                                                                      |
| `size.control`      | `--eus-size-control`       | `2rem`                                                                                                                                                                                                                                                                                                      | The height of buttons, fields, triggers, tabs, list items and calendar days: at least 2.75rem under a coarse pointer                                                      |
| `size.target`       | `--eus-size-target`        | `1.5rem`                                                                                                                                                                                                                                                                                                    | The smallest pointer target of every control: at least 2.75rem under a coarse pointer                                                                                     |
| `size.mark`         | `--eus-size-mark`          | `1rem`                                                                                                                                                                                                                                                                                                      | Checkboxes, radios, the slider's thumb and the switch, which is two marks wide                                                                                            |
| `radius.control`    | `--eus-radius-control`     | `0.375rem`                                                                                                                                                                                                                                                                                                  | Controls and list items                                                                                                                                                   |
| `radius.panel`      | `--eus-radius-panel`       | `calc(var(--eus-radius-control, 0.375rem) + 0.25rem)`                                                                                                                                                                                                                                                       | Popovers, lists, dialogs, toasts and a file drop's zone: around items inset by `space.xs`, the two corners share a centre                                                 |
| `fontSize.xs`       | `--eus-font-size-xs`       | `0.75rem`                                                                                                                                                                                                                                                                                                   | Group headings, captions and the calendar's weekdays                                                                                                                      |
| `fontSize.sm`       | `--eus-font-size-sm`       | `0.8125rem`                                                                                                                                                                                                                                                                                                 | Descriptions, labels and tooltips                                                                                                                                         |
| `fontSize.md`       | `--eus-font-size-md`       | `0.875rem`                                                                                                                                                                                                                                                                                                  | Controls, list items, panels and toasts                                                                                                                                   |
| `fontSize.lg`       | `--eus-font-size-lg`       | `1rem`                                                                                                                                                                                                                                                                                                      | Dialog titles                                                                                                                                                             |
| `lineHeight.xs`     | `--eus-line-height-xs`     | `1rem`                                                                                                                                                                                                                                                                                                      | Group headings, captions and the calendar's weekdays                                                                                                                      |
| `lineHeight.sm`     | `--eus-line-height-sm`     | `1.125rem`                                                                                                                                                                                                                                                                                                  | Descriptions, labels and tooltips                                                                                                                                         |
| `lineHeight.md`     | `--eus-line-height-md`     | `1.25rem`                                                                                                                                                                                                                                                                                                   | Controls, list items, panels and toasts; a field's block padding centres one such line                                                                                    |
| `lineHeight.lg`     | `--eus-line-height-lg`     | `1.5rem`                                                                                                                                                                                                                                                                                                    | Dialog titles, which the close button centres on                                                                                                                          |
| `fontWeight.medium` | `--eus-font-weight-medium` | `500`                                                                                                                                                                                                                                                                                                       | Buttons, tabs, labels, triggers' values and titles                                                                                                                        |
| `fontWeight.strong` | `--eus-font-weight-strong` | `600`                                                                                                                                                                                                                                                                                                       | Headings                                                                                                                                                                  |
| `motion.instant`    | `--eus-motion-instant`     | `100ms`                                                                                                                                                                                                                                                                                                     | Hover colors, the press of a button, and popovers, lists, dialogs and toasts as they leave                                                                                |
| `motion.fast`       | `--eus-motion-fast`        | `150ms`                                                                                                                                                                                                                                                                                                     | Popovers and lists as they enter, a highlight fading out, chevrons, ticks, a radio's dot and the switch's thumb                                                           |
| `motion.slow`       | `--eus-motion-slow`        | `200ms`                                                                                                                                                                                                                                                                                                     | Dialogs and toasts as they enter, meter and progress fills, and the indeterminate progress sweep at 10 times                                                              |
| `motion.easing`     | `--eus-motion-easing`      | `cubic-bezier(0.23, 1, 0.32, 1)`                                                                                                                                                                                                                                                                            | Every transition but the progress value, which is linear                                                                                                                  |
| `shadow.panel`      | `--eus-shadow-panel`       | `inset 0 1px 0 light-dark(transparent, rgb(255 255 255 / 0.04)), 0 0 0 1px var(--eus-color-border, color-mix(in oklab, var(--eus-color-text) 10%, var(--eus-color-surface))), 0 4px 12px -2px light-dark(rgb(0 0 0 / 0.08), transparent), 0 12px 32px -8px light-dark(rgb(0 0 0 / 0.12), rgb(0 0 0 / 0.5))` | Popovers, lists, dialogs, toasts and dragged items: its ring, in `color.border`, is their edge, so they draw a border only under forced colors, which drop shadows        |
| `shadow.control`    | `--eus-shadow-control`     | `0 1px 2px light-dark(rgb(0 0 0 / 0.05), transparent)`                                                                                                                                                                                                                                                      | Buttons, the thumbs of switches and sliders, and draggable items                                                                                                          |

Use the tokens in your own styles to match the look: `stylex.create({ note: { color: color.muted } })`.

`color-mix()` and the defaults that read other tokens resolve where the tokens are defined, at `:root`. A part that sets `color.surface` or `color.text` for itself must set the greys, `color.subtle`, `color.border`, `color.control` and `color.muted`, plus `color.accent` and `color.onAccent`, or they keep the page's values. Set them as tokens on the part: a `--eus-*` property set below `<html>` reaches no token.

## Dark mode

The colors are `light-dark()` pairs, so they follow `color-scheme`, dialogs and popups in the top layer included. The `:root` line in Setup follows the system. For a manual toggle, set `document.documentElement.style.colorScheme` to `"light"` or `"dark"`, from a Command or a mount. A server that knows the choice writes it on `<html>`; otherwise the page shows the system's scheme until that code runs.

## Customise

| Want                           | Write                                                                                                 | Why it works                                                                                                                                                                                                                                                                                                                                    |
| ------------------------------ | ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Extend some parts              | `Dialog.restyle({ popup: styles.wide })`                                                              | The theme is the first styles object, and later ones win property by property. A shorthand that StyleX would apply under the theme's longhand fails to compile and names the longhand to set, except inside `::before` and other pseudo-elements (see Limitations).                                                                             |
| One of the theme's layers      | `Button.restyle(Button.primary)`, or `Button.restyle(Button.primary, { root: styles.pill })`          | A helper such as `Button.primary` is a styles object like yours.                                                                                                                                                                                                                                                                                |
| Drop a property the theme sets | `Dialog.restyle({ popup: styles.unpadded })`, with `unpadded: { padding: null }`                      | `null` removes the earlier value.                                                                                                                                                                                                                                                                                                               |
| Change tokens app-wide         | A `.stylex.ts` file with `--eus-*` keys, imported once by the client entry                            | Keys starting with `--` keep their names, at `:root`, which every part inherits.                                                                                                                                                                                                                                                                |
| Change tokens for one part     | `stylex.create({ inverted: { [color.surface]: "…", [color.text]: "…", … } })`, in that part's layer   | Sets those tokens on the part; the others keep their values. Set the greys, `color.accent` and `color.onAccent` too (see Tokens). A size there replaces its coarse-pointer value too, so give it one: `{ [size.control]: { default: "2.5rem", "@media (pointer: coarse)": "2.75rem" } }`; the `touch` variation catches a size that forgets it. |
| Switch tokens at runtime       | `--eus-*` on `<html>`                                                                                 | Every token reads them at `:root`.                                                                                                                                                                                                                                                                                                              |
| Your own look                  | `SwitchStyle.styled(Switch, look)` from `@kutur-kit/effect-ui-stylex`, with @effect/ui-kit's `Switch` | The core needs nothing from this package; the styles may use these tokens or none.                                                                                                                                                                                                                                                              |

`restyle` returns a function with the component's call signature, as the core's `styled` does. Call it once, at module scope, as `const Primary = Button.restyle(Button.primary)`, since each call builds a new function, and use the result in place of the component. A layer is checked as the core checks its own: a part the component does not have, a property @effect/ui-kit writes inline and a state the part does not have all fail to compile. Write a layer kept apart from the call with `satisfies` and the component's `Styles` from the core, such as `satisfies DialogStyle.Styles`.

`Dialog` and `DialogTrigger` take the same styles objects: `DialogTrigger.restyle(layer)` reads the layer's `trigger`, so a detached trigger looks like the dialog's own.

`Menu`, `MenuTrigger` and `ContextMenu` take the same styles objects too: a `MenuTrigger` reads their `trigger`, and a `ContextMenu` their `contextTrigger` for the area that opens it.

`Popover` and `PopoverTrigger`, and `PreviewCard` and `PreviewCardTrigger`, share their styles objects the same way, and `DrawerProvider.restyle(layer)` reads the `indent` and `indentBackground` of a Drawer's layer. `AlertDialog.restyle` takes a Dialog's layers. `DatePicker.restyle` takes a Calendar's layer as its `calendar`, so one object restyles a calendar on the page and the one in the picker.

App-wide values go in a file such as `src/brand.stylex.ts`. `satisfies ThemeOverrides` makes a misspelt name fail to compile:

<!-- demo: packages/effect-ui-stylex-theme/test/app/brand.stylex.ts -->

```ts
import type { ThemeOverrides } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";

import * as stylex from "@stylexjs/stylex";

export const brand = stylex.defineVars({
  "--eus-color-accent": "light-dark(#c2410c, #fb923c)",
  "--eus-radius-control": "0",
  "--eus-space-md": { default: "1rem", "@media (min-width: 48rem)": "1.25rem" },
} satisfies ThemeOverrides);
```

Write `--eus-*` colors as `light-dark()` pairs to keep dark mode. A value may vary by condition, as `--eus-space-md` does here.

## Switch tokens at runtime

A theme picker sets presets of `--eus-*` values on `<html>`. Type each preset as `ThemePreset`, which takes plain strings, as `style.setProperty` does, and clear the previous one first, so tokens the new preset leaves out return to their defaults. Call `applyPreset` from a Command or a mount, since `update` and `view` stay pure:

<!-- demo: packages/effect-ui-stylex-theme/test/app/presets.ts -->

```ts
import type { ThemePreset } from "@kutur-kit/effect-ui-stylex-theme/tokens.stylex";

import { Schema } from "effect";

export const Preset = Schema.Literals(["Kit", "Ember", "Paper"]);

export type Preset = typeof Preset.Type;

// Kit keeps the theme's defaults. Colors are light-dark() pairs, so dark mode keeps working. Ember
// adds a hue; Paper changes surface and text, and the greys mixed from them follow. The panel radius
// is the control radius plus 0.25rem unless a preset sets it, as Paper does for square corners.
export const presets = {
  Kit: {},
  Ember: {
    "--eus-color-accent": "light-dark(#b45600, #fb923c)",
    "--eus-radius-control": "2px",
  },
  Paper: {
    "--eus-color-surface": "light-dark(#fffbeb, #1c1917)",
    "--eus-color-text": "light-dark(#1c1917, #fafaf9)",
    "--eus-color-accent": "light-dark(#15803d, #6fc884)",
    "--eus-radius-control": "0px",
    "--eus-radius-panel": "0px",
  },
} satisfies Record<Preset, ThemePreset>;

// Clears the preset before, so the tokens this one leaves out return to their defaults.
export const applyPreset = (preset: Preset): void => {
  const { style } = document.documentElement;

  for (const name of Array.from(style)) {
    if (name.startsWith("--eus-")) {
      style.removeProperty(name);
    }
  }

  for (const [name, value] of Object.entries(presets[preset])) {
    style.setProperty(name, value);
  }
};
```

A preset may change the colors, the radius (`--eus-radius-control`, which `--eus-radius-panel` follows unless the preset sets it) or the density (the `--eus-space-*` values, `--eus-size-control` and `--eus-size-target`, which never go below 44px under a coarse pointer). Presets that set different tokens combine with object spread. Values set on `<html>` win over those in `src/brand.stylex.ts`.

## Contrast

In both schemes, the defaults give text, `color.muted` and `color.danger` at least 4.5:1 on `color.surface` and `color.subtle`, and `color.onAccent` 4.5:1 on `color.accent`. The edges of controls (`color.control`) and `color.accent`, which draws the focus ring, reach 3:1 on both. `color.border` stays far below 3:1: it draws separators, and the resting edge of fields, triggers and buttons, which the `color.subtle` fill marks until a hover turns the edge to `color.control` and focus adds the ring. Do not use it for a control's only edge.

When you override a color, check the pairs with `tokenContrast` from `@kutur-kit/effect-ui-stylex-theme/testing`, in a browser test of a page that loads a themed component. It finds the tokens in the page's stylesheets, measures each pair in light and dark as the browser computes it, and returns one finding per pair below its minimum, naming the colors measured and the custom property to change. A translucent color is measured over what it lies on: the surface over the page's `Canvas`, the other backgrounds over the surface. A value that is no color gets one finding in place of its pairs:

```ts
import { tokenContrast } from "@kutur-kit/effect-ui-stylex-theme/testing";

// Vitest browser mode
expect(tokenContrast()).toEqual([]);
expect(tokenContrast({ preset: paper })).toEqual([]);
expect(tokenContrast({ part: "#inverted-panel" })).toEqual([]);

// Playwright
expect(await page.evaluate(tokenContrast, { preset: paper })).toEqual([]);
```

`preset` takes a `ThemePreset` and sets it on `<html>` for the call, in place of the `--eus-*` values there. `part` measures under the element it selects and adds a `derived` finding when that part sets `color.surface` or `color.text` but keeps the page's greys, `color.accent` or `color.onAccent`. Its advice names the token on the part, such as `color.accent on #inverted-panel`. `tokenContrast` throws when no stylesheet from the page's origin defines the tokens, or when `part` matches nothing.

The core's `audit` asks every field for a 3:1 edge at rest. Pass it this package's `hairline`, the selector of the text fields the theme rests on a hairline, so it asks them for their fill instead. A read-only field is a well, marked by its fill alone: `color.text` on a mix of 8% `color.text` into `color.surface`, which no token names. It takes no input, so it gets no hover edge. `tokenContrast` checks the 3:1 of `color.control` that a hover gives the others:

```ts
import { hairline } from "@kutur-kit/effect-ui-stylex-theme/testing";
import { audit } from "@kutur-kit/effect-ui-stylex/testing";

expect(await page.evaluate(audit, { hairline })).toEqual([]);
```

## Forced colors

Under forced colors, such as Windows High Contrast, the browser swaps each color that is not a system color for one of the user's, which would turn the theme's fills into the background. So there `color.accent` is `Highlight`, `color.onAccent` is `HighlightText`, `color.control` and `color.danger` are `CanvasText`, whatever `--eus-*` says. Separators and the empty part of a track take `GrayText`, and edges keep the browser's own colors. Panels, whose edge is `shadow.panel`'s ring, draw a border instead, since forced colors drop shadows. A list's active item and the current link take `Highlight` and `HighlightText`. Checked, selected and filled parts keep showing their state, and the marks, drawn in `currentColor`, follow. The browser picks the other colors per element, such as `LinkText` for a link.

A token you set on one part replaces its system color too, so give that value one of its own: `{ [color.accent]: { default: "…", "@media (forced-colors: active)": "Highlight" } }`.

A part of your own that puts `color.onAccent` on `color.accent` needs `forcedColorAdjust: "none"`, as the theme's parts do, or the browser replaces its fill and its label can vanish against the new one; every color inside it must then be a system color under forced colors, since the browser no longer swaps them.

## Errors you may see

| Mistake                                                                 | Last line                                                                                                                                                                                          |
| ----------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `"--eus-color-acent"` in a `defineVars` that satisfies `ThemeOverrides` | `'"--eus-color-acent"' does not exist in type 'ThemeOverrides'.`                                                                                                                                   |
| `color.acent` as a key                                                  | `Did you mean 'accent'?`                                                                                                                                                                           |
| `Button.restyle({ root: styles.flat })`, with `flat: { padding: 0 }`    | `"An earlier styles object sets paddingBlock and paddingInline on this part, which StyleX applies over padding whatever the order. Set paddingBlock and paddingInline in this styles object too."` |
| `ButtonStyle.styled(Button, layer)` with this package's `Button`        | `"styled takes @effect/ui-kit's own component, and this one is already styled. Pass every styles object to one styled call: later ones win, and each is checked against the ones before."`         |
| `DialogStyle.styled(Dialog, layer)` with this package's `Dialog`        | `is missing the following properties from type 'Headless<`                                                                                                                                         |

The theme counts as the first styles object of `restyle`, and a themed component takes its layers through `restyle`, never through the core's `styled`. Other mistakes in a layer, such as a part the component does not have or a property the part cannot set, fail with the core's messages, listed in its README.

## Limitations

- The switch, the tabs and the dialog's corner button draw their `size.target` pointer target with `::before`. A `::before` of yours on those parts merges into it property by property, keeping the target's size and position, so draw decorations with `::after`.
- A sliding Tabs indicator needs `:has()`, which tells the active tab that the indicator shows. A browser without it draws the tab's line and the indicator's over each other, which looks the same.
- A layer wins over the theme's look, and a styled part applied later to the same element wins over both, as the core's README describes for any two parts.
- The slider's thumb draws its pointer target with `::before` as well, and the panel of a Collapsible or an Accordion item draws the room above and below its content with `::before` and `::after`, so a pseudo-element of yours on those parts merges into the theme's.
- A `<ul>` or `<ol>` as a VirtualList's list keeps the browser's inline padding: the core lets no styles object set a padding on that part, since @effect/ui-kit writes its block padding. Reset it with a class of your own on the element.
- The checkbox's box, a radio's ring and a number field's buttons draw their `size.target` pointer target with `::before` too.
- An OTPField's slots are `<input>` elements, which take no `::before`. They are a little taller than wide, so that the corners `radius.control` rounds leave a slot its 44px target under a finger: a slot with a larger radius needs a larger size.
- An invalid field reaches its control through a custom property of the theme's own, `--_eus-field-edge`, which the theme's controls read for their edge and their focus ring. A control of yours inside the theme's `Field` takes the field's state in a layer instead: `Field.restyle({ control: (state) => state.invalid && styles.invalid })`.
- Under forced colors `color.danger` is `CanvasText`, as every control's edge is there, so an invalid field shows by its error alone: draw `field.error` in every field that can be invalid.
- A Tooltip's and a DatePicker's popup fade out through `transition-behavior: allow-discrete` on `display` and `overlay`. A browser without them hides the popup at once.
- The theme's looks enter through transitions and keyframe animations, never `@starting-style`: StyleX's runtime injection, which `effectUiStylex()` turns on under Vitest, keeps only the first `@starting-style` rule a page loads. A layer of yours that uses several shows one of them in a browser test.
- The calendar's days and arrows, the date picker's trigger and a toast's close button draw their `size.target` pointer target with `::before` too.
- A Menu's trigger and a NavigationMenu's links draw their `size.target` pointer target with `::before` too.
- The input of a Combobox or an Autocomplete leaves room for its buttons through `:has()`, which counts the buttons in the input group. A browser without it lets a long text run under them.
- A Menubar reaches the triggers of the menus inside it through custom properties of the theme's own, `--_eus-menu-trigger-edge`, `--_eus-menu-trigger-fill` and `--_eus-menu-trigger-shadow`, which the themed Menu's trigger reads. A trigger of your own look inside the theme's Menubar draws as you style it.
- A Select's scroll arrows lie over the list's first and last item, and @effect/ui-kit takes each away a frame after the list has reached that end. The core's `audit` measures within one task, so it reports the last item of a list that scrolls as covered: audit a select whose list fits its popup.
