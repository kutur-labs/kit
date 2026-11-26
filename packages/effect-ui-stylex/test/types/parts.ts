// The parts each namespace's `Styles` covers are the parts @effect/ui-kit gives a view, and the
// parts its entry in `Owns` names are parts of its `Styles`: each line compiles only while they
// are. A part @effect/ui-kit adds would otherwise pass through unstyled, and a part `Owns` names
// that `Styles` lacks would own properties on nothing, with nothing to say so. Add the new part to
// `Styles` and its slot to `styled`, or list it here as passed through.
import type { Join } from "../../src/internal/join.ts";
import type { Leaves, Owns } from "../../src/internal/owned.ts";
import type { Component } from "@effect/ui";
import type {
  Accordion,
  AccordionItem,
  AlertDialogParts,
  Autocomplete,
  Avatar,
  Calendar,
  Checkbox,
  CheckboxGroup,
  Collapsible,
  Combobox,
  ContextMenuParts,
  DateField,
  DatePicker,
  Dialog,
  Drawer,
  DrawerProvider,
  Field,
  Fieldset,
  FileDrop,
  Form,
  Menu,
  Menubar,
  Meter,
  NavigationMenu,
  NumberField,
  OTPField,
  Popover,
  PreviewCard,
  Progress,
  RadioGroup,
  RangeCalendar,
  ScrollArea,
  Select,
  Slider,
  SwitchParts,
  Tabs,
  ToastProvider,
  ToggleGroup,
  Toolbar,
  Tooltip,
  VirtualList,
} from "@effect/ui-kit";
import type {
  AccordionStyle,
  AlertDialogStyle,
  AutocompleteStyle,
  AvatarStyle,
  ButtonStyle,
  CalendarStyle,
  CheckboxGroupStyle,
  CheckboxStyle,
  CollapsibleStyle,
  ComboboxStyle,
  DateFieldStyle,
  DatePickerStyle,
  DialogStyle,
  DrawerStyle,
  FieldStyle,
  FieldsetStyle,
  FileDropStyle,
  FormStyle,
  InputStyle,
  MenuStyle,
  MenubarStyle,
  MeterStyle,
  NavigationMenuStyle,
  NumberFieldStyle,
  OTPFieldStyle,
  PopoverStyle,
  PreviewCardStyle,
  ProgressStyle,
  RadioGroupStyle,
  RangeCalendarStyle,
  ScrollAreaStyle,
  SelectStyle,
  SeparatorStyle,
  SliderStyle,
  SwitchStyle,
  TabsStyle,
  ToastStyle,
  ToggleGroupStyle,
  ToggleStyle,
  ToolbarStyle,
  TooltipStyle,
  VirtualListStyle,
} from "@kutur-kit/effect-ui-stylex";

// The parts of a parts object: its functions, without the plain values of its state.
type PartsOf<Parts> = {
  [Name in keyof Parts & string]: Parts[Name] extends (
    ...args: ReadonlyArray<never>
  ) => object | undefined
    ? Name
    : never;
}[keyof Parts & string];

// The parts the component's entries in `Owns` and `Leaves` name.
type Named<Name extends keyof Owns> =
  | keyof Owns[Name]
  | (Name extends keyof Leaves ? keyof Leaves[Name] : never);

// `true` while every part the component's entries in `Owns` and `Leaves` name is a key of
// `Styles`. A view function that returns its element has no parts object, so this is its whole
// check.
type OwnsOnly<Name extends keyof Owns, Styles> = [Exclude<Named<Name>, keyof Styles>] extends [
  never,
]
  ? true
  : `Owns.${Name} or Leaves.${Name} names ${Join<Exclude<Named<Name>, keyof Styles> & string, " and ">}, which Styles does not have.`;

// `true` while `Parts` has exactly the parts `Styles` names and the ones passed through unstyled.
// `SecondBuilders` names the keys of `Styles` that are no part: each styles the second builder of
// a part that takes two, such as the `<input>` inside a Slider's thumb.
type Covers<
  Name extends keyof Owns,
  Parts,
  Styles,
  PassedThrough extends string = never,
  SecondBuilders extends keyof Styles & string = never,
> = [Exclude<PartsOf<Parts>, keyof Styles | PassedThrough>] extends [never]
  ? [Exclude<keyof Styles & string, PartsOf<Parts> | SecondBuilders>] extends [never]
    ? OwnsOnly<Name, Styles>
    : `Styles names ${Join<Exclude<keyof Styles & string, PartsOf<Parts> | SecondBuilders>, " and ">}, which @effect/ui-kit no longer has. A key for a part's second builder goes in SecondBuilders.`
  : `@effect/ui-kit added ${Join<Exclude<PartsOf<Parts>, keyof Styles | PassedThrough>, " and ">}, which Styles does not cover.`;

// The checks themselves, on stand-ins.

// A part that takes two builders has a `Styles` key for each, and the second is no part.
type TwoBuilders = Readonly<{
  thumb: (options: Readonly<{ element: object; input: object }>) => object;
}>;

type TwoBuilderStyles = Readonly<{ thumb?: object; input?: object }>;

