// Every compile-time guarantee the package claims, as a mistake that must not compile. Each
// `@ts-expect-error` fails the typecheck if its line starts compiling. The `ok` lines beside them
// are the same call written correctly.
import type * as Component from "effect/ui/Component";
import type { Html } from "effect/ui/html";

import * as stylex from "@stylexjs/stylex";

import {
  AccordionItemHeader,
  AccordionItemTrigger,
  type Accordion,
  type AccordionItem,
} from "../../src/components/accordion.ts";
import { AlertDialogPopup, type AlertDialogParts } from "../../src/components/alert-dialog.ts";
import { AutocompleteContent, type Autocomplete } from "../../src/components/autocomplete.ts";
import { Button } from "../../src/components/button.ts";
import { CollapsiblePanel, type Collapsible } from "../../src/components/collapsible.ts";
import {
  ComboboxContent,
  ComboboxInputGroup,
  ComboboxPositioner,
  type Combobox,
} from "../../src/components/combobox.ts";
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogHeader,
  DialogPopup,
  DialogTitle,
} from "../../src/components/dialog.ts";
import { DrawerPopup, type DrawerParts } from "../../src/components/drawer.ts";
import { FieldError, FieldInput, FieldRoot, type Field } from "../../src/components/field.ts";
import { Input, InputClear } from "../../src/components/input.ts";
import {
  MenuContent,
  MenuItem,
  MenuSubmenuTrigger,
  type MenuParts,
} from "../../src/components/menu.ts";
import { NavigationMenuLink, type NavigationMenu } from "../../src/components/navigation-menu.ts";
import {
  NumberFieldDecrement,
  NumberFieldInput,
  NumberFieldScrubAreaCursor,
  type NumberField,
} from "../../src/components/number-field.ts";
import { OTPFieldInput, type OTPField } from "../../src/components/otp-field.ts";
import {
  PopoverArrow,
  PopoverPopup,
  PopoverPositioner,
  type PopoverParts,
} from "../../src/components/popover.ts";
import {
  ScrollAreaScrollbar,
  ScrollAreaViewport,
  type ScrollArea,
} from "../../src/components/scroll-area.ts";
import {
  SelectContent,
  SelectItem,
  SelectPositioner,
  SelectTrigger,
  type Select,
} from "../../src/components/select.ts";
import { Separator } from "../../src/components/separator.ts";
import { TabsIndicator, TabsList, TabsTab, type Tabs } from "../../src/components/tabs.ts";
import { ToastRoot, type ToastItem, type ToastParts } from "../../src/components/toast.ts";
import { ToolbarButton, type Toolbar } from "../../src/components/toolbar.ts";
import { TooltipPopup, type TooltipParts } from "../../src/components/tooltip.ts";
import {
  VirtualListItem,
  VirtualListList,
  type VirtualList,
} from "../../src/components/virtual-list.ts";
import { color, layers, palette, tone } from "../../src/design/tokens.stylex.ts";
import { brand } from "../app/theme.ts";

declare const h: Html.H<never>;

declare const dialog: Component.Headless.Parts<typeof Dialog>;

declare const select: Component.Headless.Parts<typeof Select>;

declare const field: Component.Headless.Parts<typeof Field>;

// A Dialog whose parts lack a member the package reads, as another release's might.
declare const older: Omit<Component.Headless.Parts<typeof Dialog>, "transitionStatus">;

const s = stylex.create({
  red: { color: "red" },
  wide: { inlineSize: "100%" },
  padded: { paddingInline: 0, paddingBlock: 0 },
  shorthand: { padding: 0 },
  pinned: { top: 0 },
  fixed: { position: "fixed" },
  shown: { display: "block" },
  scrolls: { overflow: "hidden" },
  flush: { paddingInline: 0 },
  flushEnd: { paddingInlineEnd: 0 },
  dim: { backgroundColor: color.scrim, opacity: 0.8 },
  hover: {
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, "@media (hover: hover)": color.bgHover },
    },
  },
  violet: { [tone.base]: "violet", [tone.on]: "white" },
  glowing: { boxShadow: "0 0 8px red" },
  edged: { [layers.edge]: "0 0 8px red" },
  width: (inlineSize: number) => ({ inlineSize }),
});

// 1. Variants, tones and sizes are closed unions.

// @ts-expect-error -- no variant has this name
export const e1 = Button(h, { variant: "primary" });

// @ts-expect-error -- no tone has this name
export const e2 = Button(h, { tone: "warning" });

