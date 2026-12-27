// DatePicker: the elements of effect/ui/kit's DatePicker, drawn. The input is a field with the
// trigger in its end cap, and the popup is a raised surface around Calendar's look.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiDatePicker from "effect/ui/kit/DatePicker";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { CalendarIcon } from "../design/icons.ts";
import { OpenInSight } from "../design/open-in-sight.ts";
import { button } from "./button.css.ts";
import { CalendarContent, type CalendarContentOptions } from "./calendar.ts";
import { PatternInput, type DateInputOptions } from "./date-field.ts";
import { popup, positioner } from "./date-picker.css.ts";
import { capButton } from "./input.css.ts";

export { DatePicker } from "effect/ui/kit/DatePicker";

/** What `DatePicker`'s view gets: DateField's and Calendar's parts and values, and its own. */
export type DatePickerParts = Component.Headless.Parts<typeof UiDatePicker.DatePicker>;

/**
 * The `<input>` a date is typed in, drawn as `DateFieldInput` is. Put `DatePickerTrigger` in its
 * `trailing`, where it fills the end cap.
 */
export const DatePickerInput = <Msg, R = never>(
  h: Pick<Html.H<Msg>, "input" | "span">,
  picker: Pick<DatePickerParts, "input" | "pattern" | "disabled">,
  options: DateInputOptions<Msg, R> = {},
) => PatternInput(h, picker, options);

/**
 * A quiet button with a calendar, named `label`, that opens and closes the popup: in the input's
 * end cap, as `InputClear` is, with the color it has under the pointer while the popup shows.
 */
export const DatePickerTrigger = <Msg>(
  h: Pick<Html.H<Msg>, "button" | "svg" | "path">,
  picker: Pick<DatePickerParts, "trigger" | "open" | "disabled">,
  options: { readonly label?: string | undefined } = {},
) =>
  Style.on(h, "button", button, {
    props: {
      variant: "ghost",
      tone: undefined,
      size: undefined,
      icon: "only",
      active: undefined,
      disabled: picker.disabled,
    },
    override: picker.open ? capButton.active : capButton.shown,
    part: picker.trigger,
  })
    .attr("aria-label", options.label ?? "Choose a date")
    .children(CalendarIcon(h));

/**
 * The popover effect/ui/kit places under the input. Its place is not an override's to set. It
 * brings a trigger that is out of sight back as the popup opens, and closes a popup that nobody
 * can see, unless the parts it is given leave out `open`.
 */
export const DatePickerPositioner = <Msg>(
  h: Html.H<Msg>,
  picker: Pick<DatePickerParts, "positioner"> & Partial<Pick<DatePickerParts, "open">>,
  options: Recipe.Options<typeof positioner> = {},
) =>
  Style.on(h, "div", positioner, { override: options.style, part: picker.positioner }).children(
    // Also for a pointer: effect/ui/kit does not say what opened a date picker.
    OpenInSight(h, { props: { open: picker.open === true, seek: "whole" } }),
  );

/**
 * The raised `<div role="dialog">` around the calendar. effect/ui/kit gives a date picker no
 * transition status, so it plays an entry as its popover shows. Name it with `aria-label`.
 */
export const DatePickerPopup = <Msg>(
  h: Html.H<Msg>,
  picker: Pick<DatePickerParts, "popup" | "open">,
  options: Recipe.Options<typeof popup, "away"> = {},
) =>
  Style.on(h, "div", popup, {
    props: { away: !picker.open },
    override: options.style,
    part: picker.popup,
  });

/**
 * The popup in its positioner, with the calendar in it: `label` names the popup, and the rest is
 * what `CalendarContent` takes, `style` for the calendar.
 */
export const DatePickerContent = <Msg>(
  h: Html.H<Msg>,
  picker: Pick<
    DatePickerParts,
    | "positioner"
    | "popup"
    | "open"
    | "root"
    | "previous"
    | "next"
    | "weekday"
    | "weekdays"
    | "dayNumber"
    | "months"
  >,
  options: CalendarContentOptions & { readonly label: string },
) => {
  const { label, ...calendar } = options;

  return Style.on(h, "div", popup, {
    props: { away: !picker.open },
    part: picker.popup,
    wrap: (drawn) => DatePickerPositioner(h, picker).children(drawn),
  })
    .attr("aria-label", label)
    .children(CalendarContent(h, picker, calendar));
};
