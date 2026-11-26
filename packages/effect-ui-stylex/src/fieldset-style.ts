import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type { PartReads, Supported } from "./internal/supported.ts";
import type { Fieldset } from "@effect/ui-kit/Fieldset";
import type * as Component from "@effect/ui/Component";

import { has } from "./internal/state.ts";
import { slot, withClass, type Attributes } from "./internal/styled.ts";

/**
 * A fieldset's state, read from the data attribute @effect/ui-kit writes on the root and the
 * legend alike.
 */
export interface State {
  /**
   * True with `data-disabled`: the `disabled` prop of this fieldset, or of a fieldset around it,
   * is set. The root also has the native `disabled`, which disables every control inside it.
   */
  readonly disabled: boolean;
}

/** Styles for each part of a Fieldset. */
export interface Styles {
  /** The `<fieldset>` around the legend and the fields. */
  readonly root?: PartStyle<State>;
  /** The element that names the fieldset, usually a `<div>`. */
  readonly legend?: PartStyle<State>;
}

// Everything this module reads from @effect/ui-kit's Fieldset, which `Supported` checks the
// installed one still has: the parts it wraps, each applied to one builder.
type Reads = Readonly<{ Parts: PartReads<Styles> }>;

type Has = Readonly<{ Parts: Component.Headless.Parts<typeof Fieldset> }>;

const stateOf = (attributes: Attributes): State => ({
  disabled: has(attributes, "data-disabled"),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Fieldset", Before>;

/**
 * `Fieldset` whose parts add the styles for the fieldset's state as one class on the builder they
 * get. Call it once at module scope and use the result as you would `Fieldset` in a view. Keep
 * `Fieldset` itself for what names the component, such as `Story.parts`. Pass several styles
 * objects to layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  fieldset: Supported<"Fieldset", Has, Reads, typeof Fieldset>,
  ...layers: Layers<List>
) => {
  const root = slot(layers, stateOf, (styles: Styles) => styles.root);
  const legend = slot(layers, stateOf, (styles: Styles) => styles.legend);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof Fieldset<Msg, RV, RF>>[0],
    options: Parameters<typeof Fieldset<Msg, RV, RF>>[1],
  ): ReturnType<typeof Fieldset<Msg, RV, RF>> =>
    fieldset(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          root: (element) => parts.root(withClass(element, root)),
          legend: (element) => parts.legend(withClass(element, legend)),
        }),
    });
};
