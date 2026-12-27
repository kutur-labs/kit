import type { Through } from "../internal/through.ts";
// Combobox: the elements of effect/ui/kit's Combobox, drawn. Each takes the view's `h` and the
// parts `Combobox` hands its view, applies its own part and returns the element. The input
// group is the field: the input, the chips of a combobox with `multiple`, the clear button and
// the trigger lie in it in a row.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiCombobox from "effect/ui/kit/Combobox";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { Check, Chevron, Cross } from "../design/icons.ts";
import { OpenInSight } from "../design/open-in-sight.ts";
import {
  chip,
  chipRemove,
  chips,
  clear,
  empty,
  group,
  groupLabel,
  icon,
  input,
  inputGroup,
  item,
  itemIndicator,
  itemText,
  label,
  listGroup,
  popup,
  positioner,
  row,
  separator,
  status,
  trigger,
} from "./combobox.css.ts";

export { Combobox } from "effect/ui/kit/Combobox";

/** What `Combobox`'s view gets: its parts, and its state as plain values. */
export type ComboboxParts = Component.Headless.Parts<typeof UiCombobox.Combobox>;

/** One option, as the combobox's `items` hold it. */
export interface ComboboxOption {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean | undefined;
}

/**
 * The `<div>` that names the input, the list and the popup, indented to where text starts. Call
 * it before `ComboboxInput`: effect/ui/kit names the input by a label drawn before it.
 */
export const ComboboxLabel = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "label">,
  options: Recipe.Options<typeof label> = {},
) => Style.on(h, "div", label, { override: options.style, part: combobox.label });

/**
 * The field: a `<div>` around the input and its buttons, which the popup is placed against.
 * Chain the input, or `ComboboxChips` around it, then `ComboboxClear` and `ComboboxTrigger`. It
 * keeps the edge it has under the pointer while the popup shows, and its ring while focus is
 * inside it.
 */
export const ComboboxInputGroup = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "inputGroup" | "open" | "disabled" | "multiple">,
  options: Recipe.Options<typeof inputGroup, "multiple" | "open" | "disabled"> = {},
) =>
  Style.on(h, "div", inputGroup, {
    props: {
      size: options.size,
      multiple: combobox.multiple,
      open: combobox.open,
      invalid: options.invalid,
      disabled: combobox.disabled,
    },
    override: options.style,
    part: combobox.inputGroup,
  });

/**
 * The `<input>`, which draws nothing of its own: the group is the field. `part` is another part
 * it goes through first, as a field's `control`. It is keyed, so it stays the element it was,
 * and keeps its focus, as chips come and go before it.
 */
export const ComboboxInput = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "input" | "multiple">,
  options: Recipe.Options<typeof input, "chips"> & {
    readonly part?: Through<Msg, "input"> | undefined;
  } = {},
) =>
  Style.on(h, "input", input, {
    props: { chips: combobox.multiple },
    // The input removes the browser's ring: the group draws it while focus is inside.
    focus: { within: inputGroup },
    override: options.style,
    part: (element) => combobox.input(options.part === undefined ? element : options.part(element)),
  }).key("input");

/** What a button of the field takes: its name. */
export interface ComboboxButtonOptions {
  readonly label?: string | undefined;
}

/**
 * A button with a cross that empties the input and the value, before the trigger. It is always
 * drawn, and hidden while there is nothing to clear, so the text's room does not change. Its
 * name is `label`, or "Clear".
 */
export const ComboboxClear = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "clear">,
  options: ComboboxButtonOptions = {},
) =>
  Style.on(h, "button", clear, {
    part: (element) =>
      combobox.clear({ element: element.attr("aria-label", options.label), keepMounted: true }),
  })?.children(Cross(h));

/**
 * The button in the end cap that shows or hides the whole list, with a chevron that turns over
 * while the popup shows. Its name is `label`, or "Open popup".
 */
export const ComboboxTrigger = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "trigger" | "icon" | "open">,
  options: ComboboxButtonOptions = {},
) =>
  Style.on(h, "button", trigger, {
    part: (element) => combobox.trigger(element.attr("aria-label", options.label)),
  }).children(
    Style.on(h, "span", icon, { props: { open: combobox.open }, part: combobox.icon }).children(
      Chevron(h),
    ),
  );

/** The `<div>` around the chips and the input, with `multiple`. Chain the chips, then the input. */
export const ComboboxChips = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "chips">,
  options: Recipe.Options<typeof chips> = {},
) => Style.on(h, "div", chips, { override: options.style, part: combobox.chips });

/**
 * The cross at a chip's end that removes its value. `ComboboxChip` draws it; draw it yourself
 * for a chip of your own.
 */
export const ComboboxChipRemove = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "chipRemove">,
  option: Pick<ComboboxOption, "value" | "label">,
  options: Recipe.Options<typeof chipRemove> = {},
) =>
  Style.on(h, "button", chipRemove, {
    override: options.style,
    part: (element) =>
      combobox.chipRemove({
        element: element.attr("aria-label", `Remove ${option.label}`),
        value: option.value,
      }),
  }).children(Cross(h));

