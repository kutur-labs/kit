import type { TooltipParts } from "../../src/components/tooltip.ts";
// Every compile-time guarantee the package claims, as a mistake that must not compile. Each
// `@ts-expect-error` fails the typecheck if its line starts compiling. The `ok` lines beside them
// are the same call written correctly. An override is refused where it is made, for the
// contract of the element it is for, so most refusals here are of `Part.override`.
import type * as Component from "effect/ui/Component";
import type { Html } from "effect/ui/html";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";

import * as accordion from "../../src/components/accordion.css.ts";
import {
  AccordionItemHeader,
  AccordionItemTrigger,
  type Accordion,
  type AccordionItem,
} from "../../src/components/accordion.ts";
import * as alertDialog from "../../src/components/alert-dialog.css.ts";
import { AlertDialogPopup, type AlertDialogParts } from "../../src/components/alert-dialog.ts";
import * as autocomplete from "../../src/components/autocomplete.css.ts";
import {
  AutocompleteContent,
  AutocompletePositioner,
  type Autocomplete,
  type AutocompleteParts,
} from "../../src/components/autocomplete.ts";
import { AvatarGroup, AvatarRoot, type AvatarParts } from "../../src/components/avatar.ts";
import { button } from "../../src/components/button.css.ts";
import { Button } from "../../src/components/button.ts";
import * as collapsible from "../../src/components/collapsible.css.ts";
import { CollapsiblePanel, type Collapsible } from "../../src/components/collapsible.ts";
import * as combobox from "../../src/components/combobox.css.ts";
import {
  ComboboxContent,
  ComboboxInputGroup,
  ComboboxPositioner,
  type Combobox,
  type ComboboxParts,
} from "../../src/components/combobox.ts";
import { DatePickerPositioner, type DatePickerParts } from "../../src/components/date-picker.ts";
import * as dialogLooks from "../../src/components/dialog.css.ts";
import {
  Dialog,
  DialogBackdrop,
  DialogContent,
  DialogPopup,
  DialogTitle,
  DialogTrigger,
} from "../../src/components/dialog.ts";
import * as drawer from "../../src/components/drawer.css.ts";
import { FieldError, FieldInput, FieldRoot, type Field } from "../../src/components/field.ts";
import * as input from "../../src/components/input.css.ts";
import { Input, InputClear } from "../../src/components/input.ts";
import * as menuLooks from "../../src/components/menu.css.ts";
import {
  MenuContent,
  MenuItem,
  MenuPositioner,
  type MenuParts,
} from "../../src/components/menu.ts";
import * as numberField from "../../src/components/number-field.css.ts";
import * as otpField from "../../src/components/otp-field.css.ts";
import * as popover from "../../src/components/popover.css.ts";
import {
  PopoverContent,
  PopoverPopup,
  PopoverPositioner,
  type PopoverParts,
} from "../../src/components/popover.ts";
import {
  PreviewCardContent,
  PreviewCardPositioner,
  type PreviewCardParts,
} from "../../src/components/preview-card.ts";
import * as scrollArea from "../../src/components/scroll-area.css.ts";
import * as selectLooks from "../../src/components/select.css.ts";
import {
  SelectContent,
  SelectItem,
  SelectPositioner,
  SelectTrigger,
  type Select,
  type SelectParts,
} from "../../src/components/select.ts";
import { Separator } from "../../src/components/separator.ts";
import * as tabsLooks from "../../src/components/tabs.css.ts";
import { TabsElements, type Tabs } from "../../src/components/tabs.ts";
import * as toast from "../../src/components/toast.css.ts";
import * as toolbar from "../../src/components/toolbar.css.ts";
import { ToolbarButton, type Toolbar } from "../../src/components/toolbar.ts";
import * as tooltip from "../../src/components/tooltip.css.ts";
import * as virtualList from "../../src/components/virtual-list.css.ts";
import { color, layers, palette, shadow, tone } from "../../src/design/tokens.css.ts";

declare const h: Html.H<never>;

declare const dialog: Component.Headless.Parts<typeof Dialog>;

declare const select: Component.Headless.Parts<typeof Select>;

declare const field: Component.Headless.Parts<typeof Field>;

