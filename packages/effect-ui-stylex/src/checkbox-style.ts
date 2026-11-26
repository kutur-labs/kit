import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type { PartReads, Supported } from "./internal/supported.ts";
import type { Checkbox } from "@effect/ui-kit/Checkbox";
import type * as Component from "@effect/ui/Component";

import { has } from "./internal/state.ts";
import { slot, withClass, type Attributes } from "./internal/styled.ts";

/**
 * A checkbox's state, read from the data attributes @effect/ui-kit writes on the root and the
 * indicator alike. Inside a `CheckboxGroup` it is what the group decided.
 */
export interface State {
  /**
   * True with `data-checked`, false with `data-unchecked`. An indeterminate checkbox has neither
   * attribute, so this is false while `indeterminate` is true, whatever the `checked` prop says.
   */
  readonly checked: boolean;
  /**
   * True with `data-indeterminate`: the `indeterminate` prop is set, or the checkbox is the
   * parent of a group in which some members are ticked and some are not.
   */
  readonly indeterminate: boolean;
  /**
   * True with `data-disabled`: the `disabled` prop, or the group's. The root also has the native
   * `disabled`, so it leaves the tab order. A disabled `Field` whose control the root is drawn on
   * disables the button without this flag: pass the checkbox `disabled: field.disabled` too.
   */
  readonly disabled: boolean;
  /** True with `data-readonly`. The checkbox stays focusable and ignores clicks. */
  readonly readOnly: boolean;
  /** True with `data-required`. It does not block the form's submission. */
  readonly required: boolean;
}

/** The root's state. */
export interface RootState extends State {
  /** True with `data-parent`: the `parent` prop is set, for the parent checkbox of a group. */
  readonly parent: boolean;
}

/** Styles for each part of a Checkbox. */
export interface Styles {
  /** The `<button role="checkbox">`. @effect/ui-kit adds the hidden form input inside it. */
  readonly root?: PartStyle<RootState>;
  /**
   * The `<span>` inside the root, which @effect/ui-kit hides from screen readers. It stays in the
   * DOM while the checkbox is unchecked: hide it unless `state.checked || state.indeterminate`.
   */
  readonly indicator?: PartStyle<State>;
}

// Everything this module reads from @effect/ui-kit's Checkbox, which `Supported` checks the
// installed one still has: the parts it wraps, each applied to one builder.
type Reads = Readonly<{ Parts: PartReads<Styles> }>;

type Has = Readonly<{ Parts: Component.Headless.Parts<typeof Checkbox> }>;

const stateOf = (attributes: Attributes): State => ({
  checked: has(attributes, "data-checked"),
  indeterminate: has(attributes, "data-indeterminate"),
  disabled: has(attributes, "data-disabled"),
  readOnly: has(attributes, "data-readonly"),
  required: has(attributes, "data-required"),
});

const rootState = (attributes: Attributes): RootState => ({
  ...stateOf(attributes),
  parent: has(attributes, "data-parent"),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Checkbox", Before>;

/**
 * `Checkbox` whose parts add the styles for their state as one class on the builder they get.
 * Call it once at module scope and use the result as you would `Checkbox` in a view. Keep
 * `Checkbox` itself for what names the component, such as `Story.parts`. Pass several styles
 * objects to layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  checkbox: Supported<"Checkbox", Has, Reads, typeof Checkbox>,
  ...layers: Layers<List>
) => {
  const root = slot(layers, rootState, (styles: Styles) => styles.root);
  const indicator = slot(layers, stateOf, (styles: Styles) => styles.indicator);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof Checkbox<Msg, RV, RF>>[0],
    options: Parameters<typeof Checkbox<Msg, RV, RF>>[1],
  ): ReturnType<typeof Checkbox<Msg, RV, RF>> =>
    checkbox(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          root: (element) => parts.root(withClass(element, root)),
          indicator: (element) => parts.indicator(withClass(element, indicator)),
        }),
    });
};
