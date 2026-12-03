# @kutur-kit/effect-ui-stylex

[effect/ui/kit](https://github.com/Effect-TS/effect/tree/main/packages/effect/src/ui/kit)'s components, drawn with [StyleX](https://stylexjs.com). The package ships `stylex.create` calls and no CSS, so an app that installs it compiles with StyleX: `effectUiStylex()` from `/vite` is the plugin, in place of any other StyleX plugin.

A drawn component is an ordinary Effect UI view function: it creates the element, applies effect/ui/kit's part to it and sets its class with one `stylex.attrs` call. Every pressable control takes the same `variant`, `tone` and `size`, and a `style` of yours that is applied last. The tokens are StyleX variables that an app themes with `stylex.createTheme`, for the page or for one region. Colors follow `color-scheme`. A medium control is 32px tall under a mouse and at least 44px under a finger, and the smallest pointer target is 24px.

The package draws 43 components of effect/ui/kit, and `ContextMenu` with `Menu`'s functions. The [documentation](https://kit.kuturlabs.com/docs/effect-ui) has an example of each.

It also exports what the components are drawn with, for elements of your own: the tokens and looks, the Vite preset, the types of a `style` option and a browser audit. [Use a component](#use-a-component) lists every module.

## Requirements

- StyleX 0.19.1 or a later 0.19 release, and Vite 8.3.6 or later below 9.
- `effectUiStylex()` in every Vite and Vitest config that loads the package, or a library drawn with it.
- StyleX's default `styleResolution`. The `style` types follow its precedence, so `effectUiStylex()` does not take the option.
- A browser with `light-dark()`, `round()` and the `lh` unit, which browsers released since mid-2024 have. `corner-shape` is an enhancement: a browser without it draws circles.
- Effect 4.2.0 or a later 4.x release: Effect UI ships in it as `effect/ui`, `effect/ui/html` and `effect/ui/kit`. This release is tested with effect 4.2.0. Every export of `effect/ui` is marked unstable: a part of effect/ui/kit that a later release renames or reshapes fails the typecheck where this package uses it.

```sh
pnpm add @kutur-kit/effect-ui-stylex@alpha '@stylexjs/stylex@~0.19.1' 'effect@^4.2.0'
pnpm add -D '@stylexjs/unplugin@~0.19.1' 'unplugin@^2.3.11' 'vite@>=8.3.6 <9.0.0'
```

The ranges are the peer ranges: pnpm otherwise installs the latest release, which strict peers reject once it falls outside them. `unplugin` is a peer of `@stylexjs/unplugin`; installs with strict peers fail without it.

The examples import their own files with the `.ts` extension, which TypeScript takes under `allowImportingTsExtensions`.

## Setup

Put `effectUiStylex()` in `vite.config.ts` and in `vitest.config.ts`, in place of any other StyleX plugin. It takes StyleX's plugin options except `styleResolution`:

<!-- demo: packages/effect-ui-stylex/test/guide/vite.config.ts -->

```ts
// The preset in `vite.config.ts`, and the same in `vitest.config.ts`, in place of any other StyleX
// plugin: it compiles the app's styles and the package's.

import { effectUiStylex } from "@kutur-kit/effect-ui-stylex/vite";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [effectUiStylex()] });
```

- It compiles the app and this package. Name another library that ships StyleX in `externalPackages`.
- It keeps `light-dark()` and `:dir()` as written, which Lightningcss would rewrite into forms that follow neither `color-scheme` nor `dir`.
- In dev, a document that passes through Vite's `transformIndexHtml` links the stylesheets its scripts import, so a server-rendered page paints styled before its scripts run.
- Under Vitest it turns on `runtimeInjection`, so browser tests measure the styles.
- A build whose client entry reaches no CSS file fails with a message that says so: StyleX appends its rules to that file.

Import the reset from the CSS file your client entry imports:

```css
@import "@kutur-kit/effect-ui-stylex/reset.css";
```

A class that sets `display` beats the user agent's rule for `hidden` and for a closed popover, so either would show. The reset's two rules are important, so no class does.

Put the page's look on `<html>` and `<body>` from your root component's `head`, as `HtmlHead.htmlClass(htmlClass("system"))` and `HtmlHead.bodyClass(bodyClass)`, so the server renders it and the top layer inherits it:

<!-- demo: packages/effect-ui-stylex/test/app/theme.ts -->

```ts
// An app's whole theme: a brand, two themes for regions, and the class of <html>.

import { page } from "@kutur-kit/effect-ui-stylex/looks";
import { palette, scale, corners } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

/**
 * A green accent and a warmer page, in both schemes. Every formula over them follows. A theme's
 * value replaces the token's under every condition, so each restates the system color the
 * palette takes under forced colors.
 */
export const brand = stylex.createTheme(palette, {
  accent: {
    default: "light-dark(#0b6b3a, #3ddc84)",
    "@media (forced-colors: active)": "Highlight",
  },
  onAccent: {
    default: "light-dark(#ffffff, #04210f)",
    "@media (forced-colors: active)": "HighlightText",
  },
  bg: { default: "light-dark(#fcfcfa, #0c0d0c)", "@media (forced-colors: active)": "Canvas" },
});

/** Rounder corners for one region, such as a marketing section. The brand around it stays. */
export const soft = stylex.createTheme(corners, { radius: "1rem" });

/** Larger controls for a region with room to spare, such as a sign-up form. */
export const roomy = stylex.createTheme(scale, { density: "1.125" });

/** The scheme an app stores: the system's, or one the user chose. */
export type Scheme = "system" | "light" | "dark";

/**
 * The class of `<html>`, for `HtmlHead.htmlClass`: the page colors, the scheme and the brand. The
 * server renders it, so the first paint has it, and the top layer inherits it.
 */
export const htmlClass = (scheme: Scheme): string =>
  stylex.attrs(page.root, page[scheme], brand).class ?? "";

/** The class of `<body>`, for `HtmlHead.bodyClass`: the size of the page's text. */
export const bodyClass = stylex.attrs(page.body).class ?? "";
```

`page.root` sets no font size: one on `<html>` changes what a rem is, and every token with it. `page.body` sets the text's size on `<body>`.

An app without a theme compiles the two looks alone:

<!-- demo: packages/effect-ui-stylex/test/guide/page.ts -->

```ts
// The page's look, for the root component's `head`. The server renders both classes, so the first
// paint has them, and what the top layer holds inherits them.

import { page } from "@kutur-kit/effect-ui-stylex/looks";
import * as stylex from "@stylexjs/stylex";

/** The class of `<html>`: the page's colors and typeface, in the system's scheme. */
export const htmlClass = stylex.attrs(page.root).class ?? "";

/** The class of `<body>`: the size of the page's text. */
export const bodyClass = stylex.attrs(page.body).class ?? "";
```

The root component writes both classes from its `head` and draws with the components:

<!-- demo: packages/effect-ui-stylex/test/guide/welcome.ts -->

```ts
// A whole page: its head puts the page's look on `<html>` and `<body>`, and its view draws a
// field and a button.

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { Field, FieldInput, FieldLabel, FieldRoot } from "@kutur-kit/effect-ui-stylex/field";
import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { Head, UiSchema } from "effect/ui";
import { Html, HtmlHead } from "effect/ui/html";

import { bodyClass, htmlClass } from "./page.ts";

const s = stylex.create({
  page: {
    display: "grid",
    gap: space.x4,
    maxInlineSize: "20rem",
    paddingBlock: space.x8,
    paddingInline: space.x6,
  },
});

const Message = UiSchema.TaggedEnum({ Typed: { name: Schema.String }, Saved: {} });

export const Welcome = Html.component({
  name: "Welcome",
  model: Schema.Struct({ name: Schema.String, saved: Schema.NullOr(Schema.String) }),
  message: Message,
}).make({
  init: () => ({ name: "", saved: null }),

  update: {
    Typed: ($, { name }) => $.evolve({ name }),
    Saved: ($) => $.evolve({ saved: $.model.name }),
  },

  head: () => [
    Head.title("Welcome"),
    HtmlHead.lang("en"),
    HtmlHead.htmlClass(htmlClass),
    HtmlHead.bodyClass(bodyClass),
  ],

  view: (h, model) =>
    h.main.attrs(stylex.attrs(s.page)).children(
      Field(h, {
        props: {},
        view: (field) =>
          FieldRoot(h, field).children(
            FieldLabel(h, field).children("Name"),
            FieldInput(h, field, {
              props: { value: model.name },
              onUpdate: ({ value }) => Message.Typed({ name: value }),
            }).attrs({ name: "name", autocomplete: "name" }),
          ),
      }),
      Button(h, { variant: "solid", tone: "accent", onPress: Message.Saved() }).children("Save"),
      h.output.children(model.saved === null ? "Not saved yet." : `Saved as ${model.saved}.`),
    ),
});
```

The client entry imports that CSS file and mounts the root component on an element of `index.html`: `Layer.launch(BrowserHost.mount(Welcome, {}, root)).pipe(Effect.runFork)`, with `BrowserHost` from `effect/ui/html` and `root` the element. In the browser, Effect UI writes the `head` to the document as it mounts.

## Use a component

Each component has a module. The module exports effect/ui/kit's component unchanged, and a function for each element of it: the function takes the view's `h` and the parts the component hands its view, and returns the builder, so you chain the children.

<!-- demo: packages/effect-ui-stylex/test/usage/dialog.ts -->

```ts
// Dialog: a modal panel over a scrim. `DialogContent` draws the portal, the backdrop and a close
// button around the popup, and is `undefined` while the dialog is closed.

import type { Html } from "effect/ui/html";

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@kutur-kit/effect-ui-stylex/dialog";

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

- A part that is only behaviour, such as `dialog.trigger` and `dialog.close`, has no function of its own. It takes any drawn `Button`.
- State is a value. `active: dialog.open` keeps the trigger's hover look while the dialog is open, from the boolean effect/ui/kit hands the view.
- A composite such as `DialogContent` or `SelectContent` draws the elements around the popup and returns the popup, so the children you chain go inside it. `DialogContent` is `undefined` while the dialog is closed. For another anatomy, compose `DialogBackdrop`, `DialogViewport` and `DialogPopup` yourself.
- A component's own props, events, `Story.parts` and Scenes are effect/ui/kit's, as its documentation describes them.
- Several components of one kind in one view need a `key` each, as `Meter(h, { key: "storage", ... })`.

**Actions**

| Module          | Draws                                                                                                                                             |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/button`       | `Button`, and `buttonStyles` for its look on another element                                                                                      |
| `/toggle`       | `Toggle`: a `Button` that stays pressed                                                                                                           |
| `/toggle-group` | `ToggleGroupRoot`, `ToggleGroupItem`                                                                                                              |
| `/toolbar`      | `ToolbarRoot`, `ToolbarGroup`, `ToolbarButton`, `ToolbarLink`, `ToolbarInput`, `ToolbarSeparator`; another drawn control goes in `toolbar.button` |

**Forms**

| Module          | Draws                                                                                                                                                                                                                                                                                                                     |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/field`        | `FieldRoot`, `FieldLabel`, `FieldInput`, `FieldDescription`, `FieldError`                                                                                                                                                                                                                                                 |
| `/fieldset`     | `FieldsetRoot`, `FieldsetLegend`                                                                                                                                                                                                                                                                                          |
| `/form`         | `FormRoot`, and `FormActions` for its buttons                                                                                                                                                                                                                                                                             |
| `/input`        | `Input`, and `InputClear` for its end cap                                                                                                                                                                                                                                                                                 |
| `/number-field` | `NumberFieldRoot`, `NumberFieldGroup`, `NumberFieldInput`, `NumberFieldDecrement`, `NumberFieldIncrement`, `NumberFieldScrubArea`, `NumberFieldScrubAreaCursor`                                                                                                                                                           |
| `/otp-field`    | `OTPFieldRoot`, `OTPFieldInput`                                                                                                                                                                                                                                                                                           |
| `/select`       | `SelectLabel`, `SelectTrigger`, `SelectContent`, `SelectPositioner`, `SelectPopup`, `SelectItem`, `SelectGroup`, `SelectGroupLabel`, `SelectSeparator`                                                                                                                                                                    |
| `/combobox`     | `ComboboxLabel`, `ComboboxInputGroup`, `ComboboxInput`, `ComboboxClear`, `ComboboxTrigger`, `ComboboxContent`, `ComboboxList`, `ComboboxItem`, which ticks a selected item, `ComboboxEmpty`, `ComboboxStatus`, its group, separator and row, and `ComboboxChips`, `ComboboxChip`, `ComboboxChipRemove` for several values |
| `/autocomplete` | As Combobox, without chips and ticks: `AutocompleteLabel`, `AutocompleteInputGroup`, `AutocompleteInput` and the rest                                                                                                                                                                                                     |
| `/file-drop`    | `FileDropRoot`; its trigger takes a `Button`                                                                                                                                                                                                                                                                              |

**Choices**

| Module            | Draws                                                                                                                                                             |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/checkbox`       | `CheckboxRoot`, which draws `CheckboxIndicator` inside it                                                                                                         |
| `/checkbox-group` | `CheckboxGroupRoot`                                                                                                                                               |
| `/radio-group`    | `RadioGroupRoot`, `RadioGroupRadio`, which draws `RadioGroupIndicator` inside it                                                                                  |
| `/switch`         | `SwitchRoot`, which draws `SwitchThumb` inside it                                                                                                                 |
| `/slider`         | `SliderRoot`, `SliderLabel`, `SliderValue`, and `SliderContent`, which draws `SliderControl`, `SliderTrack`, `SliderIndicator` and a `SliderThumb` for each input |

**Dates**

| Module            | Draws                                                                                                                                                                  |
| ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/calendar`       | `CalendarContent`, `CalendarRoot`, `CalendarHeading`, `CalendarPrevious`, `CalendarNext`, `CalendarGrid`, `CalendarWeekday`, `CalendarCell`, `CalendarDay`             |
| `/range-calendar` | `RangeCalendarContent`, `RangeCalendarDay`; the other parts take Calendar's functions                                                                                  |
| `/date-field`     | `DateFieldInput`, drawn as `Input`                                                                                                                                     |
| `/time-field`     | `TimeFieldInput`, drawn as `Input`                                                                                                                                     |
| `/date-picker`    | `DatePickerInput`, `DatePickerTrigger` for its end cap, `DatePickerContent`, `DatePickerPositioner`, `DatePickerPopup`; the calendar's parts take Calendar's functions |

**Overlays**

| Module             | Draws                                                                                                                                                                                                                      |
| ------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/dialog`          | `DialogContent`, `DialogBackdrop`, `DialogViewport`, `DialogPopup`, `DialogHeader`, `DialogTitle`, `DialogDescription`, `DialogFooter`, `DialogClose`                                                                      |
| `/alert-dialog`    | `AlertDialogContent`, `AlertDialogBackdrop`, `AlertDialogViewport`, `AlertDialogPopup`, `AlertDialogHeader`, `AlertDialogTitle`, `AlertDialogDescription`, `AlertDialogFooter`, with a Dialog's looks and no corner button |
| `/drawer`          | `DrawerSheet`, `DrawerBackdrop`, `DrawerViewport`, `DrawerPopup`, `DrawerContent`, `DrawerHandle`, `DrawerHeader`, `DrawerTitle`, `DrawerDescription`, `DrawerFooter`, `DrawerClose`, `DrawerSwipeArea`                    |
| `/drawer-provider` | `DrawerProviderIndent`, `DrawerProviderIndentBackground`: the page steps back while a drawer shows                                                                                                                         |
| `/popover`         | `PopoverContent`, `PopoverPositioner`, `PopoverPopup`, `PopoverArrow`, `PopoverTitle`, `PopoverDescription`, `PopoverBackdrop`                                                                                             |
| `/tooltip`         | `TooltipContent`, `TooltipPositioner`, `TooltipPopup`, `TooltipArrow`                                                                                                                                                      |
| `/preview-card`    | `PreviewCardLink`, `PreviewCardContent`, `PreviewCardPositioner`, `PreviewCardPopup`, `PreviewCardArrow`                                                                                                                   |
| `/toast`           | `ToastViewport`, `ToastRoot`, `ToastContent`, `ToastTitle`, `ToastDescription`, `ToastAction`, `ToastClose`                                                                                                                |

**Navigation**

| Module             | Draws                                                                                                                                                                                                                                                                                                                                                |
| ------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/menu`            | `MenuContent`, `MenuPositioner`, `MenuPopup`, `MenuItem`, `MenuLinkItem`, `MenuCheckboxItem`, `MenuRadioGroup`, `MenuRadioItem` and their indicators, `MenuSubmenuTrigger`, `MenuGroup`, `MenuGroupLabel`, `MenuSeparator`, `MenuShortcut`, `MenuChevron`, and `MenuInput`, `MenuClear`, `MenuList`, `MenuEmpty` for a filter; for `ContextMenu` too |
| `/menubar`         | `MenubarRoot`; its menus take Menu's functions, their triggers a ghost `Button`                                                                                                                                                                                                                                                                      |
| `/navigation-menu` | `NavigationMenuRoot`, `NavigationMenuList`, `NavigationMenuItem`, `NavigationMenuLink`                                                                                                                                                                                                                                                               |
| `/tabs`            | `TabsRoot`, `TabsList`, `TabsTab`, `TabsIndicator`, `TabsPanel`, in the `segment` or the `line` look                                                                                                                                                                                                                                                 |

**Layout and display**

| Module          | Draws                                                                                                                   |
| --------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `/accordion`    | `AccordionRoot`, and an item's `AccordionItemRoot`, `AccordionItemHeader`, `AccordionItemTrigger`, `AccordionItemPanel` |
| `/collapsible`  | `CollapsibleRoot`, `CollapsibleTrigger`, `CollapsiblePanel`; its trigger may also take a `Button`                       |
| `/scroll-area`  | `ScrollAreaRoot`, `ScrollAreaViewport`, `ScrollAreaContent`, `ScrollAreaScrollbar` with its thumb, `ScrollAreaCorner`   |
| `/separator`    | `Separator`                                                                                                             |
| `/virtual-list` | `VirtualListViewport`, `VirtualListTable`, `VirtualListList`, `VirtualListItem`                                         |
| `/avatar`       | `AvatarContent`, `AvatarRoot`, `AvatarImage`, `AvatarFallback`, and `AvatarGroup` for a row or a stack                  |
| `/meter`        | `MeterContent`, `MeterRoot`, `MeterLabel`, `MeterValue`, `MeterTrack`, `MeterIndicator`                                 |
| `/progress`     | `ProgressContent`, `ProgressRoot`, `ProgressLabel`, `ProgressValue`, `ProgressTrack`, `ProgressIndicator`               |

**Design**

| Module           | Holds                                                                                                   |
| ---------------- | ------------------------------------------------------------------------------------------------------- |
| `/looks`         | The styles the components share, such as `focus.ring`, `surface.card` and `page`, for your own elements |
| `/icons`         | The glyphs the components draw, and `Icon` for your own                                                 |
| `/tokens.stylex` | The tokens: the variables an app themes, and the formulas over them                                     |

**Build, types and tests**

| Module       | Holds                                                                                                                                                          |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `/vite`      | `effectUiStylex()`, the Vite preset: StyleX in dev, build, server rendering and Vitest                                                                         |
| `/reset.css` | The two rules StyleX cannot express, which keep a hidden element and a closed popover hidden                                                                   |
| `/style`     | The types of a drawn element's `style` option                                                                                                                  |
| `/compiled`  | The guard a library of your own imports first, which names the fix when no plugin compiled its styles                                                          |
| `/testing`   | `audit`, `recordMotion`, `inlineOverrides` and `variations`: checks that need a browser's layout and focus; `hairline`, the fields to name in `audit`'s option |

## Variant, tone and size

| Option    | Values                                 | Default                                         |
| --------- | -------------------------------------- | ----------------------------------------------- |
| `variant` | `solid`, `outline`, `soft`, `ghost`    | `outline`                                       |
| `tone`    | `neutral`, `accent`, `danger`          | `neutral`                                       |
| `size`    | `sm`, `md`, `lg`: 24, 32 and 38px tall | The size around the control, and `md` on a page |

A size is a set of custom properties, `box`, which a control reads. `size` sets it on the control. `stylex.attrs(sizes.sm)` sets it on any element, such as a toolbar, for every control inside without a size of its own, and `FieldRoot` takes `size` for its label, its control and its caption.

A tone is two custom properties the control sets on itself, `tone.base` and `tone.on`, and a variant draws with them. So a tone of your own is a style with two declarations, and every variant follows, hover included:

<!-- demo: packages/effect-ui-stylex/test/guide/tone.ts -->

```ts
// A tone of the app's own: two declarations, and every variant draws with them, hover included.

import type { Html } from "effect/ui/html";

import { Button } from "@kutur-kit/effect-ui-stylex/button";
import { tone } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

const s = stylex.create({
  violet: {
    [tone.base]: "light-dark(#7c3aed, #a78bfa)",
    [tone.on]: "light-dark(#ffffff, #0a0a0a)",
  },
});

export const Upgrade = <Msg>(h: Html.H<Msg>, pressed: Msg) =>
  Button(h, { variant: "soft", style: s.violet, onPress: pressed }).children("Upgrade");
```

## Icons, fields and their geometry

The measures are derived, so every control agrees on them:

- An icon's box is the line of the text beside it: 16, 18 and 20px for the three sizes. `Icon(h, ...paths)` draws a glyph of yours in it.
- The padding at an end that holds an icon is the cap: half of what the control's height leaves around that line, 7px for a 32px control. The icon is then as far from the end as from the top and the bottom, and one icon alone makes a square. Say which ends hold one: `Button(h, { icon: "start" })`, `"end"`, `"both"` or `"only"`.
- A field's text starts at the cap, and its label and caption are indented by it, so they start where an icon in the cap does. The three are a 6px gap apart, the gap between an icon and its label.
- An edge is a shadow, not a border, so it takes no room: a hairline of one device pixel, a drop under it and a glow inside its top. Forced colors drop shadows, so there an outline inside the box is the edge.
- The focus ring is a 2px gap and 2px of the accent, as the first two layers of the same shadow. The gap is the fill of the surface the control lies on: `surface.card` and `surface.raised` name theirs in `layers.surface`, and a surface of your own does the same. A `style` cannot set `boxShadow` on a focusable element: set `layers.edge` for a shadow of your own at rest. An element inside another control's box, such as a segment in its well or a button in a field's cap, and an item a scroller clips draw the ring inside themselves.
- Corners are superellipses at 3/2 of the radius where the browser draws `corner-shape`, and circles of the radius elsewhere. `corner` in `/looks` holds the scale for your own elements.

`Input` draws a box that fills its container and returns the `<input>`, so chain `name`, `type` and `placeholder` on it. `leading` and `trailing` put an icon or an `InputClear` in its caps, over the input, so a press on an icon reaches the field and no adornment changes the box's size. Keep `trailing` in every render and pass `hidden` to `InputClear` while there is nothing to clear: the text then keeps its room.

<!-- demo: packages/effect-ui-stylex/test/usage/input.ts -->

```ts
// Input: a field's box with an icon in its start cap and a clear button in its end cap. The
// button is always drawn, and hidden while there is nothing to clear, so the text keeps its room.

import type { Html } from "effect/ui/html";

import { Icon } from "@kutur-kit/effect-ui-stylex/icons";
import { Input, InputClear } from "@kutur-kit/effect-ui-stylex/input";

export const Search = <Msg>(
  h: Html.H<Msg>,
  query: string,
  on: Readonly<{ typed: (query: string) => Msg; cleared: Msg }>,
) =>
  Input(h, {
    props: { value: query },
    onUpdate: (event) => on.typed(event.value),
    leading: Icon(
      h,
      "M7.25 12a4.75 4.75 0 1 0 0-9.5 4.75 4.75 0 0 0 0 9.5Z",
      "m10.75 10.75 2.75 2.75",
    ),
    trailing: InputClear(h, {
      label: "Clear the search",
      hidden: query === "",
      onPress: on.cleared,
    }),
  }).attrs({ type: "search", "aria-label": "Search", placeholder: "Search projects" });
```

Under a `Field`, draw the input with `FieldInput`, and the label, the description and the error with `FieldLabel`, `FieldDescription` and `FieldError`.

Secondary text is quiet by its weight and its color, at the size of the text it sits by: a label and a value are drawn at `type.text` (380), a caption at `type.quiet` (360) in `color.fgMuted`, which is as low in contrast as 4.5:1 allows. A variable font draws both weights. With a static font set both to `400` in a theme of `type`, or the browser picks the nearest lighter face.

## Checkboxes, radios and switches

A checkbox's box, a radio's ring and a switch's track are the line of their label, as an icon is. Put each with its label in a row of `choice.row` from `/looks`: the mark lies in the start cap of a row as tall as a control, its `<label>` (`choice.label`) a gap after it and a caption (`choice.caption`) under the label. A column of rows stands at the pitch of a list's items, and a heading in `field.label` starts where the marks do:

<!-- demo: packages/effect-ui-stylex/test/usage/checkbox.ts -->

```ts
// Checkbox: a box in the start cap of a row, with its label a gap after it. The row is a look,
// `choice.row`, and the label is the app's.

import type { Html } from "effect/ui/html";

import { Checkbox, CheckboxRoot } from "@kutur-kit/effect-ui-stylex/checkbox";
import { choice } from "@kutur-kit/effect-ui-stylex/looks";
import * as stylex from "@stylexjs/stylex";

export const Terms = <Msg>(
  h: Html.H<Msg>,
  accepted: boolean,
  toggled: (accepted: boolean) => Msg,
) =>
  Checkbox(h, {
    props: { id: "terms", checked: accepted },
    onEmit: { Toggled: (event) => toggled(event.checked) },
    view: (checkbox) =>
      h.div
        .attrs(stylex.attrs(choice.row))
        .children(
          CheckboxRoot(h, checkbox),
          h.label
            .attrs({ for: "terms", ...stylex.attrs(choice.label) })
            .children("I accept the terms"),
        ),
  });
```

Pass the checkbox its `id` prop for the label to point at, and chain `id` on a radio or a switch. A mark is a field's fill in a hairline at 3:1 while off, and the accent, filled, while on; a `style` that sets `tone` gives it another color. A toggle group is a well as tall as a control with its items raised out of it while pressed, and a slider's control is as tall as a control with its thumb in the cap at either end, under a label that starts where the thumb does.

## Restyle an element

Every function takes `style`: `stylex.create` entries, dynamic styles, themes, falsy conditions and lists of them. It is applied after the look in the same `stylex.attrs` call, so it wins property by property.

<!-- demo: packages/effect-ui-stylex/test/guide/restyle.ts -->

```ts
// Restyling: a one-off, a value known at runtime, a variant of the app's own, and a button's look
// on a link.

import type { Html } from "effect/ui/html";

import { Button, buttonStyles, type ButtonOptions } from "@kutur-kit/effect-ui-stylex/button";
import { color } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

const s = stylex.create({
  // A one-off replaces properties of the element it is passed to.
  wide: { inlineSize: "100%" },
  // A value known only at runtime: StyleX sets it as a custom property on the element.
  faded: (share: number) => ({ opacity: share }),
  // Over the ghost variant: the label alone, in the accent, underlined under the pointer.
  link: {
    minInlineSize: 0,
    minBlockSize: 0,
    paddingInline: 0,
    backgroundColor: "transparent",
    color: color.ring,
    textDecorationLine: {
      default: "none",
      ":hover": { default: null, "@media (hover: hover)": "underline" },
    },
  },
});

/** The app's own button: the library's, with one more look. A function, as the library's is. */
export const LinkButton = <Msg, R = never>(h: Html.H<Msg>, options: ButtonOptions<Msg, R> = {}) =>
  Button(h, { ...options, variant: "ghost", style: [s.link, options.style] });

export const Footer = <Msg>(
  h: Html.H<Msg>,
  synced: number,
  on: Readonly<{ saved: Msg; signedOut: Msg }>,
) =>
  h.div.children(
    Button(h, { variant: "solid", style: s.wide, onPress: on.saved }).children("Save changes"),
    Button(h, { style: s.faded(synced) }).children("Syncing"),
    LinkButton(h, { onPress: on.signedOut }).children("Sign out"),
    // The styles are a value, so an element that is no `Button` takes them.
    h.a
      .attrs({ href: "/docs", ...stylex.attrs(buttonStyles({ variant: "ghost", size: "sm" })) })
      .children("Docs"),
  );
```

The types reject what would not apply:

- A shorthand of shorthands, such as `padding`, `margin`, `inset`, `border` and `background`. StyleX applies every other property over them whatever the order, and compiles some of them to nothing. Write the level below: `paddingInline`, `paddingBlock`, `borderColor`.
- A property effect/ui/kit writes inline on that element, such as `top` on `SelectPositioner` and `overflow` on a popup that scrolls. A class cannot change an inline declaration.

A style replaces a property with all its conditions: a plain `backgroundColor` on a solid button removes its hover. Set a tone to change a control's colors.

Do not chain `.class(...)` on a drawn element: it replaces the look. `kit/effect-ui-class` reports it.

## Draw an element of your own

The components are drawn the way an element of your own is, so one of yours sits beside them and restyles alike. A drawn element is created with Effect UI's builder and gets its class from one `stylex.attrs` call, in the function that creates it. State is a value the view already has, passed as `state && style` after the resting style, so the order of the arguments is the only precedence rule. A function that draws an element for others takes a `style` option and applies it last:

<!-- demo: packages/effect-ui-stylex/test/app/dialog.ts -->

```ts
// An app's own elements over effect/ui/kit's Dialog, with no component library: each is drawn
// with Effect UI's builder and one `stylex.attrs` call, and its state is a value the view gets.

import type { Styled } from "@kutur-kit/effect-ui-stylex/style";
import type * as Component from "effect/ui/Component";

import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";
import { UiSchema } from "effect/ui";
import { Html } from "effect/ui/html";
import { Dialog } from "effect/ui/kit/Dialog";

type DialogParts = Component.Headless.Parts<typeof Dialog>;

export const styles = stylex.create({
  page: { padding: 16 },
  button: {
    minBlockSize: 44,
    paddingInline: 16,
    borderWidth: 2,
    borderStyle: "solid",
    borderColor: "currentColor",
    backgroundColor: "transparent",
    color: "inherit",
    font: "inherit",
  },
  pressed: { backgroundColor: "Highlight", color: "HighlightText" },
  // effect/ui/kit resets the portal to a box with no height along the viewport's top, so the layers
  // inside it position themselves.
  backdrop: {
    position: "fixed",
    inset: 0,
    backgroundColor: "rgb(0 0 0 / 0.5)",
    transitionProperty: "opacity",
    transitionDuration: "150ms",
  },
  viewport: { position: "fixed", inset: 0, display: "grid", placeItems: "center", padding: 16 },
  popup: {
    boxSizing: "border-box",
    inlineSize: "100%",
    maxInlineSize: 288,
    padding: 24,
    borderWidth: 2,
    borderStyle: "solid",
    borderColor: "CanvasText",
    backgroundColor: "Canvas",
    color: "CanvasText",
    transitionProperty: "opacity, scale",
    transitionDuration: "150ms",
  },
  // The first frame and the exit, and the first frame alone.
  away: { opacity: 0 },
  small: { scale: "0.95" },
  title: { margin: 0, fontSize: 20 },
  roomy: { paddingBlock: 32 },
});

/**
 * The panel. `style` is the caller's, applied after the look in the same call, so it wins
 * property by property; its type rejects what StyleX would not apply.
 */
const Popup = <Msg>(
  h: Html.H<Msg>,
  dialog: Pick<DialogParts, "popup" | "transitionStatus">,
  options: Styled = {},
) =>
  dialog.popup(
    h.div.attrs(
      stylex.attrs(
        styles.popup,
        dialog.transitionStatus !== null && styles.away,
        dialog.transitionStatus === "starting" && styles.small,
        options.style,
      ),
    ),
  );

const ProjectMessage = UiSchema.TaggedEnum({ RequestedOpen: {}, RequestedClose: {} });

export const Project = Html.component({
  name: "Project",
  model: Schema.Struct({ confirming: Schema.Boolean }),
  message: ProjectMessage,
}).make({
  init: () => ({ confirming: false }),
  update: {
    RequestedOpen: ($) => $.evolve({ confirming: true }),
    RequestedClose: ($) => $.evolve({ confirming: false }),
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
          .attrs(stylex.attrs(styles.page))
          .children(
            dialog
              .trigger(h.button.attrs(stylex.attrs(styles.button, dialog.open && styles.pressed)))
              .children("Delete project"),
            dialog
              .portal(h.div)
              ?.children(
                dialog.backdrop(
                  h.div.attrs(
                    stylex.attrs(styles.backdrop, dialog.transitionStatus !== null && styles.away),
                  ),
                ),
                dialog
                  .viewport(h.div.attrs(stylex.attrs(styles.viewport)))
                  .children(
                    Popup(h, dialog, { style: styles.roomy }).children(
                      dialog
                        .title(h.h2.attrs(stylex.attrs(styles.title)))
                        .children("Delete the project?"),
                      dialog.description(h.p).children("This cannot be undone."),
                      dialog.close(h.button.attrs(stylex.attrs(styles.button))).children("Cancel"),
                    ),
                  ),
              ),
          ),
    }),
});
```

`Styled` types the option, and the other types of `/style` name what an element cannot take:

| Type              | For                                                                                                       |
| ----------------- | --------------------------------------------------------------------------------------------------------- |
| `Styled<W>`       | The options of a drawn function: `{ style?: Style<W> }`                                                   |
| `Style<W>`        | The styles themselves, without the properties `W` names                                                   |
| `Not<"a" \| "b">` | Names properties an element cannot take, as `Styled<Not<"overflow">>` for one whose look sets `overflowY` |
| `Hideable`        | An element effect/ui/kit hides with a rule any `display` beats: a popover while it is closed              |
| `Placed`          | An element effect/ui/kit places inline: no `position`, inset or margin                                    |

Every `Style` rejects the shorthands of shorthands, as the `style` of a component does. Where a look sets one side or one physical axis, exclude the level above from that function's `style` too: the look's `paddingInlineEnd` would beat a caller's `paddingInline` whatever the order.

A library that ships `stylex.create` calls imports `@kutur-kit/effect-ui-stylex/compiled` first in the module every style of its own reaches. Uncompiled, it throws a message that names `effectUiStylex()`, where StyleX's own error does not say that a package in `node_modules` was missed.

## Theme

The knobs are four groups of variables in `@kutur-kit/effect-ui-stylex/tokens.stylex`:

| Group     | Knobs                                                            | Default                                                    |
| --------- | ---------------------------------------------------------------- | ---------------------------------------------------------- |
| `palette` | `bg`, `fg`, `accent`, `onAccent`, `danger`, `onDanger`, `shadow` | A neutral page with a blue accent, as `light-dark()` pairs |
| `corners` | `radius`, a control's corner                                     | `0.375rem`                                                 |
| `scale`   | `density` for control heights, `motion` for durations            | `0.875` and `1`                                            |
| `type`    | `sans`, `mono`, and the weights `text` and `quiet`               | The system's typefaces, `380` and `360`                    |

Every other token is a formula over them that StyleX inlines where a style uses it, so a theme on any element reaches everything below it, in the top layer too. Light and dark are not themes: each color is a `light-dark()` pair, and `color-scheme` picks. `page.light`, `page.dark` and `page.system` set it on `<html>` or on any element.

A theme sets one group, so themes of different groups combine on one element, and a region takes themes of its own:

<!-- demo: packages/effect-ui-stylex/test/guide/region.ts -->

```ts
// A theme on a region: the controls in it are rounder and larger, and so is what they open,
// since a popup is drawn where the view wrote it. The brand on `<html>` still reaches the region.

import type { Html } from "effect/ui/html";
import type * as View from "effect/ui/View";

import { space } from "@kutur-kit/effect-ui-stylex/tokens.stylex";
import * as stylex from "@stylexjs/stylex";

import { roomy, soft } from "../app/theme.ts";

const s = stylex.create({
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: space.x2 },
});

