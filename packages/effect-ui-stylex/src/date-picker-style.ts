import type * as CalendarStyle from "./calendar-style.ts";
import type { State as InputState } from "./date-field-style.ts";
import type * as Grid from "./internal/calendar.ts";
import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type * as Popup from "./internal/popup.ts";
import type { PartReads, Supported } from "./internal/supported.ts";
import type { DatePicker } from "@effect/ui-kit/DatePicker";
import type * as Component from "@effect/ui/Component";

import { dayState, slotsOf } from "./internal/calendar.ts";
import { inputState } from "./internal/date-field.ts";
import { popoverBox } from "./internal/functional-styles.ts";
import { openState, placedState, popupOpenState, sides } from "./internal/popup.ts";
import { has } from "./internal/state.ts";
import { slot, withClass, type Attributes } from "./internal/styled.ts";

// CalendarStyle's state types, here too: the functions of a date picker's `calendar` styles take
// them, and a file that styles a DatePicker imports this namespace.
export type {
  DayState as CalendarDayState,
  State as CalendarState,
  StepState as CalendarStepState,
} from "./calendar-style.ts";

// DateFieldStyle's state, here too: a date picker's `input` is the part of the DateField it draws.
export type { State as InputState } from "./date-field-style.ts";

/** The trigger's state, read from the attributes @effect/ui-kit writes on it. */
export interface TriggerState extends Popup.PopupOpenState {
  /** True with `data-disabled`: the `disabled` prop. The button has the native `disabled`. */
  readonly disabled: boolean;
  /** True with `data-readonly`: the `readOnly` prop. The button still opens the popup. */
  readonly readOnly: boolean;
}

/**
 * The positioner's and the popup's state, read from the data attributes @effect/ui-kit writes on
 * them. A date picker has no transition status: the popup shows and hides at once unless its
 * styles animate it. `@starting-style` on the popup animates the entry. The exit needs the
 * popup's closed look under `!state.open`, and `display` and `overlay` transitioned on the
 * positioner with `transitionBehavior: "allow-discrete"`: the positioner is the popover, which
 * the browser hides the moment the picker closes.
 */
export interface PopupState extends Popup.OpenState, Popup.PlacedState {}

// A Calendar part at the top level, where @effect/ui-kit's parts object has it. It fails with a
// message that names where its styles go.
type CalendarPartsHere = {
  readonly [
    Part in keyof CalendarStyle.Styles
  ]?: `DatePicker styles its calendar under calendar: put these styles under calendar.${Part}.`;
};

/**
 * Styles for each part of a DatePicker. @effect/ui-kit gives a view the calendar's parts beside
 * the picker's own; their styles are grouped under `calendar`.
 */
export interface Styles extends CalendarPartsHere {
  /**
   * The `<input>` the date is typed in. @effect/ui-kit draws it inside a `<span>` of its own
   * with `display: contents`, next to the hidden form input, so the input is laid out as a child
   * of the span's parent, and a `:first-child` or child combinator there sees the span.
   */
  readonly input?: PartStyle<InputState>;
  /** The `<button>` that opens and closes the popup. */
  readonly trigger?: PartStyle<TriggerState>;
  /**
   * The `<div>` that @effect/ui-kit places next to the input, inline. It is a manual popover in
   * the top layer, and this package resets the box the browser gives one. It has
   * `--anchor-width`, `--anchor-height`, `--available-width`, `--available-height` and
   * `--transform-origin` for `var()` in the popup's styles, which the browser measures.
   */
  readonly positioner?: PartStyle<PopupState>;
  /** The `<div>` with `role="dialog"` around the calendar, inside the positioner. */
  readonly popup?: PartStyle<PopupState>;
  /**
   * The parts of the calendar inside the popup, as `CalendarStyle.Styles` names and documents
   * them. Pass the styles object of a `CalendarStyle.styled` here to give both calendars one
   * look.
   */
  readonly calendar?: CalendarStyle.Styles;
}

// The parts of the picker's own and the calendar's, side by side, as @effect/ui-kit gives a view
// both in one object.
type Flat = Omit<Styles, "calendar" | keyof CalendarStyle.Styles> & CalendarStyle.Styles;

// Everything this module reads from @effect/ui-kit's DatePicker, which `Supported` checks the
// installed one still has: the parts it wraps and how each is applied, and the values of the
// enumerated attributes its states hold.
type Reads = Readonly<{
  Parts: PartReads<Flat, Grid.Applied>;
  Values: Readonly<Pick<PopupState, "side" | "align">>;
}>;

type Has = Readonly<{
  Parts: Component.Headless.Parts<typeof DatePicker>;
  // @effect/ui-kit exports no type for a date picker's side and alignment. Its parts hold the
  // values it writes as `data-side` and `data-align`.
  Values: Readonly<Pick<Component.Headless.Parts<typeof DatePicker>, "side" | "align">>;
}>;

const triggerState = (attributes: Attributes): TriggerState => ({
  ...popupOpenState(attributes),
  disabled: has(attributes, "data-disabled"),
  readOnly: has(attributes, "data-readonly"),
});

const popupState = (attributes: Attributes): PopupState => ({
  ...openState(attributes),
  ...placedState(attributes, sides),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "DatePicker", Before>;

/**
 * `DatePicker` whose parts add the styles for their state as one class on the builder they get.
 * Call it once at module scope and use the result as you would `DatePicker` in a view. Keep
 * `DatePicker` itself for what names the component, such as `Story.parts`. Pass several styles
 * objects to layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  datePicker: Supported<"DatePicker", Has, Reads, typeof DatePicker>,
  ...layers: Layers<List>
) => {
  const input = slot(layers, inputState, (styles: Styles) => styles.input);
  const trigger = slot(layers, triggerState, (styles: Styles) => styles.trigger);

  const positioner = slot(layers, popupState, (styles: Styles) => styles.positioner, {
    before: popoverBox.reset,
  });

  const popup = slot(layers, popupState, (styles: Styles) => styles.popup);
  const calendar = slotsOf(layers, (styles: Styles) => styles.calendar, dayState);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof DatePicker<Msg, RV, RF>>[0],
    options: Parameters<typeof DatePicker<Msg, RV, RF>>[1],
  ): ReturnType<typeof DatePicker<Msg, RV, RF>> =>
    datePicker(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          input: (element) => parts.input(withClass(element, input)),
          trigger: (element) => parts.trigger(withClass(element, trigger)),
          positioner: (element) => parts.positioner(withClass(element, positioner)),
          popup: (element) => parts.popup(withClass(element, popup)),
          root: (element) => parts.root(withClass(element, calendar.root)),
          heading: (element) => parts.heading(withClass(element, calendar.heading)),
          previous: (element) => parts.previous(withClass(element, calendar.previous)),
          next: (element) => parts.next(withClass(element, calendar.next)),
          grid: (element) => parts.grid(withClass(element, calendar.grid)),
          weekday: (part) =>
            parts.weekday({ ...part, element: withClass(part.element, calendar.weekday) }),
          cell: (part) => parts.cell({ ...part, element: withClass(part.element, calendar.cell) }),
          day: (part) => parts.day({ ...part, element: withClass(part.element, calendar.day) }),
        }),
    });
};
