import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type { PartReads, Supported } from "./internal/supported.ts";
import type { DateField } from "@effect/ui-kit/DateField";
import type * as Component from "@effect/ui/Component";

import { inputState } from "./internal/date-field.ts";
import { slot, withClass } from "./internal/styled.ts";

/** The input's state, read from the data attributes @effect/ui-kit writes on it. */
export interface State {
  /** True with `data-disabled`: the `disabled` prop. The input also has the native `disabled`. */
  readonly disabled: boolean;
  /** True with `data-readonly`: the `readOnly` prop. The input also has the native `readonly`. */
  readonly readOnly: boolean;
  /** True with `data-required`: the `required` prop. The input also has the native `required`. */
  readonly required: boolean;
}

/** Styles for the one part of a DateField. */
export interface Styles {
  /**
   * The `<input>` the date is typed in. @effect/ui-kit draws it inside a `<span>` of its own
   * with `display: contents`, next to the hidden form input, so the input is laid out as a child
   * of the span's parent, and a `:first-child` or child combinator there sees the span. A
   * `Field`'s validity and focus are in `FieldStyle`'s `control` state, for an input drawn with
   * `dateField.input(field.control(h.input))`.
   */
  readonly input?: PartStyle<State>;
}

// Everything this module reads from @effect/ui-kit's DateField, which `Supported` checks the
// installed one still has: the part it wraps, applied to one builder.
type Reads = Readonly<{ Parts: PartReads<Styles> }>;

type Has = Readonly<{ Parts: Component.Headless.Parts<typeof DateField> }>;

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "DateField", Before>;

/**
 * `DateField` whose input adds the styles for its state as one class on the builder it gets.
 * Call it once at module scope and use the result as you would `DateField` in a view. Keep
 * `DateField` itself for what names the component, such as `Story.parts`. Pass several styles
 * objects to layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  dateField: Supported<"DateField", Has, Reads, typeof DateField>,
  ...layers: Layers<List>
) => {
  const input = slot(layers, inputState, (styles: Styles) => styles.input);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof DateField<Msg, RV, RF>>[0],
    options: Parameters<typeof DateField<Msg, RV, RF>>[1],
  ): ReturnType<typeof DateField<Msg, RV, RF>> =>
    dateField(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          input: (element) => parts.input(withClass(element, input)),
        }),
    });
};