export const Filters = <Msg, R>(h: Html.H<Msg>, controls: View.Content<Msg, R>) =>
  h.section.attrs(stylex.attrs(soft, roomy, s.row)).children(controls);
```

A theme replaces a token under every condition. The palette takes the system's colors under forced colors, so a theme that sets one of its colors restates that value, as `brand` above does.

Do not put a theme of `tone` on a control: the control sets that group itself.

## Check a page in a browser

happy-dom computes no styles or layout, so these checks run in Chromium. `audit` checks the page as it is, and `recordMotion` logs what moves for it. axe-core checks the rest: text contrast, names, roles and ARIA.

| Rule         | Checks                                                                                                                                                                            | Cannot see                                                                                                                                                        |
| ------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `edge`       | A control's most contrasting border, resting outline, ring of its shadow, fill or shown mark, and an icon button's mark, reach 3:1 (WCAG 1.4.11); a `hairline` field shows a fill | Image and gradient backdrops, reported as `unmeasured`; positioned siblings behind                                                                                |
| `focus`      | Keyboard focus shows, uncovered, as an outline or box-shadow ring of 3:1, at `kit` a 2px outline (2.4.7, 1.4.11, 2.4.11)                                                          | The same backdrops                                                                                                                                                |
| `target`     | 24px targets, or at `AA` smaller ones whose 24px circles meet no other target; at `kit` 44px under a coarse pointer (2.5.8, 2.5.5); links in a line of text are exempt            | A control clipped to a pixel that takes no focus, which is there for screen readers alone                                                                         |
| `reflow`     | No sideways scrolling, and no fixed box or its content past the viewport's edge (1.4.10)                                                                                          | Content that an `overflow: hidden` ancestor cuts at the edge; text past the edge in a fixed box that holds it directly, such as a `nowrap` banner                 |
| `clipped`    | No cut-off text, with or without 1.4.12's spacing                                                                                                                                 |                                                                                                                                                                   |
| `motion`     | No CSS transition or animation longer than a frame moves anything under reduced motion (2.3.3)                                                                                    | `element.animate()` and smooth scrolling                                                                                                                          |
| `state`      | States stay visible under forced colors (1.4.1)                                                                                                                                   | A label that vanishes under forced colors once the browser replaces its fill, such as a label on an accent fill in an element without `forcedColorAdjust: "none"` |
| `unmeasured` | An edge, mark or focus ring over an image or gradient backdrop, which `audit` cannot measure: check its 3:1 by eye                                                                |                                                                                                                                                                   |

No rule checks an input that is clipped to a pixel, out of the tab order and hidden from screen readers: it holds a form's value and nothing else, as the one effect/ui/kit adds to a NumberField or an OTPField.

`inlineOverrides` returns the class declarations that can never apply because the element's `style` attribute declares the same property: effect/ui/kit places and sizes some parts inline, and an inline declaration beats every class. Call it with every state of the page drawn. `sometimes` names the properties an element's attribute declares in some states only.

`variations` holds one browser context per axis: light, dark, reduced motion, forced colors in each scheme, 320px wide and touch, a 320px phone whose coarse pointer raises the `target` rule to 44px. The examples below run under Vitest's browser mode with Playwright's Chromium:

```sh
pnpm add -D vitest @vitest/browser-playwright @effect/vitest playwright
pnpm exec playwright install chromium
```

With `@vitest/browser-playwright`, make each variation a browser instance:

<!-- demo: packages/effect-ui-stylex/test/guide/vitest.browser.config.ts -->

```ts
// Vitest's browser mode with `@vitest/browser-playwright`: each variation is a browser instance,
// so every test runs once in each.