// @ts-expect-error -- no size has this name
export const e3 = SelectTrigger(h, select, { size: "xl" });

// @ts-expect-error -- no width has this name
export const e4 = DialogPopup(h, dialog, { width: "xl" });

// @ts-expect-error -- a misspelt option
export const e5 = Button(h, { varient: "solid" });

// 2. `style` takes compiled StyleX styles only: no class string, no raw object.

// @ts-expect-error -- a class string is no style
export const e6 = Button(h, { style: "rounded px-3" });

// @ts-expect-error -- an object stylex.create did not compile
export const e7 = Button(h, { style: { color: "red" } });

// 3. `style` takes no shorthand of shorthands, which a look's longhand would beat in silence.

// @ts-expect-error -- padding is of StyleX's lowest rank
export const e8 = Button(h, { style: s.shorthand });

// @ts-expect-error -- as above, in a list
export const e9 = DialogPopup(h, dialog, { style: [s.wide, s.shorthand] });

export const ok9 = DialogPopup(h, dialog, { style: [s.wide, s.padded] });

// 4. An element whose look sets one side excludes the level above it.

// @ts-expect-error -- the header's look sets paddingInlineEnd
export const e10 = DialogHeader(h, { style: s.flush });

export const ok10 = DialogHeader(h, { style: s.flushEnd });

// 5. Properties effect/ui/kit writes inline, or needs unset, are excluded per element.

// @ts-expect-error -- the positioner's place is written inline
export const e11 = SelectPositioner(h, select, { style: s.pinned });

// @ts-expect-error -- as above
export const e12 = SelectPositioner(h, select, { style: s.fixed });

// @ts-expect-error -- a display would show a closed popover
export const e13 = SelectContent(h, select, { style: s.shown });

// @ts-expect-error -- the popup scrolls
export const e14 = SelectContent(h, select, { style: s.scrolls });

// @ts-expect-error -- a caller sets what the backdrop paints, not its box
export const e15 = DialogBackdrop(h, dialog, { style: s.fixed });

export const ok15 = DialogBackdrop(h, dialog, { style: s.dim });

// 6. State is upstream's typed values: a misspelt one, or a value it never holds, fails.

// @ts-expect-error -- a misspelt member of the parts
export type E16 = (typeof select)["highlightd"];

// @ts-expect-error -- a transition status effect/ui/kit never gives
export const e17 = stylex.attrs(dialog.transitionStatus === "leaving" && s.red);

// 7. A drawn element takes the parts of its own component, and every member it reads.

// @ts-expect-error -- a Select's parts have no title
export const e18 = DialogTitle(h, select);

// @ts-expect-error -- the installed Dialog lacks a member DialogContent reads
export const e19 = DialogContent(h, older);

// @ts-expect-error -- an item needs its value
export const e20 = SelectItem(h, select, { label: "Light" });

// 8. Tokens and themes are checked by StyleX's own types.

// @ts-expect-error -- a misspelt token
export type E21 = (typeof color)["fgMutd"];

// @ts-expect-error -- a misspelt knob
export const e22 = stylex.createTheme(palette, { acent: "red" });

// 9. The composite may be `undefined` while the dialog is closed: the caller has to say `?.`.

// @ts-expect-error -- DialogContent draws nothing while the dialog is closed
export const e23 = DialogContent(h, dialog).children("Body");

// 10. What stays effect/ui/kit's is checked by its own types: props, a part's tag, an element.

export const e24 = Dialog(h, {
  // @ts-expect-error -- a misspelt prop
  props: { opn: true },
  view: () => h.div,
});

// A call, not a binding: a call that fails to check has the type `any`.
// @ts-expect-error -- the popup is a <div>
dialog.popup(h.span);

// @ts-expect-error -- a Button is a <button>
export const e26 = Button(h, { element: h.a });

// What a `style` does take: conditions, lists, falsy values, a dynamic style, a tone, a theme.
export const ok1 = Button(h, {
  style: [s.hover, false, null, [s.wide], s.width(120), s.violet, brand],
});

export const ok2 = SelectContent(h, select, { style: [s.wide, s.violet] });

export const ok3 = DialogContent(h, dialog)?.children("Body");

// 11. Which ends of a button hold an icon is a closed union, and so is a field's size.

// @ts-expect-error -- an end has no such name
export const e27 = Button(h, { icon: "left" });

// @ts-expect-error -- a boolean says no end
export const e28 = Button(h, { icon: true });