// A Dialog whose parts lack a member the package reads, as another release's might.
declare const older: Omit<Component.Headless.Parts<typeof Dialog>, "transitionStatus">;

// What a caller's override sets, as looks.
const s = {
  red: Look.make({ color: "#ff0000" }),
  wide: Look.make({ inlineSize: "100%" }),
  pinned: Look.make({ insetBlockStart: 0 }),
  fixed: Look.make({ position: "fixed" }),
  shown: Look.make({ display: "block" }),
  scrolls: Look.make({ overflow: "hidden" }),
  flush: Look.make({ paddingInline: 0 }),
  dim: Surface.decor({ fill: color.scrim, opacity: 0.8 }),
  violet: Token.theme(tone, {
    base: "#7c3aed",
    on: "#ffffff",
  }),
  glowing: Look.make({ boxShadow: shadow.edge }),
  edged: Token.theme(layers, { edge: shadow.edge }),
  unselectable: Look.make({ userSelect: "text" }),
};

const buttonPart = Recipe.part(button);

const wide = Part.override(buttonPart, s.wide);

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

// 2. `style` takes an override made for the element's contract: no class, no object, no look,
// and no override made for another element.

// @ts-expect-error -- a class string is no override
export const e6 = Button(h, { style: "rounded px-3" });

// @ts-expect-error -- an object is no override
export const e7 = Button(h, { style: { color: "red" } });

// @ts-expect-error -- a look is drawn by a recipe: an override is made of it for a contract
export const e8 = Button(h, { style: s.wide });

// An override is held to the keys the element's contract leaves a caller, whichever contract it
// was made for: a dialog's popup takes a shadow, and a trigger's holds its ring.
const glow = Part.override(Recipe.part(dialogLooks.popup), s.glowing);

// @ts-expect-error -- an override that sets a key the trigger's contract refuses
export const e9 = SelectTrigger(h, select, { style: glow });

export const ok9 = Button(h, { style: wide });

// 3. A key is a longhand or a group of them: a shorthand of several properties is no key.

// @ts-expect-error -- padding is paddingBlock and paddingInline
Look.make({ padding: 0 });

// 5. What effect/ui/kit writes inline, or needs unset, is refused to a caller per element.

// @ts-expect-error -- the positioner's place is written inline
Part.override(Recipe.part(selectLooks.positioner), s.pinned);

// @ts-expect-error -- as above
Part.override(Recipe.part(selectLooks.positioner), s.fixed);

// @ts-expect-error -- a display would show a closed popover
Part.override(Recipe.part(selectLooks.popup), s.shown);

// @ts-expect-error -- the popup scrolls
Part.override(Recipe.part(selectLooks.popup), s.scrolls);

// @ts-expect-error -- effect/ui/kit says inline whether the backdrop takes the pointer
Part.override(Recipe.part(dialogLooks.backdrop), Look.make({ pointerEvents: "none" }));

export const ok15 = DialogBackdrop(h, dialog, {
  style: Part.override(Recipe.part(dialogLooks.backdrop), s.dim),
});

// 6. State is upstream's typed values: a misspelt one, or a value it never holds, fails.

// @ts-expect-error -- a misspelt member of the parts
export type E16 = (typeof select)["highlightd"];

// @ts-expect-error -- a transition status effect/ui/kit never gives
export const e17 = dialog.transitionStatus === "leaving";

// 7. A drawn element takes the parts of its own component, and every member it reads.

// @ts-expect-error -- a Select's parts have no title
export const e18 = DialogTitle(h, select);

// @ts-expect-error -- the installed Dialog lacks a member DialogContent reads
export const e19 = DialogContent(h, older);

// @ts-expect-error -- an item needs its value
export const e20 = SelectItem(h, select, { label: "Light" });

// 8. Tokens and themes are checked where they are read and set.

// @ts-expect-error -- a misspelt token
export type E21 = (typeof color)["fgMutd"];

// @ts-expect-error -- a misspelt knob
Token.theme(palette, { acent: "#ff0000" });

// 9. The composite may be `undefined` while the dialog is closed: the caller has to say `?.`.

// @ts-expect-error -- DialogContent draws nothing while the dialog is closed
export const e23 = DialogContent(h, dialog).children("Body");

export const ok23 = DialogContent(h, dialog)?.children("Body");

