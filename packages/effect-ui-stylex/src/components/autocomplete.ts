// Autocomplete: the elements of effect/ui/kit's Autocomplete, drawn as Combobox's are. The text is
// free and the list only suggests ways to finish it, so nothing is selected: no chips and no
// ticks. The input group is the field: the input, the clear button and the trigger lie in it in a
// row.

import type { Size } from "../design/looks.ts";
import type { Hideable, Not, Placed, Styled } from "../mechanism/style.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as Autocomplete from "effect/ui/kit/Autocomplete";

import * as stylex from "@stylexjs/stylex";

import { Chevron, Cross } from "../design/icons.ts";
import { control, field, frame, list, listText, motion, sizes, surface } from "../design/looks.ts";
import { buttonStyles } from "./button.ts";

export { Autocomplete } from "effect/ui/kit/Autocomplete";

/** What `Autocomplete`'s view gets: its parts, and its state as plain values. */
export type AutocompleteParts = Component.Headless.Parts<typeof Autocomplete.Autocomplete>;

/**
 * The `<div>` that names the input, the list and the popup, indented to where text starts. Call
 * it before `AutocompleteInput`: effect/ui/kit names the input by a label drawn before it.
 */
export const AutocompleteLabel = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "label">,
  options: Styled = {},
) => autocomplete.label(h.div.attrs(stylex.attrs(field.label, options.style)));

/**
 * The field: a `<div>` around the input and its buttons, which the popup is placed against. Chain
 * the input, then `AutocompleteClear`, and `AutocompleteTrigger` for a list that opens without
 * text. It keeps the edge it has under the pointer while the popup shows, and its ring while
 * focus is inside it.
 */
export const AutocompleteInputGroup = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "inputGroup" | "open" | "disabled">,
  options: Styled<Not<"boxShadow" | "paddingInline">> &
    Readonly<{
      /** Left out, the size around the field, and `md` on a page. */
      size?: Size | undefined;
      /** The value is wrong: the edge and the ring take the danger color. */
      invalid?: boolean | undefined;
    }> = {},
) =>
  autocomplete.inputGroup(
    h.div.attrs(
      stylex.attrs(
        frame.box,
        options.size !== undefined && sizes[options.size],
        autocomplete.open && frame.held,
        options.invalid === true && frame.invalid,
        autocomplete.disabled && control.disabled,
        options.style,
      ),
    ),
  );

/**
 * The `<input>`, which draws nothing of its own: the group is the field. Pass a `Field`'s control
 * as `element`, as `field.control(h.input)`.
 */
export const AutocompleteInput = <Msg, R = never>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "input">,
  options: Styled &
    Readonly<{
      element?:
        | Html.VoidElement<Msg, R, Html.EventsOf<"input">, HTMLInputElement, "input">
        | undefined;
    }> = {},
) =>
  autocomplete.input((options.element ?? h.input).attrs(stylex.attrs(frame.input, options.style)));

/**
 * A button with a cross that empties the input, before the trigger. It is always
 * drawn, and hidden while there is nothing to clear, so the text's room does not change. Its
 * name is `label`, or "Clear".
 */
export const AutocompleteClear = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "clear">,
  options: Readonly<{ label?: string | undefined }> = {},
) =>
  autocomplete
    .clear({
      element: h.button.attrs({
        "aria-label": options.label,
        ...stylex.attrs(
          buttonStyles({ variant: "ghost", icon: "only" }),
          frame.button,
          frame.clear,
        ),
      }),
      keepMounted: true,
    })
    ?.children(Cross(h));

/**
 * The button in the end cap that shows or hides the whole list, with a chevron that turns over
 * while the popup shows. Its name is `label`, or "Open popup".
 */
export const AutocompleteTrigger = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "trigger" | "icon" | "open">,
  options: Readonly<{ label?: string | undefined }> = {},
) =>
  autocomplete
    .trigger(
      h.button.attrs({
        "aria-label": options.label,
        ...stylex.attrs(buttonStyles({ variant: "ghost", icon: "only" }), frame.button),
      }),
    )
    .children(
      autocomplete
        .icon(
          h.span.attrs(
            stylex.attrs(frame.mark, motion.move, motion.turn, autocomplete.open && motion.turned),
          ),
        )
        .children(Chevron(h)),
    );