export const secondBuilder: Covers<"Button", TwoBuilders, TwoBuilderStyles, never, "input"> = true;

// A namespace that styles two components has one `Styles` for both, and its line here checks the
// parts of both at once. Where both have a part of one name, `Styles` names the second
// component's after the component, and `Renamed` says so: AccordionItem's `root` is `item`.
type Renamed<Parts, Names extends Readonly<Record<string, string>>> = {
  [Part in keyof Parts as Part extends keyof Names ? Names[Part] : Part]: Parts[Part];
};

type TwoComponents = Component.Headless.Parts<typeof Accordion> &
  Renamed<Component.Headless.Parts<typeof AccordionItem>, Readonly<{ root: "item" }>>;

type TwoComponentStyles = Readonly<{
  root?: object;
  item?: object;
  header?: object;
  trigger?: object;
  panel?: object;
}>;

export const secondComponent: Covers<"Button", TwoComponents, TwoComponentStyles> = true;

// One line per namespace, by component.

// AccordionStyle itself: `styled` takes Accordion and `styledItem` AccordionItem.
export const accordion: Covers<"Accordion", TwoComponents, AccordionStyle.Styles> = true;

// An AlertDialog's view gets a Dialog's parts, and AlertDialogStyle styles them as DialogStyle
// does.
export const alertDialog: Covers<
  "AlertDialog",
  AlertDialogParts,
  AlertDialogStyle.Styles,
  "initialFocus" | "finalFocus"
> = true;

export const autocomplete: Covers<
  "Autocomplete",
  Component.Headless.Parts<typeof Autocomplete>,
  AutocompleteStyle.Styles
> = true;

export const avatar: Covers<
  "Avatar",
  Component.Headless.Parts<typeof Avatar>,
  AvatarStyle.Styles
> = true;

export const button: OwnsOnly<"Button", ButtonStyle.Styles> = true;

export const calendar: Covers<
  "Calendar",
  Component.Headless.Parts<typeof Calendar>,
  CalendarStyle.Styles
> = true;

export const checkbox: Covers<
  "Checkbox",
  Component.Headless.Parts<typeof Checkbox>,
  CheckboxStyle.Styles
> = true;

export const checkboxGroup: Covers<
  "CheckboxGroup",
  Component.Headless.Parts<typeof CheckboxGroup>,
  CheckboxGroupStyle.Styles
> = true;

export const collapsible: Covers<
  "Collapsible",
  Component.Headless.Parts<typeof Collapsible>,
  CollapsibleStyle.Styles
> = true;

// finalFocus marks an element of the app's or another part's.
export const combobox: Covers<
  "Combobox",
  Component.Headless.Parts<typeof Combobox>,
  ComboboxStyle.Styles,
  "finalFocus"
> = true;

export const dateField: Covers<
  "DateField",
  Component.Headless.Parts<typeof DateField>,
  DateFieldStyle.Styles
> = true;

// @effect/ui-kit gives a view the calendar's parts beside the picker's own, and DatePickerStyle
// groups their styles under `calendar`, with a message on each of their names beside it.
export const datePicker: Covers<
  "DatePicker",
  Component.Headless.Parts<typeof DatePicker>,
  Omit<DatePickerStyle.Styles, "calendar" | keyof CalendarStyle.Styles> &
    NonNullable<DatePickerStyle.Styles["calendar"]>
> = true;

// initialFocus and finalFocus mark an element of the app's or another part's, which that part's
// styles reach.
export const dialog: Covers<
  "Dialog",
  Component.Headless.Parts<typeof Dialog>,
  DialogStyle.Styles,
  "initialFocus" | "finalFocus"
> = true;

// DrawerStyle styles a Drawer with `styled` and a DrawerProvider with `styledProvider`, from one
// `Styles`. The two share no part's name, and the focus parts are a Dialog's.
export const drawer: Covers<
  "Drawer",
  Component.Headless.Parts<typeof Drawer> & Component.Headless.Parts<typeof DrawerProvider>,
  DrawerStyle.Styles,
  "initialFocus" | "finalFocus"
> = true;

export const field: Covers<
  "Field",
  Component.Headless.Parts<typeof Field>,
  FieldStyle.Styles
> = true;

export const fieldset: Covers<
  "Fieldset",
  Component.Headless.Parts<typeof Fieldset>,
  FieldsetStyle.Styles
> = true;

export const fileDrop: Covers<
  "FileDrop",
  Component.Headless.Parts<typeof FileDrop>,
  FileDropStyle.Styles
> = true;

export const form: Covers<"Form", Component.Headless.Parts<typeof Form>, FormStyle.Styles> = true;

export const input: OwnsOnly<"Input", InputStyle.Styles> = true;

// A ContextMenu has a subset of Menu's parts and, as its `trigger`, Menu's `contextTrigger`, which
// is the key `MenuStyle.styledContext` reads for it. finalFocus marks an element of the app's.
export const menu: Covers<
  "Menu",
  Component.Headless.Parts<typeof Menu> &
    Renamed<ContextMenuParts, Readonly<{ trigger: "contextTrigger" }>>,
  MenuStyle.Styles,
  "finalFocus"