// 10. What stays effect/ui/kit's is checked by its own types: props, a part's tag.

export const e24 = Dialog(h, {
  // @ts-expect-error -- a misspelt prop
  props: { opn: true },
  view: () => h.div,
});

// A call, not a binding: a call that fails to check has the type `any`.
// @ts-expect-error -- the popup is a <div>
dialog.popup(h.span);

// `Style.on` makes the element, so no drawn function takes one.

// @ts-expect-error -- a Button makes its own <button>
export const e26 = Button(h, { element: h.a });

// @ts-expect-error -- and so does a Separator
export const e52 = Separator(h, { element: h.span });

// 11. Which ends of a button hold an icon is a closed union, and so is a field's size.

// @ts-expect-error -- an end has no such name
export const e27 = Button(h, { icon: "left" });

// @ts-expect-error -- a boolean says no end
export const e28 = Button(h, { icon: true });

// @ts-expect-error -- no size has this name
export const e29 = FieldRoot(h, field, { size: "xl" });

// 12. A control's shadow holds its focus ring, and a field's padding its caps: an override sets
// neither, and sets the shadow's resting layer through its token.

// @ts-expect-error -- a box-shadow would replace the focus ring
Part.override(buttonPart, s.glowing);

// @ts-expect-error -- as above, on a trigger
Part.override(Recipe.part(selectLooks.trigger), s.glowing);

// @ts-expect-error -- as above, on an input
Part.override(Recipe.part(input.input), s.glowing);

// @ts-expect-error -- as above, on an option, whose ring is its shadow's first layer too
Part.override(Recipe.part(selectLooks.item), s.glowing);

// @ts-expect-error -- the input's padding is its caps and its adornments' room
Part.override(Recipe.part(input.input), s.flush);

export const ok30 = Button(h, { style: Part.override(buttonPart, s.edged) });

export const ok31 = Button(h, { style: Part.override(buttonPart, s.violet) });

export const ok33 = Input(h, {
  props: { value: "" },
  style: Part.override(Recipe.part(input.frame), s.flush),
  inputStyle: Part.override(Recipe.part(input.input), s.edged),
});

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
// effect/ui/kit writes inline or a look needs, refused per element.

declare const accordionParts: Component.Headless.Parts<typeof Accordion>;

declare const item: Component.Headless.Parts<typeof AccordionItem>;

declare const collapsibleParts: Component.Headless.Parts<typeof Collapsible>;

declare const tabs: Component.Headless.Parts<typeof Tabs>;

declare const toolbarParts: Component.Headless.Parts<typeof Toolbar>;

// @ts-expect-error -- the accordion's own parts have no trigger: an item's do
export const e38 = AccordionItemTrigger(h, accordionParts);

export const ok38 = AccordionItemTrigger(h, item).children("Shipping");

// @ts-expect-error -- a heading has six levels
export const e39 = AccordionItemHeader(h, item, { level: 7 });

// @ts-expect-error -- the panel clips and sizes itself while it moves
Part.override(Recipe.part(collapsible.panel), s.scrolls);

// @ts-expect-error -- as above, in an accordion
Part.override(Recipe.part(accordion.panel), s.scrolls);

// @ts-expect-error -- effect/ui/kit draws no panel while the collapsible is closed
export const e41 = CollapsiblePanel(h, collapsibleParts).children("Body");

// The elements of one Tabs take what they share once.
const ui = TabsElements(h, tabs, { variant: "line", size: "sm" });

export const ok42 = ui.root().children(ui.list().children(ui.tab({ value: "a" }), ui.indicator()));

// @ts-expect-error -- the tabs have two looks
TabsElements(h, tabs, { variant: "pills" });

// @ts-expect-error -- an element takes no variant of its own: the shared ones are bound
ui.list({ variant: "segment" });

// @ts-expect-error -- a tab needs its value
ui.tab({ disabled: true });

// @ts-expect-error -- a tab's shadow holds its focus ring and its raised edge
Part.override(Recipe.part(tabsLooks.tab), s.glowing);

// @ts-expect-error -- effect/ui/kit's measures place the indicator
Part.override(Recipe.part(tabsLooks.indicator), s.pinned);

