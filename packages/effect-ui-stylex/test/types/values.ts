// The values each enumerated State field holds are the ones @effect/ui-kit types the attribute
// with: each line compiles only while they are. The fields take their types from the lists this
// package reads the attributes with, so a value @effect/ui-kit adds would read as the default.
// Add it to the module's list.
import type {
  AccordionOrientation,
  AutocompleteProps,
  AutocompleteTransitionStatus,
  CollapsibleTransitionStatus,
  ComboboxProps,
  ComboboxTransitionStatus,
  DatePickerProps,
  DialogTransitionStatus,
  DrawerSwipeDirection,
  MenuInstant,
  MenuProps,
  MenuTransitionStatus,
  MenubarProps,
  PopoverAlign,
  PopoverInstant,
  PopoverSide,
  PreviewCardAlign,
  PreviewCardInstant,
  PreviewCardSide,
  PreviewCardTransitionStatus,
  ScrollAreaOrientation,
  SelectProps,
  SelectTransitionStatus,
  SeparatorProps,
  SliderProps,
  TabsActivationDirection,
  TabsOrientation,
  ToastItem,
  ToggleGroupOrientation,
  ToolbarOrientation,
  TooltipAlign,
  TooltipSide,
} from "@effect/ui-kit";
import type {
  AccordionStyle,
  AlertDialogStyle,
  AutocompleteStyle,
  CollapsibleStyle,
  ComboboxStyle,
  DatePickerStyle,
  DialogStyle,
  DrawerStyle,
  MenuStyle,
  MenubarStyle,
  PopoverStyle,
  PreviewCardStyle,
  ScrollAreaStyle,
  SelectStyle,
  SeparatorStyle,
  SliderStyle,
  TabsStyle,
  ToastStyle,
  ToggleGroupStyle,
  ToolbarStyle,
  TooltipStyle,
} from "@kutur-kit/effect-ui-stylex";

type Same<Ours, Theirs> = [Ours] extends [Theirs]
  ? [Theirs] extends [Ours]
    ? true
    : "@effect/ui-kit has a value this State field lacks."
  : "This State field has a value @effect/ui-kit no longer has.";

export const accordionOrientation: Same<
  AccordionStyle.RootState["orientation"],
  AccordionOrientation
> = true;

export const accordionTransitionStatus: Same<
  AccordionStyle.ItemState["transitionStatus"],
  CollapsibleTransitionStatus
> = true;

export const alertDialogTransitionStatus: Same<
  AlertDialogStyle.BackdropState["transitionStatus"],
  DialogTransitionStatus
> = true;

export const autocompleteSide: Same<
  AutocompleteStyle.PositionerState["side"],
  NonNullable<AutocompleteProps["side"]>
> = true;

// `null` is this package's for a control whose popup does not show.
export const autocompletePopupSide: Same<
  AutocompleteStyle.InputState["popupSide"],
  NonNullable<AutocompleteProps["side"]> | null
> = true;

export const autocompleteAlign: Same<
  AutocompleteStyle.PositionerState["align"],
  NonNullable<AutocompleteProps["align"]>
> = true;

export const autocompleteTransitionStatus: Same<
  AutocompleteStyle.BackdropState["transitionStatus"],
  AutocompleteTransitionStatus
> = true;

export const collapsibleTransitionStatus: Same<
  CollapsibleStyle.State["transitionStatus"],
  CollapsibleTransitionStatus
> = true;

export const comboboxSide: Same<
  ComboboxStyle.PositionerState["side"],
  NonNullable<ComboboxProps["side"]>
> = true;

// As Autocomplete's: `null` while the popup does not show.
export const comboboxPopupSide: Same<
  ComboboxStyle.InputState["popupSide"],
  NonNullable<ComboboxProps["side"]> | null
> = true;

export const comboboxAlign: Same<
  ComboboxStyle.PositionerState["align"],
  NonNullable<ComboboxProps["align"]>
> = true;

export const comboboxTransitionStatus: Same<
  ComboboxStyle.BackdropState["transitionStatus"],
  ComboboxTransitionStatus
> = true;

// @effect/ui-kit exports no type for a date picker's side and alignment: its props hold them.
export const datePickerSide: Same<
  DatePickerStyle.PopupState["side"],
  NonNullable<DatePickerProps["side"]>
> = true;

export const datePickerAlign: Same<
  DatePickerStyle.PopupState["align"],
  NonNullable<DatePickerProps["align"]>
> = true;

export const dialogTransitionStatus: Same<
  DialogStyle.BackdropState["transitionStatus"],
  DialogTransitionStatus
> = true;

export const drawerSwipeDirection: Same<
  DrawerStyle.PopupState["swipeDirection"],
  DrawerSwipeDirection
