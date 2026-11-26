import type * as Grid from "./internal/calendar.ts";
import type { CheckedLayers } from "./internal/part.ts";
import type { PartReads, Supported } from "./internal/supported.ts";
import type { RangeCalendar } from "@effect/ui-kit/RangeCalendar";
import type * as Component from "@effect/ui/Component";

import { dayState, slotsOf } from "./internal/calendar.ts";
import { has } from "./internal/state.ts";
import { withClass, type Attributes } from "./internal/styled.ts";

/**
 * The state of the root, the heading and the grid, read from the data attributes @effect/ui-kit
 * writes on each.
 */
export interface State extends Grid.State {}

/** The state of `previous` and `next`, read from the data attribute @effect/ui-kit writes on each. */
export interface StepState extends Grid.StepState {}

/**
 * A day's state, read from the data attributes @effect/ui-kit writes on its button. The range
 * shown is the `value` prop, and from the first press of a new range until the second, the days
 * from that press to the day last hovered or focused.
 */
export interface DayState extends Grid.DayState {
  /**
   * True with `data-selected`: the day is in the `value` prop, the committed range, also while
   * another range is being picked.
   */
  readonly selected: boolean;
  /** True with `data-range-start`: the first day of the range shown. */
  readonly rangeStart: boolean;
  /**
   * True with `data-range-end`: the last day of the range shown. A range of one day has it on the
   * day that is also its start.
   */
  readonly rangeEnd: boolean;
  /** True with `data-in-range`: a day of the range shown, its first and last included. */
  readonly inRange: boolean;
}

/** Styles for each part of a RangeCalendar. */
export interface Styles extends Grid.Styles<DayState> {}

// Everything this module reads from @effect/ui-kit's RangeCalendar, which `Supported` checks the
// installed one still has: the parts it wraps and how each is applied.
type Reads = Readonly<{ Parts: PartReads<Styles, Grid.Applied> }>;

type Has = Readonly<{ Parts: Component.Headless.Parts<typeof RangeCalendar> }>;

const dayOf = (attributes: Attributes): DayState => ({
  ...dayState(attributes),
  rangeStart: has(attributes, "data-range-start"),
  rangeEnd: has(attributes, "data-range-end"),
  inRange: has(attributes, "data-in-range"),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "RangeCalendar", Before>;

/**
 * `RangeCalendar` whose parts add the styles for their state as one class on the builder they
 * get. Call it once at module scope and use the result as you would `RangeCalendar` in a view.
 * Keep `RangeCalendar` itself for what names the component, such as `Story.parts`. Pass several
 * styles objects to layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  rangeCalendar: Supported<"RangeCalendar", Has, Reads, typeof RangeCalendar>,
  ...layers: Layers<List>
) => {
  const slots = slotsOf(layers, (styles: Styles) => styles, dayOf);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof RangeCalendar<Msg, RV, RF>>[0],
    options: Parameters<typeof RangeCalendar<Msg, RV, RF>>[1],
  ): ReturnType<typeof RangeCalendar<Msg, RV, RF>> =>
    rangeCalendar(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          root: (element) => parts.root(withClass(element, slots.root)),
          heading: (element) => parts.heading(withClass(element, slots.heading)),
          previous: (element) => parts.previous(withClass(element, slots.previous)),
          next: (element) => parts.next(withClass(element, slots.next)),
          grid: (element) => parts.grid(withClass(element, slots.grid)),
          weekday: (part) =>
            parts.weekday({ ...part, element: withClass(part.element, slots.weekday) }),
          cell: (part) => parts.cell({ ...part, element: withClass(part.element, slots.cell) }),
          day: (part) => parts.day({ ...part, element: withClass(part.element, slots.day) }),
        }),
    });
};