/** The layer effect/ui/kit places under the field. Its place is not a style's to set. */
export const AutocompletePositioner = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "positioner">,
  options: Styled<Placed> = {},
) => autocomplete.positioner(h.div.attrs(stylex.attrs(surface.topLayer, options.style)));

/** What `AutocompletePopup` and `AutocompleteContent` take. The popup scrolls, so `overflow` stays its own. */
export type AutocompletePopupOptions = Styled<
  Hideable & Not<"overflow" | "overflowX" | "overflowY">
> &
  Readonly<{
    /** The field's size, where the field was given one: an item is as tall as it inside. */
    size?: Size | undefined;
  }>;

/**
 * The raised panel, a popup's padding wider than the field on both sides, so an item's text lies
 * under the input's. It fades and grows from the field and leaves faster.
 */
export const AutocompletePopup = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "popup" | "transitionStatus">,
  options: AutocompletePopupOptions = {},
) =>
  autocomplete.popup(
    h.div.attrs(
      stylex.attrs(
        surface.raised,
        motion.pop,
        list.box,
        options.size !== undefined && sizes[options.size],
        autocomplete.transitionStatus !== null && motion.away,
        options.style,
      ),
    ),
  );

/** The popup in its positioner: chain `AutocompleteEmpty`, `AutocompleteList` and `AutocompleteStatus` on it. */
export const AutocompleteContent = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "positioner" | "popup" | "transitionStatus">,
  options: AutocompletePopupOptions = {},
) =>
  AutocompletePopup(h, autocomplete, options).forward((popup) =>
    AutocompletePositioner(h, autocomplete).children(popup),
  );

/** The `<div>` around the items. */
export const AutocompleteList = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "list">,
  options: Styled = {},
) => autocomplete.list(h.div.attrs(stylex.attrs(list.group, options.style)));

/** What the popup says while no item matches. Chain the message: it shows only then. */
export const AutocompleteEmpty = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "empty">,
  options: Styled = {},
) => autocomplete.empty(h.div.attrs(stylex.attrs(listText.empty, options.style)));

/** A live region under the items for a message, such as a count. */
export const AutocompleteStatus = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "status">,
  options: Styled = {},
) => autocomplete.status(h.div.attrs(stylex.attrs(listText.status, options.style)));

/**
 * One suggestion. Focus stays in the input, so the highlighted item shows its fill alone.
 */
export const AutocompleteItem = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "item" | "highlighted">,
  item: Readonly<{ value: string; label: string; disabled?: boolean | undefined }>,
  options: Styled = {},
) =>
  autocomplete
    .item({
      element: h.div.attrs(
        stylex.attrs(
          list.item,
          autocomplete.highlighted === item.value && list.highlighted,
          item.disabled === true && control.disabled,
          options.style,
        ),
      ),
      value: item.value,
    })
    .children(h.span.attrs(stylex.attrs(list.itemText)).children(item.label));

/** The `<div>` around the items under one heading. `group` is the items' `group`. */
export const AutocompleteGroup = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "group">,
  group: string,
  options: Styled = {},
) => autocomplete.group({ element: h.div.attrs(stylex.attrs(list.group, options.style)), group });

/** The heading of a group of items. */
export const AutocompleteGroupLabel = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "groupLabel">,
  group: string,
  options: Styled = {},
) =>
  autocomplete.groupLabel({ element: h.div.attrs(stylex.attrs(list.label, options.style)), group });

/** A hairline between items. */
export const AutocompleteSeparator = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "separator">,
  options: Styled = {},
) => autocomplete.separator(h.div.attrs(stylex.attrs(list.separator, options.style)));

/** A row of items side by side, with `grid`. */
export const AutocompleteRow = <Msg>(
  h: Html.H<Msg>,
  autocomplete: Pick<AutocompleteParts, "row">,
  options: Styled = {},
) => autocomplete.row(h.div.attrs(stylex.attrs(list.row, options.style)));
