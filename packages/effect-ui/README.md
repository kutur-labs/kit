# @kutur-kit/effect-ui

[@effect/ui-kit](https://github.com/Effect-TS/ui)'s components, drawn with [StyleX](https://stylexjs.com). A drawn component is an ordinary Effect UI view function: it creates the element, applies @effect/ui-kit's part to it and sets its class with one `stylex.attrs` call. Every pressable control takes the same `variant`, `tone` and `size`, and a `style` of yours that is applied last. The tokens are StyleX variables that an app themes with `stylex.createTheme`, for the page or for one region. Colors follow `color-scheme`. A medium control is 32px tall under a mouse and at least 44px under a finger, and the smallest pointer target is 24px.

The package draws 43 components of @effect/ui-kit, and `ContextMenu` with `Menu`'s functions. The [documentation](https://kit.kuturlabs.com/docs/effect-ui) has an example of each.

## Requirements

- `@kutur-kit/effect-ui-stylex`, a peer you install beside this package: it holds the Vite preset, the reset stylesheet, the types of the `style` option and the browser audit.
- StyleX 0.19 and Vite.
- A browser with `light-dark()`, `round()` and the `lh` unit, which browsers released since mid-2024 have. `corner-shape` is an enhancement: a browser without it draws circles.
- Effect UI, which is not on npm. This release is tested with commit `9a74c8278e18ceea2ef0aa153d1b78fb69a8694a` of `@effect/ui` and `@effect/ui-kit`. A part of @effect/ui-kit that another commit renames or reshapes fails the typecheck where this package uses it, so install both from that commit:

```sh
pnpm add @kutur-kit/effect-ui@alpha @kutur-kit/effect-ui-stylex@alpha '@stylexjs/stylex@~0.19.1' effect \
  https://pkg.pr.new/Effect-TS/ui/@effect/ui@9a74c8278e18ceea2ef0aa153d1b78fb69a8694a \
  https://pkg.pr.new/Effect-TS/ui/@effect/ui-kit@9a74c8278e18ceea2ef0aa153d1b78fb69a8694a
pnpm add -D '@stylexjs/unplugin@~0.19.1' 'unplugin@^2.3.11' vite
```

## Setup

Use `effectUiStylex()` in place of `@stylexjs/unplugin/vite`. It takes StyleX's options except `styleResolution`:

<!-- demo: packages/effect-ui/test/guide/vite.config.ts -->

```ts
// The preset in place of `@stylexjs/unplugin/vite`, in `vite.config.ts` and in `vitest.config.ts`:
// it compiles the app's styles and the package's.

import { effectUiStylex } from "@kutur-kit/effect-ui-stylex/vite";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [effectUiStylex()] });
```

Import the reset stylesheet from the CSS file your client entry imports. StyleX appends its rules to that file, and a build without one fails with a message that says so:

```css
@import "@kutur-kit/effect-ui-stylex/reset.css";
```

`reset.css` holds the two rules StyleX cannot express: it keeps an element with `hidden` and a closed popover hidden whatever `display` a class sets.

Put the page's look on `<html>` and `<body>` from your root component's `head`, as `HtmlHead.htmlClass(htmlClass("system"))` and `HtmlHead.bodyClass(bodyClass)`, so the server renders it and the top layer inherits it:

<!-- demo: packages/effect-ui/test/app/theme.ts -->

```ts
// An app's whole theme: a brand, two themes for regions, and the class of <html>.

import { page } from "@kutur-kit/effect-ui/looks";
import { palette, scale, corners } from "@kutur-kit/effect-ui/tokens.stylex";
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

## Use a component

Each component has a module. The module exports @effect/ui-kit's component unchanged, and a function for each element of it: the function takes the view's `h` and the parts the component hands its view, and returns the builder, so you chain the children.

<!-- demo: packages/effect-ui/test/usage/dialog.ts -->

```ts
// Dialog: a modal panel over a scrim. `DialogContent` draws the portal, the backdrop and a close
// button around the popup, and is `undefined` while the dialog is closed.

import type { Html } from "@effect/ui/html";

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

- A part that is only behaviour, such as `dialog.trigger` and `dialog.close`, has no function of its own. It takes any drawn `Button`.
- State is a value. `active: dialog.open` keeps the trigger's hover look while the dialog is open, from the boolean @effect/ui-kit hands the view.
- A composite such as `DialogContent` or `SelectContent` draws the elements around the popup and returns the popup, so the children you chain go inside it. `DialogContent` is `undefined` while the dialog is closed. For another anatomy, compose `DialogBackdrop`, `DialogViewport` and `DialogPopup` yourself.
- A component's own props, events, `Story.parts` and Scenes are @effect/ui-kit's, as its documentation describes them.
- Several components of one kind in one view need a `key` each, as `Meter(h, { key: "storage", ... })`.

**Actions**

| Module                              | Draws                                                                                                                                             |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@kutur-kit/effect-ui/button`       | `Button`, and `buttonStyles` for its look on another element                                                                                      |
| `@kutur-kit/effect-ui/toggle`       | `Toggle`: a `Button` that stays pressed                                                                                                           |
| `@kutur-kit/effect-ui/toggle-group` | `ToggleGroupRoot`, `ToggleGroupItem`                                                                                                              |
| `@kutur-kit/effect-ui/toolbar`      | `ToolbarRoot`, `ToolbarGroup`, `ToolbarButton`, `ToolbarLink`, `ToolbarInput`, `ToolbarSeparator`; another drawn control goes in `toolbar.button` |

**Forms**

| Module                              | Draws                                                                                                                                                                                                                                                                                                                     |
| ----------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@kutur-kit/effect-ui/field`        | `FieldRoot`, `FieldLabel`, `FieldInput`, `FieldDescription`, `FieldError`                                                                                                                                                                                                                                                 |
| `@kutur-kit/effect-ui/fieldset`     | `FieldsetRoot`, `FieldsetLegend`                                                                                                                                                                                                                                                                                          |
| `@kutur-kit/effect-ui/form`         | `FormRoot`, and `FormActions` for its buttons                                                                                                                                                                                                                                                                             |
| `@kutur-kit/effect-ui/input`        | `Input`, and `InputClear` for its end cap                                                                                                                                                                                                                                                                                 |
| `@kutur-kit/effect-ui/number-field` | `NumberFieldRoot`, `NumberFieldGroup`, `NumberFieldInput`, `NumberFieldDecrement`, `NumberFieldIncrement`, `NumberFieldScrubArea`, `NumberFieldScrubAreaCursor`                                                                                                                                                           |
| `@kutur-kit/effect-ui/otp-field`    | `OTPFieldRoot`, `OTPFieldInput`                                                                                                                                                                                                                                                                                           |
| `@kutur-kit/effect-ui/select`       | `SelectLabel`, `SelectTrigger`, `SelectContent`, `SelectPositioner`, `SelectPopup`, `SelectItem`, `SelectGroup`, `SelectGroupLabel`, `SelectSeparator`                                                                                                                                                                    |
| `@kutur-kit/effect-ui/combobox`     | `ComboboxLabel`, `ComboboxInputGroup`, `ComboboxInput`, `ComboboxClear`, `ComboboxTrigger`, `ComboboxContent`, `ComboboxList`, `ComboboxItem`, which ticks a selected item, `ComboboxEmpty`, `ComboboxStatus`, its group, separator and row, and `ComboboxChips`, `ComboboxChip`, `ComboboxChipRemove` for several values |
| `@kutur-kit/effect-ui/autocomplete` | As Combobox, without chips and ticks: `AutocompleteLabel`, `AutocompleteInputGroup`, `AutocompleteInput` and the rest                                                                                                                                                                                                     |
| `@kutur-kit/effect-ui/file-drop`    | `FileDropRoot`; its trigger takes a `Button`                                                                                                                                                                                                                                                                              |

**Choices**

| Module                                | Draws                                                                                                                                                             |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@kutur-kit/effect-ui/checkbox`       | `CheckboxRoot`, which draws `CheckboxIndicator` inside it                                                                                                         |
| `@kutur-kit/effect-ui/checkbox-group` | `CheckboxGroupRoot`                                                                                                                                               |
| `@kutur-kit/effect-ui/radio-group`    | `RadioGroupRoot`, `RadioGroupRadio`, which draws `RadioGroupIndicator` inside it                                                                                  |
| `@kutur-kit/effect-ui/switch`         | `SwitchRoot`, which draws `SwitchThumb` inside it                                                                                                                 |
| `@kutur-kit/effect-ui/slider`         | `SliderRoot`, `SliderLabel`, `SliderValue`, and `SliderContent`, which draws `SliderControl`, `SliderTrack`, `SliderIndicator` and a `SliderThumb` for each input |

**Dates**

| Module                                | Draws                                                                                                                                                                  |
| ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@kutur-kit/effect-ui/calendar`       | `CalendarContent`, `CalendarRoot`, `CalendarHeading`, `CalendarPrevious`, `CalendarNext`, `CalendarGrid`, `CalendarWeekday`, `CalendarCell`, `CalendarDay`             |
| `@kutur-kit/effect-ui/range-calendar` | `RangeCalendarContent`, `RangeCalendarDay`; the other parts take Calendar's functions                                                                                  |
| `@kutur-kit/effect-ui/date-field`     | `DateFieldInput`, drawn as `Input`                                                                                                                                     |
| `@kutur-kit/effect-ui/time-field`     | `TimeFieldInput`, drawn as `Input`                                                                                                                                     |
| `@kutur-kit/effect-ui/date-picker`    | `DatePickerInput`, `DatePickerTrigger` for its end cap, `DatePickerContent`, `DatePickerPositioner`, `DatePickerPopup`; the calendar's parts take Calendar's functions |

**Overlays**

| Module                                 | Draws                                                                                                                                                                                                                      |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@kutur-kit/effect-ui/dialog`          | `DialogContent`, `DialogBackdrop`, `DialogViewport`, `DialogPopup`, `DialogHeader`, `DialogTitle`, `DialogDescription`, `DialogFooter`, `DialogClose`                                                                      |
| `@kutur-kit/effect-ui/alert-dialog`    | `AlertDialogContent`, `AlertDialogBackdrop`, `AlertDialogViewport`, `AlertDialogPopup`, `AlertDialogHeader`, `AlertDialogTitle`, `AlertDialogDescription`, `AlertDialogFooter`, with a Dialog's looks and no corner button |
| `@kutur-kit/effect-ui/drawer`          | `DrawerSheet`, `DrawerBackdrop`, `DrawerViewport`, `DrawerPopup`, `DrawerContent`, `DrawerHandle`, `DrawerHeader`, `DrawerTitle`, `DrawerDescription`, `DrawerFooter`, `DrawerClose`, `DrawerSwipeArea`                    |
| `@kutur-kit/effect-ui/drawer-provider` | `DrawerProviderIndent`, `DrawerProviderIndentBackground`: the page steps back while a drawer shows                                                                                                                         |
| `@kutur-kit/effect-ui/popover`         | `PopoverContent`, `PopoverPositioner`, `PopoverPopup`, `PopoverArrow`, `PopoverTitle`, `PopoverDescription`, `PopoverBackdrop`                                                                                             |
| `@kutur-kit/effect-ui/tooltip`         | `TooltipContent`, `TooltipPositioner`, `TooltipPopup`, `TooltipArrow`                                                                                                                                                      |
| `@kutur-kit/effect-ui/preview-card`    | `PreviewCardLink`, `PreviewCardContent`, `PreviewCardPositioner`, `PreviewCardPopup`, `PreviewCardArrow`                                                                                                                   |
| `@kutur-kit/effect-ui/toast`           | `ToastViewport`, `ToastRoot`, `ToastContent`, `ToastTitle`, `ToastDescription`, `ToastAction`, `ToastClose`                                                                                                                |

**Navigation**

| Module                                 | Draws                                                                                                                                                                                                                                                                                                                                                |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@kutur-kit/effect-ui/menu`            | `MenuContent`, `MenuPositioner`, `MenuPopup`, `MenuItem`, `MenuLinkItem`, `MenuCheckboxItem`, `MenuRadioGroup`, `MenuRadioItem` and their indicators, `MenuSubmenuTrigger`, `MenuGroup`, `MenuGroupLabel`, `MenuSeparator`, `MenuShortcut`, `MenuChevron`, and `MenuInput`, `MenuClear`, `MenuList`, `MenuEmpty` for a filter; for `ContextMenu` too |
| `@kutur-kit/effect-ui/menubar`         | `MenubarRoot`; its menus take Menu's functions, their triggers a ghost `Button`                                                                                                                                                                                                                                                                      |
| `@kutur-kit/effect-ui/navigation-menu` | `NavigationMenuRoot`, `NavigationMenuList`, `NavigationMenuItem`, `NavigationMenuLink`                                                                                                                                                                                                                                                               |
| `@kutur-kit/effect-ui/tabs`            | `TabsRoot`, `TabsList`, `TabsTab`, `TabsIndicator`, `TabsPanel`, in the `segment` or the `line` look                                                                                                                                                                                                                                                 |

**Layout and display**

| Module                              | Draws                                                                                                                   |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `@kutur-kit/effect-ui/accordion`    | `AccordionRoot`, and an item's `AccordionItemRoot`, `AccordionItemHeader`, `AccordionItemTrigger`, `AccordionItemPanel` |
| `@kutur-kit/effect-ui/collapsible`  | `CollapsibleRoot`, `CollapsibleTrigger`, `CollapsiblePanel`; its trigger may also take a `Button`                       |
| `@kutur-kit/effect-ui/scroll-area`  | `ScrollAreaRoot`, `ScrollAreaViewport`, `ScrollAreaContent`, `ScrollAreaScrollbar` with its thumb, `ScrollAreaCorner`   |
| `@kutur-kit/effect-ui/separator`    | `Separator`                                                                                                             |
| `@kutur-kit/effect-ui/virtual-list` | `VirtualListViewport`, `VirtualListTable`, `VirtualListList`, `VirtualListItem`                                         |
| `@kutur-kit/effect-ui/avatar`       | `AvatarContent`, `AvatarRoot`, `AvatarImage`, `AvatarFallback`, and `AvatarGroup` for a row or a stack                  |
| `@kutur-kit/effect-ui/meter`        | `MeterContent`, `MeterRoot`, `MeterLabel`, `MeterValue`, `MeterTrack`, `MeterIndicator`                                 |
| `@kutur-kit/effect-ui/progress`     | `ProgressContent`, `ProgressRoot`, `ProgressLabel`, `ProgressValue`, `ProgressTrack`, `ProgressIndicator`               |

**Shared**

| Module                               | Draws                                                                                                   |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `@kutur-kit/effect-ui/looks`         | The styles the components share, such as `focus.ring`, `surface.card` and `page`, for your own elements |
| `@kutur-kit/effect-ui/icons`         | The glyphs the components draw, and `Icon` for your own                                                 |
| `@kutur-kit/effect-ui/tokens.stylex` | The tokens: the variables an app themes, and the formulas over them                                     |
| `@kutur-kit/effect-ui/testing`       | `hairline`, the fields to name in `audit`'s option                                                      |

The types of the `style` option, for a drawn function of your own, are in `@kutur-kit/effect-ui-stylex/style`.

## Variant, tone and size

| Option    | Values                                 | Default                                         |
| --------- | -------------------------------------- | ----------------------------------------------- |
| `variant` | `solid`, `outline`, `soft`, `ghost`    | `outline`                                       |
| `tone`    | `neutral`, `accent`, `danger`          | `neutral`                                       |
| `size`    | `sm`, `md`, `lg`: 24, 32 and 38px tall | The size around the control, and `md` on a page |

A size is a set of custom properties, `box`, which a control reads. `size` sets it on the control. `stylex.attrs(sizes.sm)` sets it on any element, such as a toolbar, for every control inside without a size of its own, and `FieldRoot` takes `size` for its label, its control and its caption.

A tone is two custom properties the control sets on itself, `tone.base` and `tone.on`, and a variant draws with them. So a tone of your own is a style with two declarations, and every variant follows, hover included:

<!-- demo: packages/effect-ui/test/guide/tone.ts -->

```ts
// A tone of the app's own: two declarations, and every variant draws with them, hover included.

import type { Html } from "@effect/ui/html";

import { Button } from "@kutur-kit/effect-ui/button";
import { tone } from "@kutur-kit/effect-ui/tokens.stylex";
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

<!-- demo: packages/effect-ui/test/usage/input.ts -->

```ts
// Input: a field's box with an icon in its start cap and a clear button in its end cap. The
// button is always drawn, and hidden while there is nothing to clear, so the text keeps its room.

import type { Html } from "@effect/ui/html";

import { Icon } from "@kutur-kit/effect-ui/icons";
import { Input, InputClear } from "@kutur-kit/effect-ui/input";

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

<!-- demo: packages/effect-ui/test/usage/checkbox.ts -->

```ts
// Checkbox: a box in the start cap of a row, with its label a gap after it. The row is a look,
// `choice.row`, and the label is the app's.

import type { Html } from "@effect/ui/html";

import { Checkbox, CheckboxRoot } from "@kutur-kit/effect-ui/checkbox";
import { choice } from "@kutur-kit/effect-ui/looks";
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

<!-- demo: packages/effect-ui/test/guide/restyle.ts -->

```ts
// Restyling: a one-off, a value known at runtime, a variant of the app's own, and a button's look
// on a link.

import type { Html } from "@effect/ui/html";

import { Button, buttonStyles, type ButtonOptions } from "@kutur-kit/effect-ui/button";
import { color } from "@kutur-kit/effect-ui/tokens.stylex";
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
- A property @effect/ui-kit writes inline on that element, such as `top` on `SelectPositioner` and `overflow` on a popup that scrolls. A class cannot change an inline declaration.

A style replaces a property with all its conditions: a plain `backgroundColor` on a solid button removes its hover. Set a tone to change a control's colors.

Do not chain `.class(...)` on a drawn element: it replaces the look. `kit/effect-ui-class` reports it.

## Theme

The knobs are four groups of variables in `@kutur-kit/effect-ui/tokens.stylex`:

| Group     | Knobs                                                            | Default                                                    |
| --------- | ---------------------------------------------------------------- | ---------------------------------------------------------- |
| `palette` | `bg`, `fg`, `accent`, `onAccent`, `danger`, `onDanger`, `shadow` | A neutral page with a blue accent, as `light-dark()` pairs |
| `corners` | `radius`, a control's corner                                     | `0.375rem`                                                 |
| `scale`   | `density` for control heights, `motion` for durations            | `0.875` and `1`                                            |
| `type`    | `sans`, `mono`, and the weights `text` and `quiet`               | The system's typefaces, `380` and `360`                    |

Every other token is a formula over them that StyleX inlines where a style uses it, so a theme on any element reaches everything below it, in the top layer too. Light and dark are not themes: each color is a `light-dark()` pair, and `color-scheme` picks. `page.light`, `page.dark` and `page.system` set it on `<html>` or on any element.

A theme sets one group, so themes of different groups combine on one element, and a region takes themes of its own:

<!-- demo: packages/effect-ui/test/guide/region.ts -->

```ts
// A theme on a region: the controls in it are rounder and larger, and so is what they open,
// since a popup is drawn where the view wrote it. The brand on `<html>` still reaches the region.

import type { Html } from "@effect/ui/html";
import type * as View from "@effect/ui/View";

import { space } from "@kutur-kit/effect-ui/tokens.stylex";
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

## Test in a browser

`@kutur-kit/effect-ui-stylex/testing` exports the checks this package's own browser tests run, for Vitest browser mode or for Playwright's `page.evaluate`: `audit()` for control edges, keyboard focus, pointer targets, reflow, clipped text, motion and forced-color states, and `inlineOverrides()` for a class that an inline style of @effect/ui-kit's shadows. Its README shows both in a test.

A field of this package rests at a hairline on a fill of its own, which the `edge` rule takes only for the fields its `hairline` option names. Pass the selector this package exports: `audit({ hairline })`, with `hairline` from `@kutur-kit/effect-ui/testing`.

## Lint

The `/effect-ui-stylex` preset of `@kutur-kit/oxc` reports what the types cannot see: a class chained on a drawn element, a part on a bare element where a drawn function exists, and a StyleX key on an attribute @effect/ui-kit does not write. The rules read the direct form, `dialog.popup(h.div)`: a part kept in a variable or taken from a destructured parts object is not seen.

## Limitations

- Overlays: a trigger needs an id of its own, as `Button(h).id("share")`. @effect/ui-kit numbers one without, and an open Popover, PreviewCard or Menu can then lose track of it, so a second press does not close it.
- An anchored popup's gap is @effect/ui-kit's `sideOffset` prop, which no drawn function sets: pass `sideOffset: 6`, the gap, for every popup to stand as far off its trigger, and 6 or more for an arrow.
- `PopoverContent` and `MenuContent` draw no backdrop, so the page stays usable while they show; compose `PopoverBackdrop` or `MenuBackdrop` in for one that covers it. A backdrop over a menubar's page would also cover its other triggers.
- @effect/ui-kit gives a tooltip no transition status: its label plays an entry as it shows and fades out while its popover stays shown. Its positioner's padding is the `sideOffset` @effect/ui-kit writes inline on one side, which `inlineOverrides` reports unless its `sometimes` names the four paddings.
- A tooltip is a label, not a surface: it is drawn inverted, in the text's color, and does not grow to a finger's target.
- Toasts lie stacked behind the front one until the pointer or the keyboard is on the stack. `audit`'s focus rule reports the ones behind as covered: audit a page with its toasts spread. A stacked toast keeps the front one's height, so text a user spaces wider is cut off until the stack spreads.
- A Menu's items list at the `md` size whatever the trigger's, so a menubar's small triggers open menus at the page's size: pass `size` to `MenuContent` for another.
- A PreviewCard's link does not wrap: the card is placed against the link's box.
- A choice's row is a look, not a drawn function: the app draws the `<label>` and points it at the mark's id.
- A toggle is `outline` or `ghost`: a solid or soft control has no look that tells pressed from not.
- Under a finger a toggle group's items fill the well, with no inset, so each is a 44px target.
- An input's adornment is as wide as an icon. It has no room for a unit or a prefix in text.
- Only lint keeps a view to a drawn function where one exists: `dialog.popup(h.div)` draws a bare `<div>`, with none of the component's look.
- A forbidden property in `style` fails with StyleX's own type error, `not assignable to type 'never'`. The alias in its first line, such as `Style<Placed>`, names the group.
- Select draws no scroll arrows: a list taller than its room scrolls.
- A dialog the server renders open stays at its first frame, invisible, until the page's script runs. That is @effect/ui-kit's design.
- Combobox's `inputInPopup` anatomy, its `backdrop` and its `arrow`, and Autocomplete's, have no drawn function.
- A Combobox's or an Autocomplete's input draws no box: its input group is the field. `audit` measures the input as the group when `hairline` from `@kutur-kit/effect-ui/testing` names it.
- Under a finger an OTPField's slot is 52px square, 8px over a target: an input can draw no larger target around itself, and its round corners take the pointer from a 44px square's.
- A calendar's day reads its state from the attributes @effect/ui-kit writes on it (`data-selected`, `data-today`, `data-in-range` and the rest): its parts hand the view no value per day. A day's `style` that sets `backgroundColor` or `color` replaces every state's.
- Under a finger a calendar is seven 44px days, 308px wide. Keep its container that wide; a date picker's popup keeps a 1px inline padding there, so its days' corners are not concentric with its own.
- @effect/ui-kit gives a date picker no transition status: its popup plays an entry as it shows and fades out while its popover stays shown, and a change from the keyboard is not instant.
- An avatar takes no press, so it keeps its size under a finger, where a control grows to 44px.
- @effect/ui-kit writes a NavigationMenu's orientation on no part: pass `orientation` to `NavigationMenuList` as well as to the menu.
- The Tabs' list, tabs and indicator each take `variant`: pass the same one to the three. Before @effect/ui-kit has measured the active tab, as in the server's HTML, the active tab draws its own mark; the indicator takes it over once it shows.
- A line tab list's hairline spans the list, not the row it stands in, and the list stands 5px taller than its tabs for it.
- A VirtualList's row is one line, centred in its height: a row of several lines takes `measure` and a look of the app's.
- ScrollArea draws no edge of its own: give its root one, such as `surface.card`.
- A ScrollArea the server rendered changes as it hydrates: @effect/ui-kit measures the overflow in its mount, then adds the scrollbars and writes the overflow's attributes. The server cannot know the overflow.
