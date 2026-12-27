import type { Through } from "../internal/through.ts";
// Autocomplete: the elements of effect/ui/kit's Autocomplete, drawn as Combobox's are. The text
// is free and the list only suggests ways to finish it, so nothing is selected: no chips and no
// ticks. The input group is the field: the input, the clear button and the trigger lie in it in
// a row.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiAutocomplete from "effect/ui/kit/Autocomplete";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { Chevron, Cross } from "../design/icons.ts";
import { OpenInSight } from "../design/open-in-sight.ts";
import {
  clear,
  empty,
  group,
  groupLabel,
  icon,
  input,
  inputGroup,
  item,
  itemText,
  label,
  listGroup,
  popup,
  positioner,
  row,
  separator,
  status,
  trigger,
} from "./autocomplete.css.ts";

export { Autocomplete } from "effect/ui/kit/Autocomplete";

/** What `Autocomplete`'s view gets: its parts, and its state as plain values. */
export type AutocompleteParts = Component.Headless.Parts<typeof UiAutocomplete.Autocomplete>;

/** One suggestion, as the autocomplete's `items` hold it. */
export interface AutocompleteOption {
  readonly value: string;
  readonly label: string;
  readonly disabled?: boolean | undefined;
}

/**
 * The `<div>` that names the input, the list and the popup, indented to where text starts. Call
 * it before `AutocompleteInput`: effect/ui/kit names the input by a label drawn before it.
 */
export const AutocompleteLabel = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "label">,
  options: Recipe.Options<typeof label> = {},
) => Style.on(h, "div", label, { override: options.style, part: autocomplete.label });

/**
 * The field: a `<div>` around the input and its buttons, which the popup is placed against.
 * Chain the input, then `AutocompleteClear`, and `AutocompleteTrigger` for a list that opens
 * without text. It keeps the edge it has under the pointer while the popup shows, and its ring
 * while focus is inside it.
 */
export const AutocompleteInputGroup = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "inputGroup" | "open" | "disabled">,
  options: Recipe.Options<typeof inputGroup, "open" | "disabled"> = {},
) =>
  Style.on(h, "div", inputGroup, {
    props: {
      size: options.size,
      open: autocomplete.open,
      invalid: options.invalid,
      disabled: autocomplete.disabled,
    },
    override: options.style,
    part: autocomplete.inputGroup,
  });

/**
 * The `<input>`, which draws nothing of its own: the group is the field. `part` is another part
 * it goes through first, as a field's `control`.
 */
export const AutocompleteInput = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "input">,
  options: Recipe.Options<typeof input> & {
    readonly part?: Through<Msg, "input"> | undefined;
  } = {},
) =>
  Style.on(h, "input", input, {
    // The input removes the browser's ring: the group draws it while focus is inside.
    focus: { within: inputGroup },
    override: options.style,
    part: (element) =>
      autocomplete.input(options.part === undefined ? element : options.part(element)),
  });

/** What a button of the field takes: its name. */
export interface AutocompleteButtonOptions {
  readonly label?: string | undefined;
}

/**
 * A button with a cross that empties the input, before the trigger. It is always
 * drawn, and hidden while there is nothing to clear, so the text's room does not change. Its
 * name is `label`, or "Clear".
 */
export const AutocompleteClear = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "clear">,
  options: AutocompleteButtonOptions = {},
) =>
  Style.on(h, "button", clear, {
    part: (element) =>
      autocomplete.clear({ element: element.attr("aria-label", options.label), keepMounted: true }),
  })?.children(Cross(h));

/**
 * The button in the end cap that shows or hides the whole list, with a chevron that turns over
 * while the popup shows. Its name is `label`, or "Open popup".
 */
export const AutocompleteTrigger = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "trigger" | "icon" | "open">,
  options: AutocompleteButtonOptions = {},
) =>
  Style.on(h, "button", trigger, {
    part: (element) => autocomplete.trigger(element.attr("aria-label", options.label)),
  }).children(
    Style.on(h, "span", icon, {
      props: { open: autocomplete.open },
      part: autocomplete.icon,
    }).children(Chevron(h)),
  );

/**
 * The layer effect/ui/kit places under the field. Its place is not an override's to set. It
 * brings a trigger that is out of sight back as the popup opens, and closes a popup that nobody
 * can see, unless the parts it is given leave out `open`.
 */
