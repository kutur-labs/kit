# @kutur-kit/effect-ui

[@effect/ui-kit](https://github.com/Effect-TS/ui)'s components, drawn with [StyleX](https://stylexjs.com). A styled component is an ordinary Effect UI view function: it creates the element, applies @effect/ui-kit's part to it and sets its class with one `stylex.attrs` call. Every pressable control takes the same `variant`, `tone` and `size`, and a `style` of yours that is applied last. The tokens are StyleX variables that an app themes with `stylex.createTheme`, for the page or for one region. Colors follow `color-scheme`. Controls are 36px tall with a 24px pointer target under a mouse, and 44px for both under a finger.

This release draws Button, Dialog, Field, Input and Select. The other components of @effect/ui-kit follow.

The package is drawn with `@kutur-kit/effect-ui-stylex`, a peer you install beside it: it holds the Vite preset, the reset stylesheet, the types of the `style` option and the browser audit.

Effect UI is not on npm. This release is tested with commit `87a704bef41b40de8fa7bced97cae5d69c4233a0` of `@effect/ui` and `@effect/ui-kit`. A part of @effect/ui-kit that another commit renames or reshapes fails the typecheck where this package uses it, so install both from that commit:

```sh
pnpm add @kutur-kit/effect-ui@alpha @kutur-kit/effect-ui-stylex@alpha '@stylexjs/stylex@~0.19.1' effect \
  https://pkg.pr.new/Effect-TS/ui/@effect/ui@87a704bef41b40de8fa7bced97cae5d69c4233a0 \
  https://pkg.pr.new/Effect-TS/ui/@effect/ui-kit@87a704bef41b40de8fa7bced97cae5d69c4233a0
pnpm add -D '@stylexjs/unplugin@~0.19.1' 'unplugin@^2.3.11' vite
```

## Setup

Use `effectUiStylex()` in place of `@stylexjs/unplugin/vite`, in `vite.config.ts` and in `vitest.config.ts`. It compiles your styles and this package's, and takes StyleX's options except `styleResolution`:

```ts
import { effectUiStylex } from "@kutur-kit/effect-ui-stylex/vite";
import { defineConfig } from "vite";

export default defineConfig({ plugins: [effectUiStylex()] });
```

Import the reset stylesheet from the CSS file your client entry imports. StyleX appends its rules to that file, and a build without one fails with a message that says so:

```css
@import "@kutur-kit/effect-ui-stylex/reset.css";
```

`reset.css` holds the two rules StyleX cannot express: it keeps an element with `hidden` and a closed popover hidden whatever `display` a class sets.

Put the page's look on `<html>` and `<body>` from your root component's `head`, so the server renders it and the top layer inherits it:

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

/** Smaller controls for a dense region, such as a table's toolbar. */
export const compact = stylex.createTheme(scale, { density: "0.875" });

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

Each component has a module. `Dialog` and `Select` are @effect/ui-kit's own, exported unchanged, and each element of theirs has a function that draws it: it takes the view's `h` and the parts the component hands its view, and returns the builder, so you chain the children.

<!-- demo: packages/effect-ui/test/app/project.ts -->

```ts
// A page with a Dialog as `DialogContent` draws it, which the render and browser tests mount.
import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { Button } from "@kutur-kit/effect-ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  type DialogWidth,
} from "@kutur-kit/effect-ui/dialog";
import { space } from "@kutur-kit/effect-ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const s = stylex.create({
  // Room around the control: @effect/ui-kit keeps a popup off the viewport's edges, and lays a
  // list over its trigger only where the trigger is clear of them.
  page: {
    display: "grid",
    justifyItems: "start",
    gap: space.x2,
    paddingBlock: "8rem",
    paddingInline: space.x6,
  },
});

const Message = UiSchema.TaggedEnum({ Asked: {}, Dismissed: {}, Confirmed: {} });

const widths = ["sm", "md", "lg"] as const satisfies ReadonlyArray<DialogWidth>;

export const Project = Html.component({
  name: "Project",
  props: Schema.Struct({
    /** Whether the dialog is open as the page starts. */
    open: Schema.Boolean,
    width: Schema.optional(Schema.Literals(widths)),
    /** The name of the corner button, or `null` for none. */
    closeLabel: Schema.optional(Schema.NullOr(Schema.String)),
  }),
  model: Schema.Struct({ open: Schema.Boolean, deleted: Schema.Boolean }),
  message: Message,
}).make({
  init: ($) => ({ open: $.props.open, deleted: false }),

  update: {
    Asked: ($) => $.evolve({ open: true }),
    Dismissed: ($) => $.evolve({ open: false }),
    Confirmed: ($) => $.evolve({ open: false, deleted: true }),
  },

  view: (h, model) =>
    Dialog(h, {
      props: { open: model.open },
      onEmit: {
        RequestedOpen: () => Message.Asked(),
        RequestedClose: () => Message.Dismissed(),
        Settled: () => undefined,
      },
      view: (dialog) =>
        h.main.attrs(stylex.attrs(s.page)).children(
          // The trigger is behaviour only: it takes any drawn button, which keeps its hover look
          // while the dialog is open.
          dialog
            .trigger(Button(h, { variant: "outline", tone: "danger", active: dialog.open }))
            .children("Delete project…"),
          h.output.children(model.deleted ? "Deleted." : "Nothing deleted."),
          DialogContent(h, dialog, {
            width: h.props.width,
            closeLabel: h.props.closeLabel,
          })?.children(
            DialogHeader(h).children(
              DialogTitle(h, dialog).children("Delete the project?"),
              DialogDescription(h, dialog).children("Its deployments and domains go with it."),
            ),
            DialogFooter(h).children(
              dialog.close(Button(h)).children("Cancel"),
              Button(h, {
                variant: "solid",
                tone: "danger",
                onPress: Message.Confirmed(),
              }).children("Delete"),
            ),
          ),
        ),
    }),
});
```

- A part that is only behaviour, such as `dialog.trigger` and `dialog.close`, has no function of its own. It takes any drawn `Button`.
- State is a value. `active: dialog.open` keeps the trigger's hover look while the dialog is open, from the boolean @effect/ui-kit hands the view.
- `DialogContent` and `SelectContent` draw the elements around the popup and return the popup, so the children you chain go inside it. `DialogContent` is `undefined` while the dialog is closed. For another anatomy, compose `DialogBackdrop`, `DialogViewport` and `DialogPopup` yourself.
- A component's own props, events, `Story.parts` and Scenes are @effect/ui-kit's, as its documentation describes them.

| Module                                 | Draws                                                                                                                                                                                                                                                                                                                                                |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@kutur-kit/effect-ui/accordion`       | `AccordionRoot`, and an item's `AccordionItemRoot`, `AccordionItemHeader`, `AccordionItemTrigger`, `AccordionItemPanel`                                                                                                                                                                                                                              |
| `@kutur-kit/effect-ui/alert-dialog`    | `AlertDialogContent`, `AlertDialogBackdrop`, `AlertDialogViewport`, `AlertDialogPopup`, `AlertDialogHeader`, `AlertDialogTitle`, `AlertDialogDescription`, `AlertDialogFooter`, with a Dialog's looks and no corner button                                                                                                                           |
| `@kutur-kit/effect-ui/autocomplete`    | `AutocompleteLabel`, `AutocompleteInputGroup`, `AutocompleteInput`, `AutocompleteClear`, `AutocompleteTrigger`, `AutocompleteContent`, `AutocompleteList`, `AutocompleteItem`, `AutocompleteEmpty`, `AutocompleteStatus`, and its group, separator and row                                                                                           |
| `@kutur-kit/effect-ui/avatar`          | `AvatarContent`, `AvatarRoot`, `AvatarImage`, `AvatarFallback`, and `AvatarGroup` for a row or a stack                                                                                                                                                                                                                                               |
| `@kutur-kit/effect-ui/button`          | `Button`, and `buttonStyles` for its look on another element                                                                                                                                                                                                                                                                                         |
| `@kutur-kit/effect-ui/calendar`        | `CalendarContent`, `CalendarRoot`, `CalendarHeading`, `CalendarPrevious`, `CalendarNext`, `CalendarGrid`, `CalendarWeekday`, `CalendarCell`, `CalendarDay`                                                                                                                                                                                           |
| `@kutur-kit/effect-ui/checkbox`        | `CheckboxRoot`, which draws `CheckboxIndicator` inside it                                                                                                                                                                                                                                                                                            |
| `@kutur-kit/effect-ui/checkbox-group`  | `CheckboxGroupRoot`                                                                                                                                                                                                                                                                                                                                  |
| `@kutur-kit/effect-ui/collapsible`     | `CollapsibleRoot`, `CollapsibleTrigger`, `CollapsiblePanel`; its trigger may also take a `Button`                                                                                                                                                                                                                                                    |
| `@kutur-kit/effect-ui/combobox`        | As Autocomplete, and `ComboboxChips`, `ComboboxChip`, `ComboboxChipRemove` for several values; `ComboboxItem` ticks a selected item                                                                                                                                                                                                                  |
| `@kutur-kit/effect-ui/date-field`      | `DateFieldInput`, drawn as `Input`                                                                                                                                                                                                                                                                                                                   |
| `@kutur-kit/effect-ui/date-picker`     | `DatePickerInput`, `DatePickerTrigger` for its end cap, `DatePickerContent`, `DatePickerPositioner`, `DatePickerPopup`; the calendar's parts take Calendar's functions                                                                                                                                                                               |
| `@kutur-kit/effect-ui/dialog`          | `DialogContent`, `DialogBackdrop`, `DialogViewport`, `DialogPopup`, `DialogHeader`, `DialogTitle`, `DialogDescription`, `DialogFooter`, `DialogClose`                                                                                                                                                                                                |
| `@kutur-kit/effect-ui/drawer`          | `DrawerSheet`, `DrawerBackdrop`, `DrawerViewport`, `DrawerPopup`, `DrawerContent`, `DrawerHandle`, `DrawerHeader`, `DrawerTitle`, `DrawerDescription`, `DrawerFooter`, `DrawerClose`, `DrawerSwipeArea`                                                                                                                                              |
| `@kutur-kit/effect-ui/drawer-provider` | `DrawerProviderIndent`, `DrawerProviderIndentBackground`: the page steps back while a drawer shows                                                                                                                                                                                                                                                   |
| `@kutur-kit/effect-ui/field`           | `FieldRoot`, `FieldLabel`, `FieldInput`, `FieldDescription`, `FieldError`                                                                                                                                                                                                                                                                            |
| `@kutur-kit/effect-ui/fieldset`        | `FieldsetRoot`, `FieldsetLegend`                                                                                                                                                                                                                                                                                                                     |
| `@kutur-kit/effect-ui/file-drop`       | `FileDropRoot`; its trigger takes a `Button`                                                                                                                                                                                                                                                                                                         |
| `@kutur-kit/effect-ui/form`            | `FormRoot`, and `FormActions` for its buttons                                                                                                                                                                                                                                                                                                        |
| `@kutur-kit/effect-ui/input`           | `Input`, and `InputClear` for its end cap                                                                                                                                                                                                                                                                                                            |
| `@kutur-kit/effect-ui/menu`            | `MenuContent`, `MenuPositioner`, `MenuPopup`, `MenuItem`, `MenuLinkItem`, `MenuCheckboxItem`, `MenuRadioGroup`, `MenuRadioItem` and their indicators, `MenuSubmenuTrigger`, `MenuGroup`, `MenuGroupLabel`, `MenuSeparator`, `MenuShortcut`, `MenuChevron`, and `MenuInput`, `MenuClear`, `MenuList`, `MenuEmpty` for a filter; for `ContextMenu` too |
| `@kutur-kit/effect-ui/menubar`         | `MenubarRoot`; its menus take Menu's functions, their triggers a ghost `Button`                                                                                                                                                                                                                                                                      |
| `@kutur-kit/effect-ui/meter`           | `MeterContent`, `MeterRoot`, `MeterLabel`, `MeterValue`, `MeterTrack`, `MeterIndicator`                                                                                                                                                                                                                                                              |
| `@kutur-kit/effect-ui/navigation-menu` | `NavigationMenuRoot`, `NavigationMenuList`, `NavigationMenuItem`, `NavigationMenuLink`                                                                                                                                                                                                                                                               |
| `@kutur-kit/effect-ui/number-field`    | `NumberFieldRoot`, `NumberFieldGroup`, `NumberFieldInput`, `NumberFieldDecrement`, `NumberFieldIncrement`, `NumberFieldScrubArea`, `NumberFieldScrubAreaCursor`                                                                                                                                                                                      |
| `@kutur-kit/effect-ui/otp-field`       | `OTPFieldRoot`, `OTPFieldInput`                                                                                                                                                                                                                                                                                                                      |
| `@kutur-kit/effect-ui/popover`         | `PopoverContent`, `PopoverPositioner`, `PopoverPopup`, `PopoverArrow`, `PopoverTitle`, `PopoverDescription`, `PopoverBackdrop`                                                                                                                                                                                                                       |
| `@kutur-kit/effect-ui/preview-card`    | `PreviewCardLink`, `PreviewCardContent`, `PreviewCardPositioner`, `PreviewCardPopup`, `PreviewCardArrow`                                                                                                                                                                                                                                             |
| `@kutur-kit/effect-ui/progress`        | `ProgressContent`, `ProgressRoot`, `ProgressLabel`, `ProgressValue`, `ProgressTrack`, `ProgressIndicator`                                                                                                                                                                                                                                            |
| `@kutur-kit/effect-ui/radio-group`     | `RadioGroupRoot`, `RadioGroupRadio`, which draws `RadioGroupIndicator` inside it                                                                                                                                                                                                                                                                     |
| `@kutur-kit/effect-ui/range-calendar`  | `RangeCalendarContent`, `RangeCalendarDay`; the other parts take Calendar's functions                                                                                                                                                                                                                                                                |
| `@kutur-kit/effect-ui/scroll-area`     | `ScrollAreaRoot`, `ScrollAreaViewport`, `ScrollAreaContent`, `ScrollAreaScrollbar` with its thumb, `ScrollAreaCorner`                                                                                                                                                                                                                                |
| `@kutur-kit/effect-ui/select`          | `SelectLabel`, `SelectTrigger`, `SelectContent`, `SelectPositioner`, `SelectPopup`, `SelectItem`, `SelectGroup`, `SelectGroupLabel`, `SelectSeparator`                                                                                                                                                                                               |
| `@kutur-kit/effect-ui/separator`       | `Separator`                                                                                                                                                                                                                                                                                                                                          |
| `@kutur-kit/effect-ui/slider`          | `SliderRoot`, `SliderLabel`, `SliderValue`, and `SliderContent`, which draws `SliderControl`, `SliderTrack`, `SliderIndicator` and a `SliderThumb` for each input                                                                                                                                                                                    |
| `@kutur-kit/effect-ui/switch`          | `SwitchRoot`, which draws `SwitchThumb` inside it                                                                                                                                                                                                                                                                                                    |
| `@kutur-kit/effect-ui/tabs`            | `TabsRoot`, `TabsList`, `TabsTab`, `TabsIndicator`, `TabsPanel`, in the `segment` or the `line` look                                                                                                                                                                                                                                                 |
| `@kutur-kit/effect-ui/toast`           | `ToastViewport`, `ToastRoot`, `ToastContent`, `ToastTitle`, `ToastDescription`, `ToastAction`, `ToastClose`                                                                                                                                                                                                                                          |
| `@kutur-kit/effect-ui/toggle`          | `Toggle`: a `Button` that stays pressed                                                                                                                                                                                                                                                                                                              |
| `@kutur-kit/effect-ui/toggle-group`    | `ToggleGroupRoot`, `ToggleGroupItem`                                                                                                                                                                                                                                                                                                                 |
| `@kutur-kit/effect-ui/toolbar`         | `ToolbarRoot`, `ToolbarGroup`, `ToolbarButton`, `ToolbarLink`, `ToolbarInput`, `ToolbarSeparator`; another drawn control goes in `toolbar.button`                                                                                                                                                                                                    |
| `@kutur-kit/effect-ui/tooltip`         | `TooltipContent`, `TooltipPositioner`, `TooltipPopup`, `TooltipArrow`                                                                                                                                                                                                                                                                                |
| `@kutur-kit/effect-ui/virtual-list`    | `VirtualListViewport`, `VirtualListTable`, `VirtualListList`, `VirtualListItem`                                                                                                                                                                                                                                                                      |
| `@kutur-kit/effect-ui/looks`           | The styles the components share, such as `focus.ring`, `surface.card` and `page`, for your own elements                                                                                                                                                                                                                                              |
| `@kutur-kit/effect-ui/icons`           | The glyphs the components draw, and `Icon` for your own                                                                                                                                                                                                                                                                                              |
| `@kutur-kit/effect-ui/testing`         | `hairline`, the fields to name in `audit`'s option                                                                                                                                                                                                                                                                                                   |
| `@kutur-kit/effect-ui/tokens.stylex`   | The tokens: the variables an app themes, and the formulas over them                                                                                                                                                                                                                                                                                  |

The types of the `style` option, for a drawn function of your own, are in `@kutur-kit/effect-ui-stylex/style`.

## Variant, tone and size

| Option    | Values                                 | Default                                         |
| --------- | -------------------------------------- | ----------------------------------------------- |
| `variant` | `solid`, `outline`, `soft`, `ghost`    | `outline`                                       |
| `tone`    | `neutral`, `accent`, `danger`          | `neutral`                                       |
| `size`    | `sm`, `md`, `lg`: 28, 36 and 44px tall | The size around the control, and `md` on a page |

A size is a set of custom properties, `box`, which a control reads. `size` sets it on the control. `stylex.attrs(sizes.sm)` sets it on any element, such as a toolbar, for every control inside without a size of its own, and `FieldRoot` takes `size` for its label, its control and its caption.

A tone is two custom properties the control sets on itself, `tone.base` and `tone.on`, and a variant draws with them. So a tone of your own is a style with two declarations, and every variant follows, hover included:

```ts
const styles = stylex.create({
  violet: { [tone.base]: "light-dark(#7c3aed, #a78bfa)", [tone.on]: "light-dark(#fff, #0a0a0a)" },
});

Button(h, { variant: "soft", style: styles.violet });
```

## Icons, fields and their geometry

The measures are derived, so every control agrees on them:

- An icon's box is the line of the text beside it: 16, 18 and 20px for the three sizes. `Icon(h, ...paths)` draws a glyph of yours in it.
- The padding at an end that holds an icon is the cap: half of what the control's height leaves around that line, 9px for a 36px control. The icon is then as far from the end as from the top and the bottom, and one icon alone makes a square. Say which ends hold one: `Button(h, { icon: "start" })`, `"end"`, `"both"` or `"only"`.
- A field's text starts at the cap, and its label and caption are indented by it, so they start where an icon in the cap does. The three are a 6px gap apart, the gap between an icon and its label.
- An edge is a shadow, not a border, so it takes no room: a hairline of one device pixel, a drop under it and a glow inside its top. Forced colors drop shadows, so there an outline inside the box is the edge.
- The focus ring is 2px of the page's color and 2px of the accent, as the first two layers of the same shadow. A `style` cannot set `boxShadow` on a control: set `layers.edge` for a shadow of your own at rest.
- Corners are superellipses at 3/2 of the radius where the browser draws `corner-shape`, and circles of the radius elsewhere. `corner` in `/looks` holds the scale for your own elements.

`Input` draws a box that fills its container and returns the `<input>`, so chain `name`, `type` and `placeholder` on it. `leading` and `trailing` put an icon or an `InputClear` in its caps, over the input, so a press on an icon reaches the field and no adornment changes the box's size. Keep `trailing` in every render and pass `hidden` to `InputClear` while there is nothing to clear: the text then keeps its room.

<!-- demo: packages/effect-ui/test/app/account.ts -->

```ts
// A page with a Field as its drawn elements compose it: a label, an Input with an icon and a
// clear button in its caps, a description and an error. The render and browser tests mount it.

import type { Size } from "@kutur-kit/effect-ui/looks";

import { UiSchema } from "@effect/ui";
import { Html } from "@effect/ui/html";
import { Button } from "@kutur-kit/effect-ui/button";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldInput,
  FieldLabel,
  FieldRoot,
} from "@kutur-kit/effect-ui/field";
import { Icon } from "@kutur-kit/effect-ui/icons";
import { InputClear } from "@kutur-kit/effect-ui/input";
import { space } from "@kutur-kit/effect-ui/tokens.stylex";
import * as stylex from "@stylexjs/stylex";
import { Schema } from "effect";