// @ts-expect-error -- a toolbar's button takes a Button's look, whose variants are closed
export const e47 = ToolbarButton(h, toolbarParts, "bold", { variant: "primary" });

// @ts-expect-error -- a toolbar's button is as wide as its column: the toolbar's contract of it
Part.override(toolbar.buttonPart, s.glowing);

// @ts-expect-error -- effect/ui/kit scrolls the viewport inline
Part.override(Recipe.part(scrollArea.viewport), s.scrolls);

// @ts-expect-error -- effect/ui/kit places a scrollbar inline
Part.override(Recipe.part(scrollArea.scrollbar), s.fixed);

// @ts-expect-error -- effect/ui/kit pads the list for the rows it does not render
Part.override(Recipe.part(virtualList.list), Look.make({ paddingBlock: 0 }));

// @ts-expect-error -- effect/ui/kit places and sizes a row inline
Part.override(Recipe.part(virtualList.item), s.pinned);

export const ok52 = Separator(h, { props: { orientation: "vertical" } });

// The fields: what each element's look owns, and what effect/ui/kit writes.

declare const comboboxParts: Component.Headless.Parts<typeof Combobox>;

declare const autocompleteParts: Component.Headless.Parts<typeof Autocomplete>;

// @ts-expect-error -- the number's shadow holds its focus ring
Part.override(numberField.number, s.glowing);

// @ts-expect-error -- the number's padding is the room its buttons leave
Part.override(numberField.number, s.flush);

// @ts-expect-error -- effect/ui/kit keeps a held press from selecting text, inline
Part.override(Recipe.part(numberField.stepper), s.unselectable);

// @ts-expect-error -- effect/ui/kit places the cursor that stands in for the pointer
Part.override(Recipe.part(numberField.scrubAreaCursor), s.fixed);

// @ts-expect-error -- the field's shadow holds its ring
Part.override(Recipe.part(combobox.inputGroup), s.glowing);

export const ok5 = ComboboxInputGroup(h, comboboxParts, {
  style: Part.override(Recipe.part(combobox.inputGroup), s.edged),
});

// @ts-expect-error -- the positioner's place is written inline
Part.override(Recipe.part(combobox.positioner), s.pinned);

// @ts-expect-error -- the popup scrolls
Part.override(Recipe.part(autocomplete.popup), s.scrolls);

// @ts-expect-error -- a display would show a closed popover
Part.override(Recipe.part(combobox.popup), s.shown);

// @ts-expect-error -- a slot's padding is none, so its character is in its middle
Part.override(Recipe.part(otpField.input), s.flush);

// @ts-expect-error -- the group reads `multiple`, which an Autocomplete's parts lack
export const f10 = ComboboxInputGroup(h, autocompleteParts);

// The overlays.

declare const alertDialogParts: AlertDialogParts;

declare const menu: MenuParts;

declare const tooltipParts: TooltipParts;

// @ts-expect-error -- the alert dialog's popup scrolls
Part.override(Recipe.part(alertDialog.popup), s.scrolls);

// @ts-expect-error -- an alert dialog takes a modal width, not a size
export const o2 = AlertDialogPopup(h, alertDialogParts, { width: "xl" });

// @ts-expect-error -- the sheet scrolls
Part.override(Recipe.part(drawer.popup), s.scrolls);

// @ts-expect-error -- the positioner's place is written inline
Part.override(Recipe.part(popover.positioner), s.pinned);

// @ts-expect-error -- the arrow's place along the edge is written inline
Part.override(Recipe.part(popover.arrowBlock), Look.make({ insetInlineStart: 0 }));

// @ts-expect-error -- a display would show a closed tooltip
Part.override(Recipe.part(tooltip.positioner), s.shown);

// @ts-expect-error -- the menu scrolls
Part.override(Recipe.part(menuLooks.popup), s.scrolls);

// @ts-expect-error -- an item names its value
export const o8 = MenuItem(h, menu, { label: "Rename" });

export const ok8 = MenuItem(h, menu, { value: "rename" }, { danger: true });

// @ts-expect-error -- an item's shadow holds its focus ring
Part.override(Recipe.part(menuLooks.item), s.glowing);

// @ts-expect-error -- a toast's shadow holds its focus ring
Part.override(Recipe.part(toast.root), s.glowing);