export const AutocompletePositioner = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "positioner"> & Partial<Pick<AutocompleteParts, "open">>,
  options: Recipe.Options<typeof positioner> = {},
) =>
  Style.on(h, "div", positioner, {
    override: options.style,
    part: autocomplete.positioner,
  }).children(
    // Also for a pointer, as in `ComboboxPositioner`.
    OpenInSight(h, { props: { open: autocomplete.open === true, seek: "whole" } }),
  );

/**
 * What `AutocompletePopup` and `AutocompleteContent` take: the field's `size`, where the field was
 * given one, and an override. The popup scrolls, so `overflow` stays its own.
 */
export type AutocompletePopupOptions = Recipe.Options<typeof popup, "away">;

// What the kit's state is to the popup's recipe, for the popup alone and in its positioner.
const popupProps = (
  autocomplete: Pick<AutocompleteParts, "transitionStatus">,
  options: AutocompletePopupOptions,
) => ({ size: options.size, away: autocomplete.transitionStatus !== null });

/**
 * The raised panel, a popup's padding wider than the field on both sides, so an item's text
 * lies under the input's. It fades and grows from the field and leaves faster.
 */
export const AutocompletePopup = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "popup" | "transitionStatus">,
  options: AutocompletePopupOptions = {},
) =>
  Style.on(h, "div", popup, {
    props: popupProps(autocomplete, options),
    override: options.style,
    part: autocomplete.popup,
  });

/** The popup in its positioner: chain `AutocompleteEmpty`, `AutocompleteList` and `AutocompleteStatus` on it. */
export const AutocompleteContent = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "positioner" | "popup" | "transitionStatus"> &
    Partial<Pick<AutocompleteParts, "open">>,
  options: AutocompletePopupOptions = {},
) =>
  Style.on(h, "div", popup, {
    props: popupProps(autocomplete, options),
    override: options.style,
    part: autocomplete.popup,
    wrap: (drawn) => AutocompletePositioner(h, autocomplete).children(drawn),
  });

/** The `<div>` around the items. */
export const AutocompleteList = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "list">,
  options: Recipe.Options<typeof listGroup> = {},
) => Style.on(h, "div", listGroup, { override: options.style, part: autocomplete.list });

/** What the popup says while no item matches. Chain the message: it shows only then. */
export const AutocompleteEmpty = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "empty">,
  options: Recipe.Options<typeof empty> = {},
) => Style.on(h, "div", empty, { override: options.style, part: autocomplete.empty });

/** A live region under the items for a message, such as a count. */
export const AutocompleteStatus = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "status">,
  options: Recipe.Options<typeof status> = {},
) => Style.on(h, "div", status, { override: options.style, part: autocomplete.status });

/** One suggestion. Focus stays in the input, so the highlighted item shows its fill alone. */
export const AutocompleteItem = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "item" | "highlighted">,
  option: AutocompleteOption,
  options: Recipe.Options<typeof item, "highlighted" | "disabled"> = {},
) =>
  Style.on(h, "div", item, {
    props: { highlighted: autocomplete.highlighted === option.value, disabled: option.disabled },
    override: options.style,
    part: (element) => autocomplete.item({ element, value: option.value }),
  }).children(Style.on(h, "span", itemText).children(option.label));

/** The `<div>` around the items under one heading. `name` is the items' `group`. */
export const AutocompleteGroup = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "group">,
  name: string,
  options: Recipe.Options<typeof group> = {},
) =>
  Style.on(h, "div", group, {
    override: options.style,
    part: (element) => autocomplete.group({ element, group: name }),
  });

/** The heading of a group of items. */
export const AutocompleteGroupLabel = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "groupLabel">,
  name: string,
  options: Recipe.Options<typeof groupLabel> = {},
) =>
  Style.on(h, "div", groupLabel, {
    override: options.style,
    part: (element) => autocomplete.groupLabel({ element, group: name }),
  });

/** A hairline between items. */
export const AutocompleteSeparator = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "separator">,
  options: Recipe.Options<typeof separator> = {},
) => Style.on(h, "div", separator, { override: options.style, part: autocomplete.separator });

/** A row of items side by side, with `grid`. */
export const AutocompleteRow = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "row">,
  options: Recipe.Options<typeof row> = {},
) => Style.on(h, "div", row, { override: options.style, part: autocomplete.row });