// @ts-expect-error -- no size has this name
export const e29 = FieldRoot(h, field, { size: "xl" });

// 12. A control's shadow holds its focus ring, and a field's padding its caps: a style sets
// neither, and sets the shadow's resting layer through its custom property.

// @ts-expect-error -- a box-shadow would replace the focus ring
export const e30 = Button(h, { style: s.glowing });

// @ts-expect-error -- as above, on a trigger
export const e31 = SelectTrigger(h, select, { style: s.glowing });

// @ts-expect-error -- as above, on an input
export const e32 = Input(h, { props: { value: "" }, inputStyle: s.glowing });

// @ts-expect-error -- as above, on an option, whose ring is its shadow's first layer too
export const e32a = SelectItem(h, select, { value: "light", label: "Light" }, { style: s.glowing });

// @ts-expect-error -- the input's padding is its caps and its adornments' room
export const e33 = Input(h, { props: { value: "" }, inputStyle: s.flush });

export const ok30 = Button(h, { style: s.edged });

export const ok33 = Input(h, { props: { value: "" }, style: s.flush, inputStyle: s.edged });

// 13. An input needs its value, and a field's error may be `undefined`.

// @ts-expect-error -- the caller owns the value
export const e34 = Input(h, { props: {} });

// @ts-expect-error -- effect/ui/kit draws no error while the field is valid
export const e35 = FieldError(h, field).children("Wrong");

// @ts-expect-error -- a Select's parts are no field's
export const e36 = FieldInput(h, select, { props: { value: "" } });

// @ts-expect-error -- the clear button draws its own cross and takes no look
export const e37 = InputClear(h, { variant: "solid" });

export const ok35 = FieldError(h, field)?.children("Wrong");

// 14. Layout and navigation: closed looks, the parts of the right component, and the properties
// effect/ui/kit writes inline or a look needs, excluded per element.

declare const accordion: Component.Headless.Parts<typeof Accordion>;

declare const item: Component.Headless.Parts<typeof AccordionItem>;

declare const collapsible: Component.Headless.Parts<typeof Collapsible>;

declare const tabs: Component.Headless.Parts<typeof Tabs>;

declare const navigation: Component.Headless.Parts<typeof NavigationMenu>;

declare const toolbar: Component.Headless.Parts<typeof Toolbar>;

declare const scrollArea: Component.Headless.Parts<typeof ScrollArea>;

declare const virtualList: Component.Headless.Parts<typeof VirtualList>;

// @ts-expect-error -- the accordion's own parts have no trigger: an item's do
export const e38 = AccordionItemTrigger(h, accordion);

export const ok38 = AccordionItemTrigger(h, item).children("Shipping");

// @ts-expect-error -- a heading has six levels
export const e39 = AccordionItemHeader(h, item, { level: 7 });

// @ts-expect-error -- the panel clips and sizes itself while it moves
export const e40 = CollapsiblePanel(h, collapsible, { style: s.scrolls });

// @ts-expect-error -- effect/ui/kit draws no panel while the collapsible is closed
export const e41 = CollapsiblePanel(h, collapsible).children("Body");

// @ts-expect-error -- the tabs have two looks
export const e42 = TabsList(h, tabs, { variant: "pills" });

// @ts-expect-error -- a tab needs its value
export const e43 = TabsTab(h, tabs, { disabled: true });

// @ts-expect-error -- a tab's shadow holds its focus ring and its raised edge
export const e44 = TabsTab(h, tabs, { value: "a" }, { style: s.glowing });

// @ts-expect-error -- effect/ui/kit's measures place the indicator
export const e45 = TabsIndicator(h, tabs, { style: s.pinned });

// @ts-expect-error -- a link is an <a>
export const e46 = NavigationMenuLink(h, navigation, { element: h.button });

// @ts-expect-error -- a toolbar's button takes a Button's look, whose variants are closed
export const e47 = ToolbarButton(h, toolbar, "bold", { variant: "primary" });

// @ts-expect-error -- effect/ui/kit scrolls the viewport inline
export const e48 = ScrollAreaViewport(h, scrollArea, { style: s.scrolls });

// @ts-expect-error -- effect/ui/kit places a scrollbar inline
export const e49 = ScrollAreaScrollbar(h, scrollArea, { style: s.fixed });

// @ts-expect-error -- effect/ui/kit pads the list for the rows it does not render
export const e50 = VirtualListList(h, virtualList, { style: s.padded });

