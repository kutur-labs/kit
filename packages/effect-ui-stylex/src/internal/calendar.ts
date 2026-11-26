// The parts and state of @effect/ui-kit's calendar grid. Calendar draws it, RangeCalendar is a
// Calendar whose days get three more attributes, and DatePicker hands a Calendar's parts on beside
// its own, so the three namespaces share the State interfaces, the readers, the `Styles` of the
// grid and the slots built from them. A module passes its own reader for a day.
import type { PartStyle, StatelessPart } from "./part.ts";
import type { WithOptions } from "./supported.ts";

import { has } from "./state.ts";
import { slot, staticSlot, type Attributes } from "./styled.ts";

/** The state of the root, the heading and the grid. */
export interface State {
  /** True with `data-disabled`: the `disabled` prop. */
  readonly disabled: boolean;
  /** True with `data-readonly`: the `readOnly` prop. The days still take focus. */
  readonly readOnly: boolean;
}

/** The state of the `previous` and `next` buttons. */
export interface StepState {
  /**
   * True with `data-disabled`: the `disabled` prop, or no month in that direction has a day
   * between `min` and `max`. The button has the native `disabled`.
   */
  readonly disabled: boolean;
}

/** A day's state. Style keyboard focus with `':focus-visible'`. */
export interface DayState {
  /** True with `data-selected`: the day is the `value` prop. */
  readonly selected: boolean;
  /** True with `data-today`: the day is the `today` prop. */
  readonly today: boolean;
  /**
   * True with `data-outside-month`: a day of the month before or after, which fills the first or
   * the last week of the grid.
   */
  readonly outsideMonth: boolean;
  /**
   * True with `data-unavailable`: the `unavailable` option of the day. The button then has
   * `aria-disabled`, not the native `disabled`, so it keeps its focus and `:disabled` does not
   * match it.
   */
  readonly unavailable: boolean;
  /**
   * True with `data-disabled`: the `disabled` prop, or a day before `min` or after `max`. The
   * button has the native `disabled`.
   */
  readonly disabled: boolean;
  /**
   * True with `data-focused`: the day has focus, from the pointer or the keyboard. Never true on
   * a disabled day.
   */
  readonly focused: boolean;
}

/** Styles for each part of a calendar grid. `Day` is the state its days have. */
export interface Styles<Day extends DayState = DayState> {
  /**
   * The element around the header and the grid. @effect/ui-kit moves focus to it for a moment
   * while the month changes under a focused day, so `:focus-visible` can match it then.
   */
  readonly root?: PartStyle<State>;
  /** The element that shows the month and the year. */
  readonly heading?: PartStyle<State>;
  /** The `<button>` that asks for the month before. */
  readonly previous?: PartStyle<StepState>;
  /** The `<button>` that asks for the month after. */
  readonly next?: PartStyle<StepState>;
  /** The `<table>` with a row for each week. */
  readonly grid?: PartStyle<State>;
  /** Each `<th>` that names a day of the week. */
  readonly weekday?: StatelessPart;
  /**
   * Each `<td>` around a day. @effect/ui-kit writes `aria-selected` on it and no data attribute,
   * so it has one class in every state: style the day, or read the attribute with a condition key
   * such as `':is([aria-selected="true"])'`.
   */
  readonly cell?: StatelessPart;
  /** Each `<button>` for a day, inside its cell. */
  readonly day?: PartStyle<Day>;
}

/**
 * How the parts of a grid that take an options object are applied, for `PartReads`: each with the
 * builder as `element` and these keys beside it. A day's `unavailable` is optional.
 */
export type Applied = Readonly<{
  weekday: WithOptions<"index">;
  cell: WithOptions<"date">;
  day: WithOptions<"date">;
}>;

const stateOf = (attributes: Attributes): State => ({
  disabled: has(attributes, "data-disabled"),
  readOnly: has(attributes, "data-readonly"),
});

const stepState = (attributes: Attributes): StepState => ({
  disabled: has(attributes, "data-disabled"),
});

/** A day's state, as Calendar and DatePicker write it. */
export const dayState = (attributes: Attributes): DayState => ({
  selected: has(attributes, "data-selected"),
  today: has(attributes, "data-today"),
  outsideMonth: has(attributes, "data-outside-month"),
  unavailable: has(attributes, "data-unavailable"),
  disabled: has(attributes, "data-disabled"),
  focused: has(attributes, "data-focused"),
});

/**
 * The slot of each part of a grid. `grid` names the grid's styles in a styles object: the object
 * itself for Calendar and RangeCalendar, its `calendar` group for DatePicker. `dayOf` reads a
 * day's state.
 */
export const slotsOf = <Layer, Day extends DayState>(
  layers: ReadonlyArray<Layer>,
  grid: (styles: Layer) => Styles<Day> | undefined,
  dayOf: (attributes: Attributes) => Day,
) => ({
  root: slot(layers, stateOf, (styles: Layer) => grid(styles)?.root),
  heading: slot(layers, stateOf, (styles: Layer) => grid(styles)?.heading),
  previous: slot(layers, stepState, (styles: Layer) => grid(styles)?.previous),
  next: slot(layers, stepState, (styles: Layer) => grid(styles)?.next),
  grid: slot(layers, stateOf, (styles: Layer) => grid(styles)?.grid),
  weekday: staticSlot(layers, (styles: Layer) => grid(styles)?.weekday),
  cell: staticSlot(layers, (styles: Layer) => grid(styles)?.cell),
  day: slot(layers, dayOf, (styles: Layer) => grid(styles)?.day),
});