import { variations } from "@kutur-kit/effect-ui-stylex/testing";
import { effectUiStylex } from "@kutur-kit/effect-ui-stylex/vite";
import { playwright } from "@vitest/browser-playwright";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [effectUiStylex()],
  test: {
    include: ["test/browser/**/*.test.ts"],
    browser: {
      enabled: true,
      headless: true,
      instances: variations.map(({ name, viewport, ...contextOptions }) => ({
        browser: "chromium",
        name,
        viewport,
        provider: playwright({ contextOptions }),
      })),
    },
  },
});
```

Call `recordMotion` before the app renders. Under Vitest, `effectUiStylex()` makes the compiled modules insert their CSS, so `audit` measures the app's look. The dialog drawn by hand above passes at WCAG 2.2 AA; `root` keeps `audit` to the dialog, because a modal dialog covers the page behind it. The config above runs the file once it has a name its `include` matches, such as `test/browser/dialog.test.ts`, with the dialog's module beside it:

<!-- demo: packages/effect-ui-stylex/test/app/dialog-audit.ts -->

```ts
import { it } from "@effect/vitest";
import { audit, inlineOverrides, recordMotion } from "@kutur-kit/effect-ui-stylex/testing";
import * as stylex from "@stylexjs/stylex";
import { Effect } from "effect";
import { BrowserHost } from "effect/ui/html";
import { expect } from "vitest";
import { page } from "vitest/browser";

