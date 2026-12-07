# @kutur-kit/effect-ui

The components of [effect/ui/kit](https://github.com/Effect-TS/effect/tree/main/packages/effect/src/ui/kit), drawn with [@kutur-kit/strict-css](https://github.com/kutur-labs/kit/tree/main/packages/strict-css). effect/ui/kit is headless: it gives a component's behaviour, its state and its accessibility, and leaves every element to the view. This package draws those elements as view functions, each with one recipe, and gives an app the tokens, the looks and the contracts they are made of.

It draws 43 components in 44 modules, from Button to VirtualList. Each is listed under [A component](#a-component), and shown in every state by the gallery, an app in this repository.

## Requirements

- Effect 4.2.0 or a later 4.x release, which ships Effect UI as `effect/ui`. Every export of `effect/ui` is marked unstable: this release is tested with effect 4.2.0.
- `@kutur-kit/strict-css`, a peer, with the browsers it asks for: cascade layers, `:where()`, `:has()`, `@property`, `color-mix()` and `light-dark()`.
- Vite 8.3.6 or a later 8.x release for the preset. It is an optional peer.

```sh
pnpm add @kutur-kit/effect-ui@alpha @kutur-kit/strict-css@alpha 'effect@^4.2.0'
```

## Usage

### The build

`effectUi()` is the plugin of `@kutur-kit/strict-css` for an app that draws this package. Put it in the Vite config and in the Vitest config, in place of `strictCss()`: it takes the same options. It compiles the app's style modules and this package's as one, so the package's classes take the app's names and only the looks the app draws add rules.

```ts
import { effectUi } from "@kutur-kit/effect-ui/vite";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [effectUi()] });
```

Import the reset stylesheet once, from the app's entry or its own CSS. It holds two rules a look cannot express: an element with `hidden` and a closed popover stay hidden whatever class sets their `display`.

```ts
import "@kutur-kit/effect-ui/reset.css";
```

The page's own looks go on `<html>` and `<body>`, through the app's `head`:

```ts
import { page } from "@kutur-kit/effect-ui/looks";
import * as Style from "@kutur-kit/strict-css/Style";

export const head = [Style.htmlClass(page.root), Style.bodyClass(page.body)];
```

### A component

Each component is a module of its own. It exports effect/ui/kit's component unchanged, and a function for each element it draws. A function takes the view's `h` and the parts the component hands its view, applies its own part and returns the element, for the caller to chain attributes and children on.

```ts
import type { Html } from "effect/ui/html";

import { Button } from "@kutur-kit/effect-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@kutur-kit/effect-ui/dialog";

export const Rename = <Msg>(
  h: Html.H<Msg>,
  open: boolean,
  on: Readonly<{ opened: Msg; closed: Msg; saved: Msg }>,
) =>
  Dialog(h, {
    props: { open },
    onEmit: {
      RequestedOpen: () => on.opened,
      RequestedClose: () => on.closed,
      Settled: () => undefined,
    },
    view: (dialog) =>
      h.div.children(
        dialog.trigger(Button(h, { active: dialog.open })).children("Rename…"),
        DialogContent(h, dialog, { width: "sm" })?.children(
          DialogHeader(h).children(
            DialogTitle(h, dialog).children("Rename the project"),
            DialogDescription(h, dialog).children("Its address changes with its name."),
          ),
          DialogFooter(h).children(
            dialog.close(Button(h)).children("Cancel"),
            Button(h, { variant: "solid", onPress: on.saved }).children("Rename"),
          ),
        ),
      ),
  });
```

A drawn element's class and style are its recipe's. `Style.on` makes the element, so a function takes none: a key, an id and every other attribute is chained on what it returns. A part of effect/ui/kit that takes an element, such as a trigger, takes a drawn one: `menu.trigger({ element: Button(h, { icon: "end" }) })`. Where a second part goes on the same element before the component's own, a function has a `part` option: `CheckboxRoot(h, checkbox, { part: field.control })`. An id that effect/ui/kit reads from the element, as a NumberField reads its input's for its buttons, goes through `part` too: `NumberFieldInput(h, parts, { part: (element) => element.id("seats") })`.

A module with `Content` in a function's name draws a component's usual elements in one call (`DialogContent`, `MenuContent`, `SliderContent`); the functions beside it draw each element alone.

| Module             | Draws                                                                                                             |
| ------------------ | ----------------------------------------------------------------------------------------------------------------- |
| `/accordion`       | `AccordionRoot`, `AccordionItemRoot`, `AccordionItemHeader`, `AccordionItemTrigger`, `AccordionItemIcon`, …       |
| `/alert-dialog`    | `AlertDialogBackdrop`, `AlertDialogViewport`, `AlertDialogPopup`, `AlertDialogHeader`, `AlertDialogTitle`, …      |
| `/autocomplete`    | `AutocompleteLabel`, `AutocompleteInputGroup`, `AutocompleteInput`, `AutocompleteClear`, `AutocompleteTrigger`, … |
| `/avatar`          | `AvatarRoot`, `AvatarImage`, `AvatarFallback`, `AvatarContent`, `AvatarGroup`                                     |
| `/button`          | `Button`                                                                                                          |
| `/calendar`        | `CalendarRoot`, `CalendarHeading`, `CalendarPrevious`, `CalendarNext`, `CalendarGrid`, …                          |
| `/checkbox-group`  | `CheckboxGroupRoot`                                                                                               |
| `/checkbox`        | `CheckboxIndicator`, `CheckboxRoot`                                                                               |
| `/collapsible`     | `CollapsibleRoot`, `CollapsibleTrigger`, `CollapsibleIcon`, `CollapsiblePanel`                                    |
| `/combobox`        | `ComboboxLabel`, `ComboboxInputGroup`, `ComboboxInput`, `ComboboxClear`, `ComboboxTrigger`, …                     |
| `/date-field`      | `PatternInput`, `DateFieldInput`                                                                                  |
| `/date-picker`     | `DatePickerInput`, `DatePickerTrigger`, `DatePickerPositioner`, `DatePickerPopup`, `DatePickerContent`            |
| `/dialog`          | `DialogBackdrop`, `DialogViewport`, `DialogPopup`, `DialogHeader`, `DialogTitle`, …                               |
| `/drawer-provider` | `DrawerProviderIndent`, `DrawerProviderIndentBackground`                                                          |
| `/drawer`          | `DrawerBackdrop`, `DrawerViewport`, `DrawerPopup`, `DrawerHandle`, `DrawerContent`, …                             |
| `/field`           | `FieldRoot`, `FieldLabel`, `FieldDescription`, `FieldError`, `FieldInput`                                         |
| `/fieldset`        | `FieldsetRoot`, `FieldsetLegend`                                                                                  |
| `/file-drop`       | `FileDropRoot`                                                                                                    |
| `/form`            | `FormRoot`, `FormActions`                                                                                         |
| `/input`           | `InputFrame`, `Input`, `InputClear`                                                                               |
| `/menu`            | `MenuBackdrop`, `MenuPositioner`, `MenuPopup`, `MenuContent`, `MenuChevron`, …                                    |
| `/menubar`         | `MenubarRoot`                                                                                                     |
| `/meter`           | `MeterRoot`, `MeterLabel`, `MeterValue`, `MeterTrack`, `MeterIndicator`, …                                        |
| `/navigation-menu` | `NavigationMenuRoot`, `NavigationMenuList`, `NavigationMenuItem`, `NavigationMenuLink`                            |
| `/number-field`    | `NumberFieldRoot`, `NumberFieldGroup`, `NumberFieldInput`, `NumberFieldDecrement`, `NumberFieldIncrement`, …      |
| `/otp-field`       | `OTPFieldRoot`, `OTPFieldInput`                                                                                   |
| `/popover`         | `PopoverBackdrop`, `PopoverPositioner`, `PopoverPopup`, `PopoverArrow`, `PopoverTitle`, …                         |
| `/preview-card`    | `PreviewCardLink`, `PreviewCardPositioner`, `PreviewCardPopup`, `PreviewCardArrow`, `PreviewCardContent`          |
| `/progress`        | `ProgressRoot`, `ProgressLabel`, `ProgressValue`, `ProgressTrack`, `ProgressIndicator`, …                         |
| `/radio-group`     | `RadioGroupRoot`, `RadioGroupIndicator`, `RadioGroupRadio`                                                        |
| `/range-calendar`  | `RangeCalendarDay`, `RangeCalendarContent`                                                                        |
| `/scroll-area`     | `ScrollAreaRoot`, `ScrollAreaViewport`, `ScrollAreaContent`, `ScrollAreaScrollbar`, `ScrollAreaCorner`            |
| `/select`          | `SelectLabel`, `SelectTrigger`, `SelectPositioner`, `SelectPopup`, `SelectContent`, …                             |
| `/separator`       | `Separator`                                                                                                       |
| `/slider`          | `SliderRoot`, `SliderLabel`, `SliderValue`, `SliderControl`, `SliderTrack`, …                                     |
| `/switch`          | `SwitchThumb`, `SwitchRoot`                                                                                       |
| `/tabs`            | `TabsRoot`, `TabsList`, `TabsTab`, `TabsIndicator`, `TabsPanel`                                                   |
| `/time-field`      | `TimeFieldInput`                                                                                                  |
| `/toast`           | `ToastViewport`, `ToastRoot`, `ToastContent`, `ToastTitle`, `ToastDescription`, …                                 |
| `/toggle-group`    | `ToggleGroupRoot`, `ToggleGroupItem`                                                                              |
| `/toggle`          | `Toggle`                                                                                                          |
| `/toolbar`         | `ToolbarRoot`, `ToolbarGroup`, `ToolbarButton`, `ToolbarLink`, `ToolbarInput`, …                                  |
| `/tooltip`         | `TooltipPositioner`, `TooltipPopup`, `TooltipArrow`, `TooltipContent`                                             |
| `/virtual-list`    | `VirtualListViewport`, `VirtualListTable`, `VirtualListList`, `VirtualListTableBody`, `VirtualListItem`, …        |

`/icons` draws the glyphs the components use, and `Icon`, which draws an app's own the same way: in a box as tall as the line of the text beside it.

### A caller's override

Each function that draws an element takes `style`: an override made for that element's contract with `Part.override`, in a style module. A component's style module is an entry beside the component, with `.css` after its name, and exports its recipes: `Recipe.part(recipe)` is the contract. An override that sets a key the contract refuses is a type error where it is written.

```ts
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

// A style module of the app: page.css.ts.
import { button } from "@kutur-kit/effect-ui/button.css";

/** A button as wide as its container. */
export const wide = Part.override(Recipe.part(button), Look.make({ inlineSize: "100%" }));
```

```ts
import { Button } from "@kutur-kit/effect-ui/button";

import { wide } from "./page.css.ts";

Button(h, { variant: "solid", style: wide }).children("Continue");
```

A recipe draws another element too. A link that reads as a button is `Style.on(h, "a", button, { props })`, with every prop of the recipe named.

### Tokens and themes

`/tokens`, `/looks` and `/conds` are for an app's style modules: the token groups, the shared looks and cases, and the conditions the package's own looks are written with.

| Group     | Made by        | Holds                                                                          |
| --------- | -------------- | ------------------------------------------------------------------------------ |
| `palette` | `Token.vars`   | the page's colors, each a `light-dark()` pair and a system color when forced   |
| `corners` | `Token.vars`   | `radius`, the corner of a control: every other corner is derived from it       |
| `scale`   | `Token.vars`   | `density` for control heights and `motion` for durations                       |
| `type`    | `Token.vars`   | the two typefaces and the two weights quiet text takes                         |
| `tone`    | `Token.vars`   | the two colors a toned control draws with, which a control sets on itself      |
| `box`     | `Token.vars`   | the measures of one size of control, which `sizes` sets on what holds controls |
| `ground`  | `Token.vars`   | the fill of the surface an element lies on, which a focus ring's gap reads     |
| `layers`  | `Token.local`  | the two layers of a control's shadow: its edge and its focus ring              |
| `device`  | `Token.consts` | what the pointer and the screen ask of every control                           |

A theme is a look that sets tokens of a group, for the element it is drawn on and what that holds. An app draws it on `<html>`, on a region, or gives it as an override.

```ts
import { forced } from "@kutur-kit/effect-ui/conds";
// A style module of the app: theme.css.ts.
import { corners, palette } from "@kutur-kit/effect-ui/tokens";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Token from "@kutur-kit/strict-css/Token";

/** A brand: another accent, which names what it is under forced colors as the palette does. */
export const brand = Look.merge(
  Token.theme(palette, {
    accent: { rest: Css.lightDark("#15803d", "#4ade80"), [forced]: Css.system("Highlight") },
  }),
  Token.theme(corners, { radius: "0.75rem" }),
);
```

### Testing

`/testing` is a browser audit for an app's Playwright or Vitest browser tests: control edges, keyboard focus, targets, reflow, clipped text, motion and forced-color states. `hairline` names the package's text fields for the audit's `hairline` option.

## Limitations

- **An app with no plugin draws the package and makes no override for it.** It imports the compiled modules and links `@kutur-kit/effect-ui/strict.css`. The tokens and the contracts exist while styles are built, so an app's own style module that reads one needs the plugin.
- **A mark after a caller's children is the caller's to chain.** A menu's checkbox, radio and submenu items, a Collapsible's trigger and an Accordion item's trigger do not draw their own mark: the caller chains `MenuCheckboxItemIndicator`, `MenuRadioItemIndicator`, `MenuSubmenuChevron`, `CollapsibleIcon` or `AccordionItemIcon` last. A sealed element takes no hook that could add it after the caller's children.
- **What effect/ui/kit writes on a part is declared by hand.** `/facts` lists the states, the inline properties and the custom properties of the parts the components draw. Nothing fails when a release of effect writes another.
- **An inline style effect/ui/kit writes in some states only is not in a part's facts.** A Select's popup over its trigger, a Collapsible's panel while a change is instant, a Tooltip's positioner, a ScrollArea's thumb and a VirtualList's rows get such styles. The part's contract refuses those keys to a caller, and the inline style wins over the recipe's value where both are set.
- **A part that writes an inline style is given where the element is drawn.** A context menu's trigger is one: `Style.on(h, "div", look, { part: menu.trigger })`. Applied to a drawn element it is refused as `Resealed`.
- **What is chained on a `ScrollAreaScrollbar` is its thumb's.** effect/ui/kit's scrollbar part takes the scrollbar and the thumb at once, so the thumb is drawn first and placed in its scrollbar. A key goes on the scrollbar.
- **WebKit before Safari 18.2 shows its own scrollbars in a ScrollArea**, beside the drawn ones: effect/ui/kit hides them with `scrollbar-width: none`, which those versions do not read.
- **The components' browser tests are not in the package.** Each component has a server-render test of its markup and its looks. Pointer, keyboard, focus and motion in a browser have no test here, and neither has the audit of `/testing`.
