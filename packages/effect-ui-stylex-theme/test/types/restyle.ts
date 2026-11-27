// Each themed component's `restyle`, held to what its module writes out by hand. Its layers are
// checked against the theme's look: a shorthand under a longhand the look sets on a part is
// rejected, where the longhand itself is taken. A headless component keeps @effect/ui-kit's call
// for an app's message and services, and a view function is @effect/ui-kit's own, marked as
// styled, so the core's `styled` rejects it. test/coverage.test.ts holds this file to the themed
// exports, and the line after each `@ts-expect-error` fails to compile once it stops being one.
import type { Same } from "./same.ts";
import type {
  Accordion as UiAccordion,
  AccordionItem as UiAccordionItem,
  AlertDialog as UiAlertDialog,
  Autocomplete as UiAutocomplete,
  Avatar as UiAvatar,
  Button as UiButton,
  Calendar as UiCalendar,
  Checkbox as UiCheckbox,
  CheckboxGroup as UiCheckboxGroup,
  Collapsible as UiCollapsible,
  Combobox as UiCombobox,
  ContextMenu as UiContextMenu,
  DateField as UiDateField,
  DatePicker as UiDatePicker,
  Dialog as UiDialog,
  DialogTrigger as UiDialogTrigger,
  Drawer as UiDrawer,
  DrawerProvider as UiDrawerProvider,
  Field as UiField,
  Fieldset as UiFieldset,
  FileDrop as UiFileDrop,
  Form as UiForm,
  Input as UiInput,
  Menu as UiMenu,
  MenuTrigger as UiMenuTrigger,
  Menubar as UiMenubar,
  Meter as UiMeter,
  NavigationMenu as UiNavigationMenu,
  NumberField as UiNumberField,
  OTPField as UiOTPField,
  Popover as UiPopover,
  PopoverTrigger as UiPopoverTrigger,
  PreviewCard as UiPreviewCard,
  PreviewCardTrigger as UiPreviewCardTrigger,
  Progress as UiProgress,
  RadioGroup as UiRadioGroup,
  RangeCalendar as UiRangeCalendar,
  ScrollArea as UiScrollArea,
  Select as UiSelect,
  Separator as UiSeparator,
  Slider as UiSlider,
  Switch as UiSwitch,
  Tabs as UiTabs,
  ToastProvider as UiToastProvider,
  Toggle as UiToggle,
  ToggleGroup as UiToggleGroup,
  Toolbar as UiToolbar,
  Tooltip as UiTooltip,
  VirtualList as UiVirtualList,
} from "@effect/ui-kit";
import type { Form } from "@kutur-kit/effect-ui-stylex-theme/form";