import "@kutur-kit/effect-ui-stylex/reset.css";

import { Project, styles } from "./dialog.ts";

recordMotion();

const container = Effect.acquireRelease(
  Effect.sync(() => document.body.appendChild(document.createElement("div"))),
  (element) => Effect.sync(() => element.remove()),
);

// Every class the popup had while it was in the page, in order and without repeats.
const popupClasses = Effect.acquireRelease(
  Effect.sync(() => {
    const seen: Array<string> = [];

    const observer = new MutationObserver(() => {
      const popup = document.querySelector("[data-dialog-portal] h2")?.parentElement;

      if (popup != null && seen.at(-1) !== popup.className) seen.push(popup.className);
    });

    observer.observe(document.body, { subtree: true, childList: true, attributeFilter: ["class"] });

    return { seen, observer };
  }),
  ({ observer }) => Effect.sync(() => observer.disconnect()),
);

it.live("the delete dialog", () =>
  Effect.gen(function* () {
    const { seen } = yield* popupClasses;
    yield* BrowserHost.mountEffect(Project, {}, yield* container);

    // The portal itself is an empty box: effect/ui/kit draws the popup over it.
    const title = page.getByRole("heading", { name: "Delete the project?" });
    // Found before the dialog opens, which hides the page behind it from role queries.
    const trigger = page.getByRole("button", { name: "Delete project" }).element();

    yield* Effect.promise(() => page.elementLocator(trigger).click());
    yield* Effect.promise(() => expect.element(title).toBeVisible());

    // The look the app ships has loaded, so audit measures it rather than bare markup, and it
    // waits for the dialog's transition to end.
    expect(
      yield* Effect.promise(() => audit({ root: "[data-dialog-portal]", level: "AA" })),
    ).toEqual([]);
    // No class sets a property that effect/ui/kit declares inline on the same element.
    expect(inlineOverrides()).toEqual([]);
    expect(trigger.getAttribute("class")).toBe(stylex.attrs(styles.button, styles.pressed).class);

    yield* Effect.promise(() => page.getByRole("button", { name: "Cancel" }).click());
    yield* Effect.promise(() => expect.element(title).not.toBeInTheDocument());

    // The popup entered from its first frame, rested, and left through its exit.
    expect(seen).toEqual([
      stylex.attrs(styles.popup, styles.away, styles.small, styles.roomy).class,
      stylex.attrs(styles.popup, styles.roomy).class,
      stylex.attrs(styles.popup, styles.away, styles.roomy).class,
    ]);
    expect(trigger.getAttribute("class")).toBe(stylex.attrs(styles.button).class);
  }),
);
```

In Playwright, add `recordMotion` as an init script, which runs again on every navigation, and evaluate `audit` in the page. `page.setContent` drops an init script: call `page.evaluate(recordMotion)` after it. In Playwright Test, each variation is a project: `projects: variations.map(({ name, ...use }) => ({ name, use }))`.

<!-- demo: packages/effect-ui-stylex/test/guide/playwright.ts -->

```ts
// The checks from Playwright, which runs them in the page with `page.evaluate`.