/** One selected value: its label, and a cross that removes it, named "Remove" and the label. */
export const ComboboxChip = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "chip" | "chipRemove">,
  option: Pick<ComboboxOption, "value" | "label">,
  options: Recipe.Options<typeof chip> = {},
) =>
  Style.on(h, "div", chip, {
    override: options.style,
    part: (element) => combobox.chip({ element, value: option.value }),
  }).children(option.label, ComboboxChipRemove(h, combobox, option));

/**
 * The layer effect/ui/kit places under the field. Its place is not an override's to set. It
 * brings a trigger that is out of sight back as the popup opens, and closes a popup that nobody
 * can see, unless the parts it is given leave out `open`.
 */
export const ComboboxPositioner = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "positioner"> & Partial<Pick<ComboboxParts, "open">>,
  options: Recipe.Options<typeof positioner> = {},
) =>
  Style.on(h, "div", positioner, { override: options.style, part: combobox.positioner }).children(
    // Also for a pointer: a combobox's `openMethod` is the last one it was opened by, and says
    // "mouse" of one a message of the app's opens later.
    OpenInSight(h, { props: { open: combobox.open === true, seek: "whole" } }),
  );

/**
 * What `ComboboxPopup` and `ComboboxContent` take: the field's `size`, where the field was
 * given one, and an override. The popup scrolls, so `overflow` stays its own.
 */
export type ComboboxPopupOptions = Recipe.Options<typeof popup, "away">;

// What the kit's state is to the popup's recipe, for the popup alone and in its positioner.
const popupProps = (
  combobox: Pick<ComboboxParts, "transitionStatus">,
  options: ComboboxPopupOptions,
) => ({ size: options.size, away: combobox.transitionStatus !== null });

/**
 * The raised panel, a popup's padding wider than the field on both sides, so an item's text
 * lies under the input's. It fades and grows from the field and leaves faster.
 */
export const ComboboxPopup = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "popup" | "transitionStatus">,
  options: ComboboxPopupOptions = {},
) =>
  Style.on(h, "div", popup, {
    props: popupProps(combobox, options),
    override: options.style,
    part: combobox.popup,
  });

/** The popup in its positioner: chain `ComboboxEmpty`, `ComboboxList` and `ComboboxStatus` on it. */
export const ComboboxContent = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "positioner" | "popup" | "transitionStatus"> &
    Partial<Pick<ComboboxParts, "open">>,
  options: ComboboxPopupOptions = {},
) =>
  Style.on(h, "div", popup, {
    props: popupProps(combobox, options),
    override: options.style,
    part: combobox.popup,
    wrap: (drawn) => ComboboxPositioner(h, combobox).children(drawn),
  });

/** The `<div>` around the items. */
export const ComboboxList = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "list">,
  options: Recipe.Options<typeof listGroup> = {},
) => Style.on(h, "div", listGroup, { override: options.style, part: combobox.list });

/** What the popup says while no item matches. Chain the message: it shows only then. */
export const ComboboxEmpty = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "empty">,
  options: Recipe.Options<typeof empty> = {},
) => Style.on(h, "div", empty, { override: options.style, part: combobox.empty });

/** A live region under the items for a message, such as a count. */
export const ComboboxStatus = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "status">,
  options: Recipe.Options<typeof status> = {},
) => Style.on(h, "div", status, { override: options.style, part: combobox.status });

/**
 * One option: its label, and a tick at its end while it is selected. Focus stays in the input,
 * so the highlighted item shows its fill alone.
 */
export const ComboboxItem = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "item" | "itemIndicator" | "highlighted">,
  option: ComboboxOption,
  options: Recipe.Options<typeof item, "highlighted" | "disabled"> = {},
) => {
  const highlighted = combobox.highlighted === option.value;

  return Style.on(h, "div", item, {
    props: { highlighted, disabled: option.disabled },
    override: options.style,
    part: (element) => combobox.item({ element, value: option.value }),
  }).children(
    Style.on(h, "span", itemText).children(option.label),
    Style.on(h, "span", itemIndicator, {
      part: (element) => combobox.itemIndicator({ element, value: option.value }),
    })?.children(Check(h)),
  );
};

/** The `<div>` around the items under one heading. `name` is the items' `group`. */
export const ComboboxGroup = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "group">,
  name: string,
  options: Recipe.Options<typeof group> = {},
) =>
  Style.on(h, "div", group, {
    override: options.style,
    part: (element) => combobox.group({ element, group: name }),
  });

/** The heading of a group of items. */
export const ComboboxGroupLabel = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "groupLabel">,
  name: string,
  options: Recipe.Options<typeof groupLabel> = {},
) =>
  Style.on(h, "div", groupLabel, {
    override: options.style,
    part: (element) => combobox.groupLabel({ element, group: name }),
  });

/** A hairline between items. */
export const ComboboxSeparator = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "separator">,
  options: Recipe.Options<typeof separator> = {},
) => Style.on(h, "div", separator, { override: options.style, part: combobox.separator });

/** A row of items side by side, with `grid`. */
export const ComboboxRow = <Msg>(
  h: Html.H<Msg>,
  combobox: Pick<ComboboxParts, "row">,
  options: Recipe.Options<typeof row> = {},
) => Style.on(h, "div", row, { override: options.style, part: combobox.row });