> = true;

export const drawerAreaSwipeDirection: Same<
  DrawerStyle.SwipeAreaState["swipeDirection"],
  DrawerSwipeDirection
> = true;

export const drawerTransitionStatus: Same<
  DrawerStyle.BackdropState["transitionStatus"],
  DialogTransitionStatus
> = true;

export const menuSide: Same<
  MenuStyle.PositionerState["side"],
  NonNullable<MenuProps["side"]>
> = true;

export const menuAlign: Same<
  MenuStyle.PositionerState["align"],
  NonNullable<MenuProps["align"]>
> = true;

// `null` is this package's for a part without `data-instant`.
export const menuInstant: Same<MenuStyle.PositionerState["instant"], MenuInstant | null> = true;

export const menuTransitionStatus: Same<
  MenuStyle.BackdropState["transitionStatus"],
  MenuTransitionStatus
> = true;

// A separator lies across its menu, so it takes the values of the menu's `orientation`.
export const menuSeparatorOrientation: Same<
  MenuStyle.SeparatorState["orientation"],
  NonNullable<MenuProps["orientation"]>
> = true;

export const menubarOrientation: Same<
  MenubarStyle.State["orientation"],
  NonNullable<MenubarProps["orientation"]>
> = true;

// The lists in src/internal/popup.ts that every anchored popup's side and alignment are read with.
export const popoverSide: Same<PopoverStyle.PositionerState["side"], PopoverSide> = true;

export const popoverAlign: Same<PopoverStyle.PositionerState["align"], PopoverAlign> = true;

// `null` is this package's for a part without `data-instant`.
export const popoverInstant: Same<PopoverStyle.PositionerState["instant"], PopoverInstant | null> =
  true;

export const popoverTransitionStatus: Same<
  PopoverStyle.BackdropState["transitionStatus"],
  DialogTransitionStatus
> = true;

export const previewCardSide: Same<PreviewCardStyle.PositionerState["side"], PreviewCardSide> =
  true;

export const previewCardAlign: Same<PreviewCardStyle.PositionerState["align"], PreviewCardAlign> =
  true;

export const previewCardInstant: Same<
  PreviewCardStyle.PositionerState["instant"],
  PreviewCardInstant | null
> = true;

export const previewCardTransitionStatus: Same<
  PreviewCardStyle.BackdropState["transitionStatus"],
  PreviewCardTransitionStatus
> = true;

export const scrollAreaOrientation: Same<
  ScrollAreaStyle.ThumbState["orientation"],
  ScrollAreaOrientation
> = true;

// @effect/ui-kit types a select's side as a string: these are the `side` prop's values and the
// `none` its view writes while the popup is laid over the trigger.
export const selectSide: Same<
  SelectStyle.PositionerState["side"],
  NonNullable<SelectProps["side"]> | "none"
> = true;

export const selectPopupSide: Same<
  SelectStyle.TriggerState["popupSide"],
  NonNullable<SelectProps["side"]> | null
> = true;

export const selectAlign: Same<
  SelectStyle.PositionerState["align"],
  NonNullable<SelectProps["align"]>
> = true;

export const selectTransitionStatus: Same<
  SelectStyle.BackdropState["transitionStatus"],
  SelectTransitionStatus
> = true;

export const separatorOrientation: Same<
  SeparatorStyle.State["orientation"],
  NonNullable<SeparatorProps["orientation"]>
> = true;

// @effect/ui-kit names no type for a slider's orientation, so the prop's is the record.
export const sliderOrientation: Same<
  SliderStyle.State["orientation"],
  NonNullable<SliderProps["orientation"]>
> = true;

export const tabsOrientation: Same<TabsStyle.State["orientation"], TabsOrientation> = true;

export const tabsActivationDirection: Same<
  TabsStyle.State["activationDirection"],
  TabsActivationDirection
> = true;

// A toast between its two transitions has `undefined` there, which is `null` in a State.
export const toastTransitionStatus: Same<
  ToastStyle.RootState["transitionStatus"],
  NonNullable<ToastItem["transitionStatus"]> | null
> = true;

export const toggleGroupOrientation: Same<
  ToggleGroupStyle.RootState["orientation"],
  ToggleGroupOrientation
> = true;

export const toolbarOrientation: Same<ToolbarStyle.State["orientation"], ToolbarOrientation> = true;

export const toolbarSeparatorOrientation: Same<
  ToolbarStyle.SeparatorState["orientation"],
  ToolbarOrientation
> = true;

export const tooltipSide: Same<TooltipStyle.PopupState["side"], TooltipSide> = true;

export const tooltipAlign: Same<TooltipStyle.PopupState["align"], TooltipAlign> = true;
