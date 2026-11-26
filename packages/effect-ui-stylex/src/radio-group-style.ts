import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type { PartReads, Supported, WithOptions } from "./internal/supported.ts";
import type { RadioGroup } from "@effect/ui-kit/RadioGroup";
import type * as Component from "@effect/ui/Component";

import { has, transitionStatusOf, type TransitionStatus } from "./internal/state.ts";
import { slot, withClass, type Attributes } from "./internal/styled.ts";

/** The root's state, read from the data attributes @effect/ui-kit writes on it. */
export interface RootState {
  /** True with `data-disabled`: the group's `disabled` prop. The root has `aria-disabled`. */
  readonly disabled: boolean;
  /** True with `data-readonly`: the group's `readOnly` prop. */
  readonly readOnly: boolean;
  /** True with `data-required`: the `required` prop. It does not block the form's submission. */
  readonly required: boolean;
}

/** A radio's state, read from the data attributes @effect/ui-kit writes on it. */
export interface RadioState extends RootState {
  /** True with `data-checked`, false with `data-unchecked`: the radio's `value` is the `value` prop. */
  readonly checked: boolean;
  /**
   * True with `data-disabled`: the group's `disabled` prop or the item's own. The radio also has
   * the native `disabled`, so arrow keys skip it.
   */
  readonly disabled: boolean;
  /**
   * True with `data-readonly`: the group's `readOnly` prop or the item's own. The radio stays
   * focusable and cannot be picked.
   */
  readonly readOnly: boolean;
}

/** An indicator's state: its radio's, and where it is in its own transition. */
export interface IndicatorState extends RadioState {
  /**
   * `"starting"` with `data-starting-style`, for the first frame after its radio becomes
   * checked, and `"ending"` with `data-ending-style`, while it stays drawn after its radio
   * became unchecked. Put `transition*` on the base style and the hidden look on both.
   * @effect/ui-kit waits for the indicator's own transitions before it removes it. The indicator
   * of the radio that is checked on the first render has neither. Without a browser, as on the
   * server, an indicator whose radio becomes checked stays at `"starting"`.
   */
  readonly transitionStatus: TransitionStatus;
}

/** Styles for each part of a RadioGroup. */
export interface Styles {
  /** The `<div role="radiogroup">` around the radios. @effect/ui-kit adds the hidden form input inside it. */
  readonly root?: PartStyle<RootState>;
  /** Each `<button role="radio">`. Style focus with `':focus-visible'`. */
  readonly radio?: PartStyle<RadioState>;
  /**
   * The `<span>` inside a radio, which @effect/ui-kit hides from screen readers. It is drawn
   * while its radio is checked and while it plays its exit. With `keepMounted` it is always
   * drawn: hide it unless `state.checked`.
   */
  readonly indicator?: PartStyle<IndicatorState>;
}

// Everything this module reads from @effect/ui-kit's RadioGroup, which `Supported` checks the
// installed one still has: the parts it wraps and how each is applied.
type Reads = Readonly<{
  Parts: PartReads<
    Styles,
    Readonly<{ radio: WithOptions<"value">; indicator: WithOptions<"value"> }>
  >;
}>;

type Has = Readonly<{ Parts: Component.Headless.Parts<typeof RadioGroup> }>;

const rootState = (attributes: Attributes): RootState => ({
  disabled: has(attributes, "data-disabled"),
  readOnly: has(attributes, "data-readonly"),
  required: has(attributes, "data-required"),
});

const radioState = (attributes: Attributes): RadioState => ({
  ...rootState(attributes),
  checked: has(attributes, "data-checked"),
});

const indicatorState = (attributes: Attributes): IndicatorState => ({
  ...radioState(attributes),
  transitionStatus: transitionStatusOf(attributes),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "RadioGroup", Before>;

/**
 * `RadioGroup` whose parts add the styles for their state as one class on the builder they get.
 * Call it once at module scope and use the result as you would `RadioGroup` in a view. Keep
 * `RadioGroup` itself for what names the component, such as `Story.parts`. Pass several styles
 * objects to layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  radioGroup: Supported<"RadioGroup", Has, Reads, typeof RadioGroup>,
  ...layers: Layers<List>
) => {
  const root = slot(layers, rootState, (styles: Styles) => styles.root);
  const radio = slot(layers, radioState, (styles: Styles) => styles.radio);
  const indicator = slot(layers, indicatorState, (styles: Styles) => styles.indicator);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof RadioGroup<Msg, RV, RF>>[0],
    options: Parameters<typeof RadioGroup<Msg, RV, RF>>[1],
  ): ReturnType<typeof RadioGroup<Msg, RV, RF>> =>
    radioGroup(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          root: (element) => parts.root(withClass(element, root)),
          radio: (part) => parts.radio({ ...part, element: withClass(part.element, radio) }),
          indicator: (part) =>
            parts.indicator({ ...part, element: withClass(part.element, indicator) }),
        }),
    });
};