// @ts-expect-error -- effect/ui/kit places and sizes a row inline
export const e51 = VirtualListItem(h, virtualList, 0, { style: s.pinned });

// @ts-expect-error -- a separator is a <div>
export const e52 = Separator(h, { element: h.span });

export const ok52 = Separator(h, { props: { orientation: "vertical" }, style: s.red });

// The fields of the forms batch: what each element's look owns, and what effect/ui/kit writes.

declare const numberField: Component.Headless.Parts<typeof NumberField>;

declare const combobox: Component.Headless.Parts<typeof Combobox>;

declare const autocomplete: Component.Headless.Parts<typeof Autocomplete>;

declare const otpField: Component.Headless.Parts<typeof OTPField>;

const forms = stylex.create({
  unselectable: { userSelect: "text" },
  moved: { transform: "none" },
});

// @ts-expect-error -- the input's shadow holds its focus ring
export const f1 = NumberFieldInput(h, numberField, { style: s.glowing });

// @ts-expect-error -- the input's padding is the room its buttons leave
export const f2 = NumberFieldInput(h, numberField, { style: s.flush });

// @ts-expect-error -- effect/ui/kit keeps a held press from selecting text, inline
export const f3 = NumberFieldDecrement(h, numberField, { style: forms.unselectable });

// @ts-expect-error -- the cursor's mount moves it with transform
export const f4 = NumberFieldScrubAreaCursor(h, numberField, { style: forms.moved });

// @ts-expect-error -- the field's shadow holds its ring
export const f5 = ComboboxInputGroup(h, combobox, { style: s.glowing });

export const ok5 = ComboboxInputGroup(h, combobox, { style: s.edged });

// @ts-expect-error -- the positioner's place is written inline
export const f6 = ComboboxPositioner(h, combobox, { style: s.pinned });

// @ts-expect-error -- the popup scrolls
export const f7 = AutocompleteContent(h, autocomplete, { style: s.scrolls });

// @ts-expect-error -- a display would show a closed popover
export const f8 = ComboboxContent(h, combobox, { style: s.shown });

// @ts-expect-error -- a slot's padding is none, so its character is in its middle
export const f9 = OTPFieldInput(h, otpField, 0, { style: s.flush });

// @ts-expect-error -- the group reads `multiple`, which an Autocomplete's parts lack
export const f10 = ComboboxInputGroup(h, autocomplete);

declare const alertDialog: AlertDialogParts;

declare const drawer: DrawerParts;

declare const menu: MenuParts;

declare const popover: PopoverParts;

declare const tooltip: TooltipParts;

declare const toasts: ToastParts;

declare const toast: ToastItem;

// @ts-expect-error -- the alert dialog's popup scrolls
export const o1 = AlertDialogPopup(h, alertDialog, { style: s.scrolls });

// @ts-expect-error -- an alert dialog takes a modal width, not a size
export const o2 = AlertDialogPopup(h, alertDialog, { width: "xl" });

// @ts-expect-error -- the sheet scrolls
export const o3 = DrawerPopup(h, drawer, { style: s.scrolls });

// @ts-expect-error -- the positioner's place is written inline
export const o4 = PopoverPositioner(h, popover, { style: s.pinned });

// @ts-expect-error -- the arrow's place across the edge is the look's
export const o5 = PopoverArrow(h, popover, { style: s.pinned });

// @ts-expect-error -- a display would show a closed tooltip
export const o6 = TooltipPopup(h, tooltip, { style: s.shown });

// @ts-expect-error -- the menu scrolls
export const o7 = MenuContent(h, menu, { style: s.scrolls });

// @ts-expect-error -- an item names its value
export const o8 = MenuItem(h, menu, { label: "Rename" });

export const ok8 = MenuItem(h, menu, { value: "rename" }, { danger: true });

// @ts-expect-error -- an item's shadow holds its focus ring
export const o8a = MenuItem(h, menu, { value: "rename" }, { style: s.glowing });

// @ts-expect-error -- as above, on the item that opens a submenu
export const o8b = MenuSubmenuTrigger(h, menu, menu, { value: "more" }, { style: s.glowing });

// @ts-expect-error -- a toast's shadow holds its focus ring
export const o9 = ToastRoot(h, toasts, toast, { style: s.glowing });

// @ts-expect-error -- a tooltip's parts have no transition status, so a Popover's popup takes none of them
export const o10 = PopoverPopup(h, tooltip);