const sizes = ["sm", "md", "lg"] as const satisfies ReadonlyArray<Size>;

const s = stylex.create({
  page: {
    display: "grid",
    gap: space.x4,
    maxInlineSize: "22rem",
    paddingBlock: space.x6,
    paddingInline: space.x6,
  },
  end: { justifySelf: "end" },
});

// An app's own glyph, drawn as the library draws its own: in the line's box.
const At = <Msg>(h: Html.H<Msg>) =>
  Icon(
    h,
    "M8 10.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z",
    "M10.5 5.5v3.25a1.75 1.75 0 0 0 3.5 0V8a6 6 0 1 0-2.4 4.8",
  );

const Message = UiSchema.TaggedEnum({
  Typed: { value: Schema.String },
  Cleared: {},
  Submitted: {},
});

export const Account = Html.component({
  name: "Account",
  props: Schema.Struct({
    /** The email as the page starts. */
    email: Schema.String,
    /** Whether the form was sent as the page starts, which shows an address that is wrong. */
    submitted: Schema.optional(Schema.Boolean),
    size: Schema.optional(Schema.Literals(sizes)),
    disabled: Schema.optional(Schema.Boolean),
  }),
  model: Schema.Struct({ email: Schema.String, submitted: Schema.Boolean }),
  message: Message,
}).make({
  init: ($) => ({ email: $.props.email, submitted: $.props.submitted ?? false }),

  update: {
    Typed: ($, { value }) => $.evolve({ email: value }),
    Cleared: ($) => $.evolve({ email: "" }),
    Submitted: ($) => $.evolve({ submitted: true }),
  },

  view: (h, model) => {
    // Wrong once the form was sent without an address in it.
    const invalid = model.submitted && !model.email.includes("@");

    return h.main.attrs(stylex.attrs(s.page)).children(
      Field(h, {
        props: {
          invalid: model.submitted ? invalid : undefined,
          disabled: h.props.disabled,
          described: true,
          filled: model.email !== "",
        },
        view: (field) =>
          FieldRoot(h, field, { size: h.props.size }).children(
            FieldLabel(h, field).children("Email"),
            FieldInput(h, field, {
              props: { value: model.email },
              onUpdate: ({ value }) => Message.Typed({ value }),
              leading: At(h),
              // Always drawn, and hidden while there is nothing to clear: the text keeps its room.
              trailing: InputClear(h, {
                label: "Clear the email",
                hidden: model.email === "",
                onPress: Message.Cleared(),
              }),
            }).attrs({
              type: "email",
              name: "email",
              autocomplete: "email",
              placeholder: "ada@example.com",
            }),
            FieldDescription(h, field).children("We only use it to sign you in."),
            FieldError(h, field)?.children("Enter an email address."),
          ),
      }),
      Button(h, {
        variant: "solid",
        size: h.props.size,
        style: s.end,
        onPress: Message.Submitted(),
      }).children("Continue"),
    );
  },
});
```

Secondary text is quiet by its weight and its color, at the size of the text it sits by: a label and a value are drawn at `type.text` (380), a caption at `type.quiet` (360) in `color.fgMuted`, which is as low in contrast as 4.5:1 allows. A variable font draws both weights. With a static font set both to `400` in a theme of `type`, or the browser picks the nearest lighter face.

## Checkboxes, radios and switches

A checkbox's box, a radio's ring and a switch's track are the line of their label, as an icon is. Put each with its label in a row of `choice.row` from `/looks`: the mark lies in the start cap of a row as tall as a control, its `<label>` (`choice.label`) a gap after it and a caption (`choice.caption`) under the label. A column of rows stands at the pitch of a list's items, and a heading in `field.label` starts where the marks do:

```ts
h.div
  .attrs(stylex.attrs(choice.row))
  .children(
    CheckboxRoot(h, checkbox).attr("aria-describedby", "terms-caption"),
    h.label.attrs({ for: "terms", ...stylex.attrs(choice.label) }).children("I accept the terms"),
    h.p
      .attrs({ id: "terms-caption", ...stylex.attrs(choice.caption) })
      .children("You can read them again."),
  );