import type { Page } from "playwright";

import { audit, recordMotion, type Finding } from "@kutur-kit/effect-ui-stylex/testing";

/** Call it before the page's first navigation: an init script runs again on every one. */
export const watchMotion = (page: Page) => page.addInitScript(recordMotion);

/** What `audit` finds on the page as it is, outside a frame the app does not draw. */
export const findings = (page: Page): Promise<ReadonlyArray<Finding>> =>
  page.evaluate(audit, { exclude: "#payment-frame" });
```

`audit` waits for animations and effect/ui/kit's transitions to end, so call it before axe. A closed panel that is hidden until found counts as at rest. It hides the focus events it causes from the app and restores focus and scroll. Options:

- `root`: what to check, plus the panels it names in `aria-controls` or `aria-owns`. Default `body`.
- `exclude`: subtrees to skip. They still cover what lies under them.
- `level`: `"kit"` (default) adds 2px outlines, `motion`, a focus change other than an outline or box-shadow ring, which `audit` cannot measure, and 24px targets without 2.5.8's spacing exception, 44px under a finger (2.5.5); `"AA"` checks WCAG 2.2 AA.
- `hairline`: a selector of text fields that rest at a faint edge on a fill of their own and turn the edge to 3:1 on hover, with a focus outline on focus, as many design systems draw text fields; it may also name read-only wells, which take no input and so no hover edge, marked by their fill alone, and a box that frames an input drawn without a box of its own, such as a field with chips beside its input, which every rule then measures in the input's place. Below 3:1, `edge` then asks them only for a fill of at least 1.05:1 against what is behind it, since the fill is what marks them at rest. Under forced colors the fill turns to the background, so there they need a 3:1 edge again. `audit` cannot hover, so check the hover edge's color where you set it. Pass it only for such fields: it is a design exception, not a fix.

A field of this package rests at a hairline on a fill of its own, which the `edge` rule takes only for the fields its `hairline` option names. Pass the selector the package exports: `audit({ hairline })`, with `hairline` from `/testing`.

A finding holds its `rule`, the element it is `at` and a `message` saying what to change; filter by `rule` to drop one. Filtering by `edge` or `focus` keeps the `unmeasured` findings, which name what `audit` could not check: check those by eye before you drop them.

Each check returns its findings as data, and an empty array when it finds none.

## Lint

The `/effect-ui-stylex` preset of `@kutur-kit/oxc` reports what the types cannot see: a class chained on a drawn element, a part on a bare element where a drawn function exists, and a StyleX key on an attribute effect/ui/kit does not write. The rules read the direct form, `dialog.popup(h.div)`: a part kept in a variable or taken from a destructured parts object is not seen.

## Limitations

- Overlays: a trigger needs an id of its own, as `Button(h).id("share")`. effect/ui/kit numbers one without, and an open Popover, PreviewCard or Menu can then lose track of it, so a second press does not close it.
- An anchored popup's gap is effect/ui/kit's `sideOffset` prop, which no drawn function sets: pass `sideOffset: 6`, the gap, for every popup to stand as far off its trigger, and 6 or more for an arrow.
- `PopoverContent` and `MenuContent` draw no backdrop, so the page stays usable while they show; compose `PopoverBackdrop` or `MenuBackdrop` in for one that covers it. A backdrop over a menubar's page would also cover its other triggers.
- effect/ui/kit gives a tooltip no transition status: its label plays an entry as it shows and fades out while its popover stays shown. Its positioner's padding is the `sideOffset` effect/ui/kit writes inline on one side, which `inlineOverrides` reports unless its `sometimes` names the four paddings.
- A tooltip is a label, not a surface: it is drawn inverted, in the text's color, and does not grow to a finger's target.
- Toasts lie stacked behind the front one until the pointer or the keyboard is on the stack, or a finger taps it. `audit`'s focus rule reports the ones behind as covered: audit a page with its toasts spread. A stacked toast keeps the front one's height, so text a user spaces wider is cut off until the stack spreads.
- A Menu's items list at the `md` size whatever the trigger's, so a menubar's small triggers open menus at the page's size: pass `size` to `MenuContent` for another.
- A PreviewCard's link does not wrap: the card is placed against the link's box.
- A choice's row is a look, not a drawn function: the app draws the `<label>` and points it at the mark's id.
- A toggle is `outline` or `ghost`: a solid or soft control has no look that tells pressed from not.
- Under a finger a toggle group's items fill the well, with no inset, so each is a 44px target.
- An input's adornment is as wide as an icon. It has no room for a unit or a prefix in text.
- Only lint keeps a view to a drawn function where one exists: `dialog.popup(h.div)` draws a bare `<div>`, with none of the component's look.
- Select draws no scroll arrows: a list taller than its room scrolls.
- A dialog the server renders open stays at its first frame, invisible, until the page's script runs. That is effect/ui/kit's design.
- Combobox's `inputInPopup` anatomy, its `backdrop` and its `arrow`, and Autocomplete's, have no drawn function.
- A Combobox's or an Autocomplete's input draws no box: its input group is the field. `audit` measures the input as the group when `hairline` from `@kutur-kit/effect-ui-stylex/testing` names it.
- Under a finger an OTPField's slot is 52px square, 8px over a target: an input can draw no larger target around itself, and its round corners take the pointer from a 44px square's.
- A calendar's day reads its state from the attributes effect/ui/kit writes on it (`data-selected`, `data-today`, `data-in-range` and the rest): its parts hand the view no value per day. A day's `style` that sets `backgroundColor` or `color` replaces every state's.
- Under a finger a calendar is seven 44px days, 308px wide. Keep its container that wide; a date picker's popup keeps a 1px inline padding there, so its days' corners are not concentric with its own.
- effect/ui/kit gives a date picker no transition status: its popup plays an entry as it shows and fades out while its popover stays shown, and a change from the keyboard is not instant.
- An avatar takes no press, so it keeps its size under a finger, where a control grows to 44px.
- effect/ui/kit writes a NavigationMenu's orientation on no part: pass `orientation` to `NavigationMenuList` as well as to the menu.
- The Tabs' list, tabs and indicator each take `variant`: pass the same one to the three. Before effect/ui/kit has measured the active tab, as in the server's HTML, the active tab draws its own mark; the indicator takes it over once it shows.
- A line tab list's hairline spans the list, not the row it stands in, and the list stands 5px taller than its tabs for it.
- A VirtualList's row is one line, centred in its height: a row of several lines takes `measure` and a look of the app's.
- ScrollArea draws no edge of its own: give its root one, such as `surface.card`.
- A ScrollArea the server rendered changes as it hydrates: effect/ui/kit measures the overflow in its mount, then adds the scrollbars and writes the overflow's attributes. The server cannot know the overflow.
- The `style` types reject a forbidden property with StyleX's own error, `not assignable to type 'never'`. The alias in its first line, such as `Style<Placed>`, names the group.
- Nothing ties `Placed` and `Hideable` to an element: the function that draws one chooses them, and `inlineOverrides` finds a look that sets what effect/ui/kit writes inline.
- Vitest started with a mode other than `test` loads StyleX's Vite plugin, whose dev server keeps Vitest from exiting.
- `light-dark()` colors stay as written for browsers without it, which then show no color for them. A `:dir()` condition stays as written too, so that it follows `dir` and not the language: a browser without the selector never applies it.
