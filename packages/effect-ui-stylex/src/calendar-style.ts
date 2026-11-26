import type * as Grid from "./internal/calendar.ts";
import type { CheckedLayers } from "./internal/part.ts";
import type { PartReads, Supported } from "./internal/supported.ts";
import type { Calendar } from "@effect/ui-kit/Calendar";
import type * as Component from "@effect/ui/Component";

import { dayState, slotsOf } from "./internal/calendar.ts";
import { withClass } from "./internal/styled.ts";

/**
 * The state of the root, the heading and the grid, read from the data attributes @effect/ui-kit
 * writes on each.
 */
export interface State extends Grid.State {}

/** The state of `previous` and `next`, read from the data attribute @effect/ui-kit writes on each. */
export interface StepState extends Grid.StepState {}

/** A day's state, read from the data attributes @effect/ui-kit writes on its button. */
export interface DayState extends Grid.DayState {}

/**
 * Styles for each part of a Calendar. Pass the same object as `calendar` in the styles of a
 * DatePicker to give its calendar the same look.
 */
export interface Styles extends Grid.Styles<DayState> {}

// Everything this module reads from @effect/ui-kit's Calendar, which `Supported` checks the
// installed one still has: the parts it wraps and how each is applied.
type Reads = Readonly<{ Parts: PartReads<Styles, Grid.Applied> }>;

type Has = Readonly<{ Parts: Component.Headless.Parts<typeof Calendar> }>;

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Calendar", Before>;

/**
 * `Calendar` whose parts add the styles for their state as one class on the builder they get. Call
 * it once at module scope and use the result as you would `Calendar` in a view. Keep `Calendar`
 * itself for what names the component, such as `Story.parts`. Pass several styles objects to
 * layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  calendar: Supported<"Calendar", Has, Reads, typeof Calendar>,
  ...layers: Layers<List>
) => {
  const slots = slotsOf(layers, (styles: Styles) => styles, dayState);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof Calendar<Msg, RV, RF>>[0],
    options: Parameters<typeof Calendar<Msg, RV, RF>>[1],
  ): ReturnType<typeof Calendar<Msg, RV, RF>> =>
    calendar(h, {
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