> = true;

export const menubar: Covers<
  "Menubar",
  Component.Headless.Parts<typeof Menubar>,
  MenubarStyle.Styles
> = true;

export const meter: Covers<
  "Meter",
  Component.Headless.Parts<typeof Meter>,
  MeterStyle.Styles
> = true;

export const navigationMenu: Covers<
  "NavigationMenu",
  Component.Headless.Parts<typeof NavigationMenu>,
  NavigationMenuStyle.Styles
> = true;

export const numberField: Covers<
  "NumberField",
  Component.Headless.Parts<typeof NumberField>,
  NumberFieldStyle.Styles
> = true;

export const otpField: Covers<
  "OTPField",
  Component.Headless.Parts<typeof OTPField>,
  OTPFieldStyle.Styles
> = true;

// As Dialog's: the two focus parts mark an element another part or the app styles.
export const popover: Covers<
  "Popover",
  Component.Headless.Parts<typeof Popover>,
  PopoverStyle.Styles,
  "initialFocus" | "finalFocus"
> = true;

// The portal is an empty box, as Dialog's is.
export const previewCard: Covers<
  "PreviewCard",
  Component.Headless.Parts<typeof PreviewCard>,
  PreviewCardStyle.Styles
> = true;

export const progress: Covers<
  "Progress",
  Component.Headless.Parts<typeof Progress>,
  ProgressStyle.Styles
> = true;

export const radioGroup: Covers<
  "RadioGroup",
  Component.Headless.Parts<typeof RadioGroup>,
  RadioGroupStyle.Styles
> = true;

export const rangeCalendar: Covers<
  "RangeCalendar",
  Component.Headless.Parts<typeof RangeCalendar>,
  RangeCalendarStyle.Styles
> = true;

// `thumb` is no part: it styles the second builder of `scrollbar`.
export const scrollArea: Covers<
  "ScrollArea",
  Component.Headless.Parts<typeof ScrollArea>,
  ScrollAreaStyle.Styles,
  never,
  "thumb"
> = true;

// finalFocus marks an element the app styles.
export const select: Covers<
  "Select",
  Component.Headless.Parts<typeof Select>,
  SelectStyle.Styles,
  "finalFocus"
> = true;

export const separator: OwnsOnly<"Separator", SeparatorStyle.Styles> = true;

// `input` is no part: it names the second builder of `thumb`, which takes no styles.
export const slider: Covers<
  "Slider",
  Component.Headless.Parts<typeof Slider>,
  SliderStyle.Styles,
  never,
  "input"
> = true;

export const switchParts: Covers<"Switch", SwitchParts<never>, SwitchStyle.Styles> = true;

export const tabs: Covers<"Tabs", Component.Headless.Parts<typeof Tabs>, TabsStyle.Styles> = true;

export const toast: Covers<
  "Toast",
  Component.Headless.Parts<typeof ToastProvider>,
  ToastStyle.Styles
> = true;

export const toggle: OwnsOnly<"Toggle", ToggleStyle.Styles> = true;

export const toggleGroup: Covers<
  "ToggleGroup",
  Component.Headless.Parts<typeof ToggleGroup>,
  ToggleGroupStyle.Styles
> = true;

export const toolbar: Covers<
  "Toolbar",
  Component.Headless.Parts<typeof Toolbar>,
  ToolbarStyle.Styles
> = true;

export const tooltip: Covers<
  "Tooltip",
  Component.Headless.Parts<typeof Tooltip>,
  TooltipStyle.Styles
> = true;

export const virtualList: Covers<
  "VirtualList",
  Component.Headless.Parts<typeof VirtualList>,
  VirtualListStyle.Styles
> = true;

// Every component in `Owns` has its line above: a namespace added without one fails here.
type Every = { readonly [Name in keyof Owns]: true };

export const every = {
  Accordion: accordion,
  AlertDialog: alertDialog,
  Autocomplete: autocomplete,
  Avatar: avatar,
  Button: button,
  Calendar: calendar,
  Checkbox: checkbox,
  CheckboxGroup: checkboxGroup,
  Collapsible: collapsible,
  Combobox: combobox,
  DateField: dateField,
  DatePicker: datePicker,
  Dialog: dialog,
  Drawer: drawer,
  Field: field,
  Fieldset: fieldset,
  FileDrop: fileDrop,
  Form: form,
  Input: input,
  Menu: menu,
  Menubar: menubar,
  Meter: meter,
  NavigationMenu: navigationMenu,
  NumberField: numberField,
  OTPField: otpField,
  Popover: popover,
  PreviewCard: previewCard,
  Progress: progress,
  RadioGroup: radioGroup,
  RangeCalendar: rangeCalendar,
  ScrollArea: scrollArea,
  Select: select,
  Separator: separator,
  Slider: slider,
  Switch: switchParts,
  Tabs: tabs,
  Toast: toast,
  Toggle: toggle,
  ToggleGroup: toggleGroup,
  Toolbar: toolbar,
  Tooltip: tooltip,
  VirtualList: virtualList,
} satisfies Every;