```

Pass the checkbox its `id` prop for the label to point at, and chain `id` on a radio or a switch. A mark is a field's fill in a hairline at 3:1 while off, and the accent, filled, while on; a `style` that sets `tone` gives it another color. A toggle group is a well as tall as a control with its items raised out of it while pressed, and a slider's control is as tall as a control with its thumb in the cap at either end, under a label that starts where the thumb does.

## Restyle an element

Every function takes `style`: `stylex.create` entries, dynamic styles, themes, falsy conditions and lists of them. It is applied after the look in the same `stylex.attrs` call, so it wins property by property.

| Need                        | Write                                                                      |
| --------------------------- | -------------------------------------------------------------------------- |
| A one-off                   | `SelectTrigger(h, select, { style: styles.wide })`                         |
| A value known at runtime    | `Button(h, { style: styles.width(120) })`, a StyleX dynamic style          |
| A variant of your own       | A function that calls the library's with one more style                    |
| The look on another element | `h.a.attrs({ href, ...stylex.attrs(buttonStyles({ variant: "ghost" })) })` |
| A theme for one element     | `Button(h, { style: round })`, a `stylex.createTheme` result               |

The types reject what would not apply:

- A shorthand of shorthands, such as `padding`, `margin`, `inset`, `border` and `background`. StyleX applies every other property over them whatever the order, and compiles some of them to nothing. Write the level below: `paddingInline`, `paddingBlock`, `borderColor`.
- A property @effect/ui-kit writes inline on that element, such as `top` on `SelectPositioner` and `overflow` on a popup that scrolls. A class cannot change an inline declaration.

A style replaces a property with all its conditions: a plain `backgroundColor` on a solid button removes its hover. Set a tone to change a control's colors.

Do not chain `.class(...)` on a drawn element: it replaces the look. `kit/effect-ui-class` reports it.

## Theme

The knobs are four groups of variables in `@kutur-kit/effect-ui/tokens.stylex`: `palette` (the page's two colors, the accent, the danger color and a shadow), `corners.radius` (a control's corner, 12px), `scale.density` and `scale.motion`, and `type` (the two typefaces and the two weights of quiet text). Every other token is a formula over them that StyleX inlines where a style uses it, so a theme on any element reaches everything below it, in the top layer too. Light and dark are not themes: each color is a `light-dark()` pair, and `color-scheme` picks.

A theme replaces a token under every condition. The palette takes the system's colors under forced colors, so a theme that sets one of its colors restates that value, as `brand` above does.

A theme sets one group, so themes of different groups combine on one element. Do not put a theme of `tone` on a control: the control sets that group itself.

## Test in a browser

`@kutur-kit/effect-ui-stylex/testing` exports the checks this package's own browser tests run, for Vitest browser mode or for Playwright's `page.evaluate`: `audit()` for control edges, keyboard focus, pointer targets, reflow, clipped text, motion and forced-color states, and `inlineOverrides()` for a class that an inline style of @effect/ui-kit's shadows. Its README shows both in a test.

A field of this package rests at a hairline on a fill of its own, which the `edge` rule takes only for the fields its `hairline` option names. Pass the selector this package exports: `audit({ hairline })`, with `hairline` from `@kutur-kit/effect-ui/testing`.

## Lint

The `/effect-ui-stylex` preset of `@kutur-kit/oxc` reports what the types cannot see: a class chained on a drawn element, a part on a bare element where a drawn function exists, and a StyleX key on an attribute @effect/ui-kit does not write.

## Limitations

- Five components. A part of another component used raw, such as `tooltip.popup(h.div)`, is unstyled.
- Overlays: a trigger needs an id of its own, as `Button(h).id("share")`. @effect/ui-kit numbers one without, and an open Popover, PreviewCard or Menu can then lose track of it, so a second press does not close it.
- An anchored popup's gap is @effect/ui-kit's `sideOffset` prop, which no drawn function sets: pass `sideOffset: 6`, the gap, for every popup to stand as far off its trigger, and 6 or more for an arrow.
- `PopoverContent` and `MenuContent` draw no backdrop, so the page stays usable while they show; compose `PopoverBackdrop` or `MenuBackdrop` in for one that covers it. A backdrop over a menubar's page would also cover its other triggers.
- @effect/ui-kit gives a tooltip no transition status: its label plays an entry as it shows and fades out while its popover stays shown. Its positioner's padding is the `sideOffset` @effect/ui-kit writes inline on one side, which `inlineOverrides` reports unless its `sometimes` names the four paddings.
- A tooltip is a label, not a surface: it is drawn inverted, in the text's color, and does not grow to a finger's target.
- Toasts lie stacked behind the front one until the pointer or the keyboard is on the stack. `audit`'s focus rule reports the ones behind as covered: audit a page with its toasts spread. A stacked toast keeps the front one's height, so text a user spaces wider is cut off until the stack spreads.
- `ToastProvider`, `ContextMenu` and `DrawerProvider`'s raw parts are not in the lint's table: the functions that draw them are named after `Toast`, `Menu` and the provider's own module.
- A Menu's items list at the `md` size whatever the trigger's, so a menubar's small triggers open menus at the page's size: pass `size` to `MenuContent` for another.
- A PreviewCard's link does not wrap: the card is placed against the link's box.
- A choice's row is a look, not a drawn function: the app draws the `<label>` and points it at the mark's id.
- A toggle is `outline` or `ghost`: a solid or soft control has no look that tells pressed from not.
- Under a finger a toggle group's items fill the well, with no inset, so each is a 44px target.
- An input's adornment is as wide as an icon. It has no room for a unit or a prefix in text.
- The looks need `light-dark()`, `round()` and the `lh` unit, which browsers released since mid-2024 have. `corner-shape` is an enhancement: a browser without it draws circles.
- Only lint keeps a view to a drawn function where one exists: `dialog.popup(h.div)` draws a bare `<div>`.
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