import {
  AlertDialogStyle,
  ButtonStyle,
  DialogStyle,
  InputStyle,
  MenuStyle,
  PopoverStyle,
  PreviewCardStyle,
  SeparatorStyle,
  SwitchStyle,
  ToggleStyle,
} from "@kutur-kit/effect-ui-stylex";
import { Accordion, AccordionItem } from "@kutur-kit/effect-ui-stylex-theme/accordion";
import { AlertDialog } from "@kutur-kit/effect-ui-stylex-theme/alert-dialog";
import { Autocomplete } from "@kutur-kit/effect-ui-stylex-theme/autocomplete";
import { Avatar } from "@kutur-kit/effect-ui-stylex-theme/avatar";
import { Button } from "@kutur-kit/effect-ui-stylex-theme/button";
import { Calendar } from "@kutur-kit/effect-ui-stylex-theme/calendar";
import { Checkbox } from "@kutur-kit/effect-ui-stylex-theme/checkbox";
import { CheckboxGroup } from "@kutur-kit/effect-ui-stylex-theme/checkbox-group";
import { Collapsible } from "@kutur-kit/effect-ui-stylex-theme/collapsible";
import { Combobox } from "@kutur-kit/effect-ui-stylex-theme/combobox";
import { DateField } from "@kutur-kit/effect-ui-stylex-theme/date-field";
import { DatePicker } from "@kutur-kit/effect-ui-stylex-theme/date-picker";
import { Dialog, DialogTrigger } from "@kutur-kit/effect-ui-stylex-theme/dialog";
import { Drawer, DrawerProvider } from "@kutur-kit/effect-ui-stylex-theme/drawer";
import { Field } from "@kutur-kit/effect-ui-stylex-theme/field";
import { Fieldset } from "@kutur-kit/effect-ui-stylex-theme/fieldset";
import { FileDrop } from "@kutur-kit/effect-ui-stylex-theme/file-drop";
import { Input } from "@kutur-kit/effect-ui-stylex-theme/input";
import { ContextMenu, Menu, MenuTrigger } from "@kutur-kit/effect-ui-stylex-theme/menu";
import { Menubar } from "@kutur-kit/effect-ui-stylex-theme/menubar";
import { Meter } from "@kutur-kit/effect-ui-stylex-theme/meter";
import { NavigationMenu } from "@kutur-kit/effect-ui-stylex-theme/navigation-menu";
import { NumberField } from "@kutur-kit/effect-ui-stylex-theme/number-field";
import { OTPField } from "@kutur-kit/effect-ui-stylex-theme/otp-field";
import { Popover, PopoverTrigger } from "@kutur-kit/effect-ui-stylex-theme/popover";
import { PreviewCard, PreviewCardTrigger } from "@kutur-kit/effect-ui-stylex-theme/preview-card";
import { Progress } from "@kutur-kit/effect-ui-stylex-theme/progress";
import { RadioGroup } from "@kutur-kit/effect-ui-stylex-theme/radio-group";
import { RangeCalendar } from "@kutur-kit/effect-ui-stylex-theme/range-calendar";
import { ScrollArea } from "@kutur-kit/effect-ui-stylex-theme/scroll-area";
import { Select } from "@kutur-kit/effect-ui-stylex-theme/select";
import { Separator } from "@kutur-kit/effect-ui-stylex-theme/separator";
import { Slider } from "@kutur-kit/effect-ui-stylex-theme/slider";
import { Switch } from "@kutur-kit/effect-ui-stylex-theme/switch";
import { Tabs } from "@kutur-kit/effect-ui-stylex-theme/tabs";
import { ToastProvider } from "@kutur-kit/effect-ui-stylex-theme/toast";
import { Toggle } from "@kutur-kit/effect-ui-stylex-theme/toggle";
import { ToggleGroup } from "@kutur-kit/effect-ui-stylex-theme/toggle-group";
import { Toolbar } from "@kutur-kit/effect-ui-stylex-theme/toolbar";
import { Tooltip } from "@kutur-kit/effect-ui-stylex-theme/tooltip";
import { VirtualList } from "@kutur-kit/effect-ui-stylex-theme/virtual-list";
import * as stylex from "@stylexjs/stylex";

// Each shorthand a case below is rejected for, then a longhand under each.
const styles = stylex.create({
  borderWidth: { borderWidth: 0 },
  padding: { padding: 0 },
  flex: { flex: "none" },
  gap: { gap: 0 },
  font: { font: "inherit" },
  margin: { margin: 0 },
  flexFlow: { flexFlow: "row" },
  outline: { outline: "none" },
  inset: { inset: 0 },
  borderBlockEndWidth: { borderBlockEndWidth: 0 },
  paddingBlock: { paddingBlock: 0 },
  flexShrink: { flexShrink: 0 },
  rowGap: { rowGap: 0 },
  fontSize: { fontSize: "inherit" },
  marginBlock: { marginBlock: 0 },
  flexDirection: { flexDirection: "row" },
  columnGap: { columnGap: 0 },
  paddingInline: { paddingInline: 0 },
  outlineColor: { outlineColor: "currentColor" },
  insetBlockEnd: { insetBlockEnd: 0 },
});

// Accordion
export const accordionArguments: Same<
  Parameters<typeof Accordion<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiAccordion<"Message", "ViewService", "FlowService">>
> = true;

export const accordionResult: Same<
  ReturnType<typeof Accordion<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiAccordion<"Message", "ViewService", "FlowService">>
> = true;

export const accordionLonghand = Accordion.restyle({ item: styles.borderBlockEndWidth });

// @ts-expect-error -- the theme sets borderBlockEndWidth on `item`.
export const accordionShorthand = Accordion.restyle({ item: styles.borderWidth });

