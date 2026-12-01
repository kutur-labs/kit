// DatePicker: the elements of @effect/ui-kit's DatePicker, drawn. The input is a field with the
// trigger in its end cap, and the popup is a raised surface around Calendar's look.

import type { DateInputOptions } from "./date-field.ts";
import type { DatePicker } from "@effect/ui-kit/DatePicker";
import type * as Component from "@effect/ui/Component";
import type { Html } from "@effect/ui/html";
import type { Hideable, Not, Placed, Styled } from "@kutur-kit/effect-ui-stylex/style";

import * as stylex from "@stylexjs/stylex";

import { buttonStyles } from "./button.ts";
import { CalendarContent, type CalendarContentOptions } from "./calendar.ts";
import { CalendarIcon } from "./icons.ts";
import { capButtonStyles, InputFrame, inputStyles } from "./input.ts";
import { control, popup, surface } from "./looks.ts";
import { space } from "./tokens.stylex.ts";

export { DatePicker } from "@effect/ui-kit/DatePicker";

/** What `DatePicker`'s view gets: DateField's and Calendar's parts and values, and its own. */
export type DatePickerParts = Component.Headless.Parts<typeof DatePicker>;

const s = stylex.create({
  date: { fontVariantNumeric: "tabular-nums" },
  // Calendar's days take an item's corner, which is the popup's less this padding: the two are
  // concentric, as a list's items are in its popup. It grows from the input's corner that
  // @effect/ui-kit names.
  popup: {
    paddingBlock: space.x1,
    // Seven 44px days, under a finger or at the large size, make the calendar 308px wide: on a
    // narrow screen a 1px padding fits the popup in 320px beside @effect/ui-kit's 5px from its
    // edges (WCAG 1.4.10).
    paddingInline: { default: space.x1, "@media (pointer: coarse), (max-width: 24rem)": "1px" },
    transformOrigin: "var(--transform-origin, top left)",
  },
});

/**
 * The `<input>` a date is typed in, drawn as `DateFieldInput` is. Put `DatePickerTrigger` in its
 * `trailing`, where it fills the end cap.
 */
export const DatePickerInput = <Msg, R = never>(
  h: Html.H<Msg>,
  picker: Pick<DatePickerParts, "input" | "pattern" | "disabled" | "open">,
  options: DateInputOptions<Msg, R> = {},
) => {
  const { size, invalid, leading, trailing, style, inputStyle, element } = options;
  const disabled = picker.disabled;

  return picker
    .input(
      (element ?? h.input).attrs({
        placeholder: picker.pattern,
        ...stylex.attrs(
          inputStyles({
            leading: leading !== undefined,
            trailing: trailing !== undefined,
            invalid,
            disabled,
          }),
          s.date,
          inputStyle,
        ),
      }),
    )
    .forward((node) => InputFrame(h, node, { size, leading, trailing, style, disabled }));
};

/**
 * A quiet button with a calendar, named `label`, that opens and closes the popup: in the input's
 * end cap, as `InputClear` is, with the color it has under the pointer while the popup shows.
 */
export const DatePickerTrigger = <Msg>(
  h: Html.H<Msg>,
  picker: Pick<DatePickerParts, "trigger" | "open" | "disabled">,
  options: Readonly<{ label?: string | undefined }> = {},
) =>
  picker
    .trigger(
      h.button.attrs(
        stylex.attrs(
          buttonStyles({ variant: "ghost", icon: "only" }),
          picker.disabled && control.disabled,
          capButtonStyles({ active: picker.open }),
        ),
      ),
    )
    .attr("aria-label", options.label ?? "Choose a date")
    .children(CalendarIcon(h));

/**
 * The popover @effect/ui-kit places under the input. It stays shown while the popup leaves, so
 * the exit plays. Its place is not a style's to set.
 */
export const DatePickerPositioner = <Msg>(
  h: Html.H<Msg>,
  picker: Pick<DatePickerParts, "positioner">,
  options: Styled<Placed> = {},
) => picker.positioner(h.div.attrs(stylex.attrs(surface.topLayer, popup.kept, options.style)));

/**
 * The raised `<div role="dialog">` around the calendar. @effect/ui-kit gives a date picker no
 * transition status, so it plays an entry as its popover shows, and fades out while the
 * positioner stays shown. Name it with `aria-label`.
 */
export const DatePickerPopup = <Msg>(
  h: Html.H<Msg>,
  picker: Pick<DatePickerParts, "popup" | "open">,
  options: Styled<Hideable & Not<"transformOrigin">> = {},
) =>
  picker.popup(
    h.div.attrs(
      stylex.attrs(
        surface.raised,
        s.popup,
        popup.appears,
        !picker.open && popup.gone,
        options.style,
      ),
    ),
  );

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
    | "heading"
    | "previous"
    | "next"
    | "grid"
    | "weekday"
    | "cell"
    | "day"
    | "weeks"
    | "weekdays"
    | "title"
  >,
  options: CalendarContentOptions & Readonly<{ label: string }>,
) => {
  const { label, ...calendar } = options;

  return DatePickerPositioner(h, picker).children(
    DatePickerPopup(h, picker)
      .attr("aria-label", label)
      .children(CalendarContent(h, picker, calendar)),
  );
};