// @ts-expect-error -- a tooltip's parts have no transition status, so a Popover's popup takes none of them
export const o10 = PopoverPopup(h, tooltipParts);

// 15. A drawn element's class, its style and the states of its part are its recipe's: what the
// lint rule `effect-ui-class` reported on a drawn element is refused by its type.

const drawn = Button(h);

// @ts-expect-error -- this element's class and style are its recipe's
drawn.class("mine");

// @ts-expect-error -- as above, as an attribute
drawn.attr("class", "mine");

// @ts-expect-error -- as above, among others
drawn.attrs({ class: "mine", title: "Save" });

// @ts-expect-error -- an inline style is the recipe's too
drawn.attr("style", "color: red");

// @ts-expect-error -- a sealed element takes no forward hook
drawn.forward((node) => node);

// @ts-expect-error -- this attribute is a state of the element's part
ui.panel("a")?.attr("data-starting-style", "");

export const ok60 = drawn.attr("title", "Save").id("save").children("Save");

// A second look reaches no element: `Style.on` takes `h` and a tag, and makes the element.

// @ts-expect-error -- Style.on takes the view's h and a tag
Style.on(drawn, "button", s.red);

// 16. One option says what several elements share.

declare const avatar: AvatarParts;

// @ts-expect-error -- an avatar reads its group: `stacked` is the group's alone
AvatarRoot(h, avatar, { stacked: true });

export const ok61 = AvatarGroup(h, { stacked: true }).children(AvatarRoot(h, avatar));

// 17. A component of effect/ui/kit that takes an element is the button's `part`. Given a drawn
// button it returns its own type, on which a class type-checks again, with the requirement of
// the drawn element: no view provides it.

const detached = DialogTrigger(h, { element: Button(h), props: { open: false } });

// @ts-expect-error -- Type 'Drawn' is not assignable to type 'never'
export const o11: Html.Element<never, never, object, HTMLButtonElement, "button"> = detached;

// @ts-expect-error -- as above, with a class written to it
export const o12: Html.Element<never, never, object, HTMLButtonElement, "button"> =
  detached.class("mine");

export const ok62: Html.Element<never, never, Html.Events, HTMLButtonElement, "button"> = Button(
  h,
  {
    part: (element) => DialogTrigger(h, { element, props: { open: false } }),
  },
);

// A part that is generic in its element takes the drawn button, and what it returns is sealed.

declare const dialogParts: Component.Headless.Parts<typeof Dialog>;

// @ts-expect-error -- this element's class and style are its recipe's
dialogParts.trigger(Button(h)).class("mine");

// 18. A view that hands a popup's functions nothing but the parts they draw still compiles: whether
// the popup is open, and what opened it, are optional. Without them its trigger is not scrolled to.

declare const bare: {
  readonly menu: Pick<MenuParts, "positioner" | "popup" | "transitionStatus">;
  readonly select: Pick<SelectParts, "positioner" | "popup" | "transitionStatus" | "side">;
  readonly combobox: Pick<ComboboxParts, "positioner" | "popup" | "transitionStatus">;
  readonly autocomplete: Pick<AutocompleteParts, "positioner" | "popup" | "transitionStatus">;
  readonly popover: Pick<
    PopoverParts,
    "portal" | "positioner" | "popup" | "transitionStatus" | "instant"
  >;
  readonly picker: Pick<DatePickerParts, "positioner">;
  readonly card: Pick<
    PreviewCardParts,
    "portal" | "positioner" | "popup" | "transitionStatus" | "instant"
  >;
};

export const ok63 = [
  MenuPositioner(h, bare.menu),
  MenuContent(h, bare.menu),
  SelectPositioner(h, bare.select),
  SelectContent(h, bare.select),
  ComboboxPositioner(h, bare.combobox),
  ComboboxContent(h, bare.combobox),
  AutocompletePositioner(h, bare.autocomplete),
  AutocompleteContent(h, bare.autocomplete),
  PopoverPositioner(h, bare.popover),
  PopoverContent(h, bare.popover),
  DatePickerPositioner(h, bare.picker),
  PreviewCardPositioner(h, bare.card),
  PreviewCardContent(h, bare.card),
];

// @ts-expect-error -- a part the function draws is not
MenuContent(h, { positioner: bare.menu.positioner });