// AccordionItem
export const accordionItemArguments: Same<
  Parameters<typeof AccordionItem<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiAccordionItem<"Message", "ViewService", "FlowService">>
> = true;

export const accordionItemResult: Same<
  ReturnType<typeof AccordionItem<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiAccordionItem<"Message", "ViewService", "FlowService">>
> = true;

export const accordionItemLonghand = AccordionItem.restyle({ item: styles.borderBlockEndWidth });

// @ts-expect-error -- the theme sets borderBlockEndWidth on `item`.
export const accordionItemShorthand = AccordionItem.restyle({ item: styles.borderWidth });

// AlertDialog
export const alertDialogCall: typeof UiAlertDialog = AlertDialog;

// @ts-expect-error -- the themed AlertDialog is already styled.
export const alertDialogTwice = AlertDialogStyle.styled(AlertDialog);

export const alertDialogLonghand = AlertDialog.restyle({ trigger: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock and paddingInline on `trigger`.
export const alertDialogShorthand = AlertDialog.restyle({ trigger: styles.padding });

// Autocomplete
export const autocompleteArguments: Same<
  Parameters<typeof Autocomplete<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiAutocomplete<"Message", "ViewService", "FlowService">>
> = true;

export const autocompleteResult: Same<
  ReturnType<typeof Autocomplete<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiAutocomplete<"Message", "ViewService", "FlowService">>
> = true;

export const autocompleteLonghand = Autocomplete.restyle({ input: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock, paddingInline and paddingInlineEnd on `input`.
export const autocompleteShorthand = Autocomplete.restyle({ input: styles.padding });

// Avatar
export const avatarArguments: Same<
  Parameters<typeof Avatar<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiAvatar<"Message", "ViewService", "FlowService">>
> = true;

export const avatarResult: Same<
  ReturnType<typeof Avatar<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiAvatar<"Message", "ViewService", "FlowService">>
> = true;

export const avatarLonghand = Avatar.restyle({ root: styles.flexShrink });

// @ts-expect-error -- the theme sets flexShrink on `root`.
export const avatarShorthand = Avatar.restyle({ root: styles.flex });

// Button
export const buttonCall: typeof UiButton = Button;

// @ts-expect-error -- the themed Button is already styled.
export const buttonTwice = ButtonStyle.styled(Button);

export const buttonLonghand = Button.restyle({ root: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock and paddingInline on `root`.
export const buttonShorthand = Button.restyle({ root: styles.padding });

// Calendar
export const calendarArguments: Same<
  Parameters<typeof Calendar<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiCalendar<"Message", "ViewService", "FlowService">>
> = true;

export const calendarResult: Same<
  ReturnType<typeof Calendar<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiCalendar<"Message", "ViewService", "FlowService">>
> = true;

export const calendarLonghand = Calendar.restyle({ root: styles.rowGap });

// @ts-expect-error -- the theme sets rowGap on `root`.
export const calendarShorthand = Calendar.restyle({ root: styles.gap });

// CheckboxGroup
export const checkboxGroupArguments: Same<
  Parameters<typeof CheckboxGroup<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiCheckboxGroup<"Message", "ViewService", "FlowService">>
> = true;

export const checkboxGroupResult: Same<
  ReturnType<typeof CheckboxGroup<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiCheckboxGroup<"Message", "ViewService", "FlowService">>
> = true;

export const checkboxGroupLonghand = CheckboxGroup.restyle({ root: styles.fontSize });

// @ts-expect-error -- the theme sets fontSize and lineHeight on `root`.
export const checkboxGroupShorthand = CheckboxGroup.restyle({ root: styles.font });

// Checkbox
export const checkboxArguments: Same<
  Parameters<typeof Checkbox<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiCheckbox<"Message", "ViewService", "FlowService">>
> = true;

export const checkboxResult: Same<
  ReturnType<typeof Checkbox<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiCheckbox<"Message", "ViewService", "FlowService">>
> = true;

export const checkboxLonghand = Checkbox.restyle({ root: styles.marginBlock });

// @ts-expect-error -- the theme sets marginBlock on `root`.
export const checkboxShorthand = Checkbox.restyle({ root: styles.margin });

// Collapsible
export const collapsibleArguments: Same<
  Parameters<typeof Collapsible<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiCollapsible<"Message", "ViewService", "FlowService">>
> = true;

export const collapsibleResult: Same<
  ReturnType<typeof Collapsible<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiCollapsible<"Message", "ViewService", "FlowService">>
> = true;

export const collapsibleLonghand = Collapsible.restyle({ trigger: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock, paddingInline and paddingInlineEnd on `trigger`.
export const collapsibleShorthand = Collapsible.restyle({ trigger: styles.padding });

// Combobox
export const comboboxArguments: Same<
  Parameters<typeof Combobox<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiCombobox<"Message", "ViewService", "FlowService">>
> = true;

export const comboboxResult: Same<
  ReturnType<typeof Combobox<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiCombobox<"Message", "ViewService", "FlowService">>
> = true;

export const comboboxLonghand = Combobox.restyle({ input: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock, paddingInline and paddingInlineEnd on `input`.
export const comboboxShorthand = Combobox.restyle({ input: styles.padding });

// DateField
export const dateFieldArguments: Same<
  Parameters<typeof DateField<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiDateField<"Message", "ViewService", "FlowService">>
> = true;

export const dateFieldResult: Same<
  ReturnType<typeof DateField<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiDateField<"Message", "ViewService", "FlowService">>
> = true;

export const dateFieldLonghand = DateField.restyle({ input: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock and paddingInline on `input`.
export const dateFieldShorthand = DateField.restyle({ input: styles.padding });

// DatePicker
export const datePickerArguments: Same<
  Parameters<typeof DatePicker<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiDatePicker<"Message", "ViewService", "FlowService">>
> = true;

export const datePickerResult: Same<
  ReturnType<typeof DatePicker<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiDatePicker<"Message", "ViewService", "FlowService">>
> = true;

export const datePickerLonghand = DatePicker.restyle({ input: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock and paddingInline on `input`.
export const datePickerShorthand = DatePicker.restyle({ input: styles.padding });

// Dialog
export const dialogArguments: Same<
  Parameters<typeof Dialog<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiDialog<"Message", "ViewService", "FlowService">>
> = true;

export const dialogResult: Same<
  ReturnType<typeof Dialog<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiDialog<"Message", "ViewService", "FlowService">>
> = true;

export const dialogLonghand = Dialog.restyle({ trigger: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock and paddingInline on `trigger`.
export const dialogShorthand = Dialog.restyle({ trigger: styles.padding });

// DialogTrigger
export const dialogTriggerCall: typeof UiDialogTrigger = DialogTrigger;

// @ts-expect-error -- the themed DialogTrigger is already styled.
export const dialogTriggerTwice = DialogStyle.styledTrigger(DialogTrigger);

export const dialogTriggerLonghand = DialogTrigger.restyle({ trigger: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock and paddingInline on `trigger`.
export const dialogTriggerShorthand = DialogTrigger.restyle({ trigger: styles.padding });

// Drawer
export const drawerArguments: Same<
  Parameters<typeof Drawer<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiDrawer<"Message", "ViewService", "FlowService">>
> = true;

export const drawerResult: Same<
  ReturnType<typeof Drawer<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiDrawer<"Message", "ViewService", "FlowService">>
> = true;

export const drawerLonghand = Drawer.restyle({ trigger: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock and paddingInline on `trigger`.
export const drawerShorthand = Drawer.restyle({ trigger: styles.padding });

// DrawerProvider
export const drawerProviderArguments: Same<
  Parameters<typeof DrawerProvider<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiDrawerProvider<"Message", "ViewService", "FlowService">>
> = true;

export const drawerProviderResult: Same<
  ReturnType<typeof DrawerProvider<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiDrawerProvider<"Message", "ViewService", "FlowService">>
> = true;

export const drawerProviderLonghand = DrawerProvider.restyle({ trigger: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock and paddingInline on `trigger`.
export const drawerProviderShorthand = DrawerProvider.restyle({ trigger: styles.padding });

// Field
export const fieldArguments: Same<
  Parameters<typeof Field<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiField<"Message", "ViewService", "FlowService">>
> = true;

export const fieldResult: Same<
  ReturnType<typeof Field<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiField<"Message", "ViewService", "FlowService">>
> = true;

export const fieldLonghand = Field.restyle({ label: styles.fontSize });

// @ts-expect-error -- the theme sets fontSize, fontWeight and lineHeight on `label`.
export const fieldShorthand = Field.restyle({ label: styles.font });

// Fieldset
export const fieldsetArguments: Same<
  Parameters<typeof Fieldset<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiFieldset<"Message", "ViewService", "FlowService">>
> = true;

export const fieldsetResult: Same<
  ReturnType<typeof Fieldset<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiFieldset<"Message", "ViewService", "FlowService">>
> = true;

export const fieldsetLonghand = Fieldset.restyle({ legend: styles.fontSize });

// @ts-expect-error -- the theme sets fontSize, fontWeight and lineHeight on `legend`.
export const fieldsetShorthand = Fieldset.restyle({ legend: styles.font });

// FileDrop
export const fileDropArguments: Same<
  Parameters<typeof FileDrop<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiFileDrop<"Message", "ViewService", "FlowService">>
> = true;

export const fileDropResult: Same<
  ReturnType<typeof FileDrop<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiFileDrop<"Message", "ViewService", "FlowService">>
> = true;

export const fileDropLonghand = FileDrop.restyle({ trigger: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock and paddingInline on `trigger`.
export const fileDropShorthand = FileDrop.restyle({ trigger: styles.padding });

// Form
export const formArguments: Same<
  Parameters<typeof Form<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiForm<"Message", "ViewService", "FlowService">>
> = true;

export const formResult: Same<
  ReturnType<typeof Form<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiForm<"Message", "ViewService", "FlowService">>
> = true;

// The theme sets nothing on a form, so its look leaves no layer to reject.

// Input
export const inputCall: typeof UiInput = Input;

// @ts-expect-error -- the themed Input is already styled.
export const inputTwice = InputStyle.styled(Input);

export const inputLonghand = Input.restyle({ root: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock and paddingInline on `root`.
export const inputShorthand = Input.restyle({ root: styles.padding });

// Menu
export const menuArguments: Same<
  Parameters<typeof Menu<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiMenu<"Message", "ViewService", "FlowService">>
> = true;

export const menuResult: Same<
  ReturnType<typeof Menu<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiMenu<"Message", "ViewService", "FlowService">>
> = true;

export const menuLonghand = Menu.restyle({ trigger: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock and paddingInline on `trigger`.
export const menuShorthand = Menu.restyle({ trigger: styles.padding });

// MenuTrigger
export const menuTriggerCall: typeof UiMenuTrigger = MenuTrigger;

// @ts-expect-error -- the themed MenuTrigger is already styled.
export const menuTriggerTwice = MenuStyle.styledTrigger(MenuTrigger);

export const menuTriggerLonghand = MenuTrigger.restyle({ trigger: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock and paddingInline on `trigger`.
export const menuTriggerShorthand = MenuTrigger.restyle({ trigger: styles.padding });

// ContextMenu
export const contextMenuCall: typeof UiContextMenu = ContextMenu;

// @ts-expect-error -- the themed ContextMenu is already styled.
export const contextMenuTwice = MenuStyle.styledContext(ContextMenu);

export const contextMenuLonghand = ContextMenu.restyle({ trigger: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock and paddingInline on `trigger`.
export const contextMenuShorthand = ContextMenu.restyle({ trigger: styles.padding });

// Menubar
export const menubarArguments: Same<
  Parameters<typeof Menubar<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiMenubar<"Message", "ViewService", "FlowService">>
> = true;

export const menubarResult: Same<
  ReturnType<typeof Menubar<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiMenubar<"Message", "ViewService", "FlowService">>
> = true;

export const menubarLonghand = Menubar.restyle({ root: styles.flexDirection });

// @ts-expect-error -- the theme sets flexDirection and flexWrap on `root`.
export const menubarShorthand = Menubar.restyle({ root: styles.flexFlow });

// Meter
export const meterArguments: Same<
  Parameters<typeof Meter<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiMeter<"Message", "ViewService", "FlowService">>
> = true;

export const meterResult: Same<
  ReturnType<typeof Meter<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiMeter<"Message", "ViewService", "FlowService">>
> = true;

export const meterLonghand = Meter.restyle({ root: styles.columnGap });

// @ts-expect-error -- the theme sets columnGap and rowGap on `root`.
export const meterShorthand = Meter.restyle({ root: styles.gap });

// NavigationMenu
export const navigationMenuArguments: Same<
  Parameters<typeof NavigationMenu<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiNavigationMenu<"Message", "ViewService", "FlowService">>
> = true;

export const navigationMenuResult: Same<
  ReturnType<typeof NavigationMenu<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiNavigationMenu<"Message", "ViewService", "FlowService">>
> = true;

export const navigationMenuLonghand = NavigationMenu.restyle({ link: styles.paddingInline });

// @ts-expect-error -- the theme sets paddingInline on `link`.
export const navigationMenuShorthand = NavigationMenu.restyle({ link: styles.padding });

// NumberField
export const numberFieldArguments: Same<
  Parameters<typeof NumberField<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiNumberField<"Message", "ViewService", "FlowService">>
> = true;

export const numberFieldResult: Same<
  ReturnType<typeof NumberField<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiNumberField<"Message", "ViewService", "FlowService">>
> = true;

export const numberFieldLonghand = NumberField.restyle({ input: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock and paddingInline on `input`.
export const numberFieldShorthand = NumberField.restyle({ input: styles.padding });

// OTPField
export const otpFieldArguments: Same<
  Parameters<typeof OTPField<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiOTPField<"Message", "ViewService", "FlowService">>
> = true;

export const otpFieldResult: Same<
  ReturnType<typeof OTPField<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiOTPField<"Message", "ViewService", "FlowService">>
> = true;

export const otpFieldLonghand = OTPField.restyle({ input: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock and paddingInline on `input`.
export const otpFieldShorthand = OTPField.restyle({ input: styles.padding });

// Popover
export const popoverArguments: Same<
  Parameters<typeof Popover<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiPopover<"Message", "ViewService", "FlowService">>
> = true;

export const popoverResult: Same<
  ReturnType<typeof Popover<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiPopover<"Message", "ViewService", "FlowService">>
> = true;

export const popoverLonghand = Popover.restyle({ trigger: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock and paddingInline on `trigger`.
export const popoverShorthand = Popover.restyle({ trigger: styles.padding });

// PopoverTrigger
export const popoverTriggerCall: typeof UiPopoverTrigger = PopoverTrigger;

// @ts-expect-error -- the themed PopoverTrigger is already styled.
export const popoverTriggerTwice = PopoverStyle.styledTrigger(PopoverTrigger);

export const popoverTriggerLonghand = PopoverTrigger.restyle({ trigger: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock and paddingInline on `trigger`.
export const popoverTriggerShorthand = PopoverTrigger.restyle({ trigger: styles.padding });

// PreviewCard
export const previewCardArguments: Same<
  Parameters<typeof PreviewCard<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiPreviewCard<"Message", "ViewService", "FlowService">>
> = true;

export const previewCardResult: Same<
  ReturnType<typeof PreviewCard<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiPreviewCard<"Message", "ViewService", "FlowService">>
> = true;

export const previewCardLonghand = PreviewCard.restyle({ trigger: styles.outlineColor });

// @ts-expect-error -- the theme sets outlineColor, outlineOffset, outlineStyle and outlineWidth on `trigger`.
export const previewCardShorthand = PreviewCard.restyle({ trigger: styles.outline });

// PreviewCardTrigger
export const previewCardTriggerCall: typeof UiPreviewCardTrigger = PreviewCardTrigger;

// @ts-expect-error -- the themed PreviewCardTrigger is already styled.
export const previewCardTriggerTwice = PreviewCardStyle.styledTrigger(PreviewCardTrigger);

export const previewCardTriggerLonghand = PreviewCardTrigger.restyle({
  trigger: styles.outlineColor,
});

// @ts-expect-error -- the theme sets outlineColor, outlineOffset, outlineStyle and outlineWidth on `trigger`.
export const previewCardTriggerShorthand = PreviewCardTrigger.restyle({ trigger: styles.outline });

// Progress
export const progressArguments: Same<
  Parameters<typeof Progress<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiProgress<"Message", "ViewService", "FlowService">>
> = true;

export const progressResult: Same<
  ReturnType<typeof Progress<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiProgress<"Message", "ViewService", "FlowService">>
> = true;

export const progressLonghand = Progress.restyle({ root: styles.columnGap });

// @ts-expect-error -- the theme sets columnGap and rowGap on `root`.
export const progressShorthand = Progress.restyle({ root: styles.gap });

// RadioGroup
export const radioGroupArguments: Same<
  Parameters<typeof RadioGroup<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiRadioGroup<"Message", "ViewService", "FlowService">>
> = true;

export const radioGroupResult: Same<
  ReturnType<typeof RadioGroup<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiRadioGroup<"Message", "ViewService", "FlowService">>
> = true;

export const radioGroupLonghand = RadioGroup.restyle({ radio: styles.marginBlock });

// @ts-expect-error -- the theme sets marginBlock on `radio`.
export const radioGroupShorthand = RadioGroup.restyle({ radio: styles.margin });

// RangeCalendar
export const rangeCalendarArguments: Same<
  Parameters<typeof RangeCalendar<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiRangeCalendar<"Message", "ViewService", "FlowService">>
> = true;

export const rangeCalendarResult: Same<
  ReturnType<typeof RangeCalendar<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiRangeCalendar<"Message", "ViewService", "FlowService">>
> = true;

export const rangeCalendarLonghand = RangeCalendar.restyle({ root: styles.rowGap });

// @ts-expect-error -- the theme sets rowGap on `root`.
export const rangeCalendarShorthand = RangeCalendar.restyle({ root: styles.gap });

// ScrollArea
export const scrollAreaArguments: Same<
  Parameters<typeof ScrollArea<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiScrollArea<"Message", "ViewService", "FlowService">>
> = true;

export const scrollAreaResult: Same<
  ReturnType<typeof ScrollArea<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiScrollArea<"Message", "ViewService", "FlowService">>
> = true;

export const scrollAreaLonghand = ScrollArea.restyle({ viewport: styles.outlineColor });

// @ts-expect-error -- the theme sets outlineColor, outlineOffset, outlineStyle and outlineWidth on `viewport`.
export const scrollAreaShorthand = ScrollArea.restyle({ viewport: styles.outline });

// Select
export const selectArguments: Same<
  Parameters<typeof Select<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiSelect<"Message", "ViewService", "FlowService">>
> = true;

export const selectResult: Same<
  ReturnType<typeof Select<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiSelect<"Message", "ViewService", "FlowService">>
> = true;

export const selectLonghand = Select.restyle({ trigger: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock, paddingInline and paddingInlineEnd on `trigger`.
export const selectShorthand = Select.restyle({ trigger: styles.padding });

// Separator
export const separatorCall: typeof UiSeparator = Separator;

// @ts-expect-error -- the themed Separator is already styled.
export const separatorTwice = SeparatorStyle.styled(Separator);

export const separatorLonghand = Separator.restyle({ root: styles.flexShrink });

// @ts-expect-error -- the theme sets flexShrink on `root`.
export const separatorShorthand = Separator.restyle({ root: styles.flex });

// Slider
export const sliderArguments: Same<
  Parameters<typeof Slider<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiSlider<"Message", "ViewService", "FlowService">>
> = true;

export const sliderResult: Same<
  ReturnType<typeof Slider<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiSlider<"Message", "ViewService", "FlowService">>
> = true;

export const sliderLonghand = Slider.restyle({ control: styles.marginBlock });

// @ts-expect-error -- the theme sets marginBlock and marginInline on `control`.
export const sliderShorthand = Slider.restyle({ control: styles.margin });

// Switch
export const switchCall: typeof UiSwitch = Switch;

// @ts-expect-error -- the themed Switch is already styled.
export const switchTwice = SwitchStyle.styled(Switch);

export const switchLonghand = Switch.restyle({ root: styles.marginBlock });

// @ts-expect-error -- the theme sets marginBlock on `root`.
export const switchShorthand = Switch.restyle({ root: styles.margin });

// Tabs
export const tabsArguments: Same<
  Parameters<typeof Tabs<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiTabs<"Message", "ViewService", "FlowService">>
> = true;

export const tabsResult: Same<
  ReturnType<typeof Tabs<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiTabs<"Message", "ViewService", "FlowService">>
> = true;

export const tabsLonghand = Tabs.restyle({ list: styles.borderBlockEndWidth });

// @ts-expect-error -- the theme sets borderBlockEndWidth and borderInlineEndWidth on `list`.
export const tabsShorthand = Tabs.restyle({ list: styles.borderWidth });

// ToastProvider
export const toastProviderArguments: Same<
  Parameters<typeof ToastProvider<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiToastProvider<"Message", "ViewService", "FlowService">>
> = true;

export const toastProviderResult: Same<
  ReturnType<typeof ToastProvider<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiToastProvider<"Message", "ViewService", "FlowService">>
> = true;

export const toastProviderLonghand = ToastProvider.restyle({ viewport: styles.insetBlockEnd });

// @ts-expect-error -- the theme sets insetBlockEnd, insetBlockStart, insetInlineEnd and insetInlineStart on `viewport`.
export const toastProviderShorthand = ToastProvider.restyle({ viewport: styles.inset });

// ToggleGroup
export const toggleGroupArguments: Same<
  Parameters<typeof ToggleGroup<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiToggleGroup<"Message", "ViewService", "FlowService">>
> = true;

export const toggleGroupResult: Same<
  ReturnType<typeof ToggleGroup<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiToggleGroup<"Message", "ViewService", "FlowService">>
> = true;

export const toggleGroupLonghand = ToggleGroup.restyle({ item: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock and paddingInline on `item`.
export const toggleGroupShorthand = ToggleGroup.restyle({ item: styles.padding });

// Toggle
export const toggleCall: typeof UiToggle = Toggle;

// @ts-expect-error -- the themed Toggle is already styled.
export const toggleTwice = ToggleStyle.styled(Toggle);

export const toggleLonghand = Toggle.restyle({ root: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock and paddingInline on `root`.
export const toggleShorthand = Toggle.restyle({ root: styles.padding });

// Toolbar
export const toolbarArguments: Same<
  Parameters<typeof Toolbar<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiToolbar<"Message", "ViewService", "FlowService">>
> = true;

export const toolbarResult: Same<
  ReturnType<typeof Toolbar<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiToolbar<"Message", "ViewService", "FlowService">>
> = true;

export const toolbarLonghand = Toolbar.restyle({ link: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock and paddingInline on `link`.
export const toolbarShorthand = Toolbar.restyle({ link: styles.padding });

// Tooltip
export const tooltipArguments: Same<
  Parameters<typeof Tooltip<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiTooltip<"Message", "ViewService", "FlowService">>
> = true;

export const tooltipResult: Same<
  ReturnType<typeof Tooltip<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiTooltip<"Message", "ViewService", "FlowService">>
> = true;

export const tooltipLonghand = Tooltip.restyle({ popup: styles.paddingBlock });

// @ts-expect-error -- the theme sets paddingBlock and paddingInline on `popup`.
export const tooltipShorthand = Tooltip.restyle({ popup: styles.padding });

// VirtualList
export const virtualListArguments: Same<
  Parameters<typeof VirtualList<"Message", "ViewService", "FlowService">>,
  Parameters<typeof UiVirtualList<"Message", "ViewService", "FlowService">>
> = true;

export const virtualListResult: Same<
  ReturnType<typeof VirtualList<"Message", "ViewService", "FlowService">>,
  ReturnType<typeof UiVirtualList<"Message", "ViewService", "FlowService">>
> = true;

export const virtualListLonghand = VirtualList.restyle({ viewport: styles.outlineColor });

// @ts-expect-error -- the theme sets outlineColor, outlineOffset, outlineStyle and outlineWidth on `viewport`.
export const virtualListShorthand = VirtualList.restyle({ viewport: styles.outline });
