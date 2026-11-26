import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type { PartReads, Supported } from "./internal/supported.ts";
import type { CheckboxGroup } from "@effect/ui-kit/CheckboxGroup";
import type * as Component from "@effect/ui/Component";

import { has } from "./internal/state.ts";
import { slot, withClass, type Attributes } from "./internal/styled.ts";

/** A checkbox group's state, read from the data attribute @effect/ui-kit writes on the root. */
export interface State {
  /**
   * True with `data-disabled`: the group's `disabled` prop is set. On a root that is also a
   * Field's group, `checkboxGroup.root(field.group(h.div))`, the attribute is the group's, written
   * over the field's: pass the group `disabled: field.disabled` for both to agree.
   */
  readonly disabled: boolean;
}

/** Styles for the one part of a CheckboxGroup. Its checkboxes are CheckboxStyle's to style. */
export interface Styles {
  /** The element with `role="group"` around the checkboxes, usually a `<div>`. */
  readonly root?: PartStyle<State>;
}

// Everything this module reads from @effect/ui-kit's CheckboxGroup, which `Supported` checks the
// installed one still has: the part it wraps, applied to one builder.
type Reads = Readonly<{ Parts: PartReads<Styles> }>;

type Has = Readonly<{ Parts: Component.Headless.Parts<typeof CheckboxGroup> }>;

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
> = CheckedLayers<List, Styles, "CheckboxGroup", Before>;

/**
 * `CheckboxGroup` whose root adds the styles for the group's state as one class on the builder it
 * gets. Call it once at module scope and use the result as you would `CheckboxGroup` in a view.
 * Keep `CheckboxGroup` itself for what names the component, such as `Story.parts` and the owner a
 * `$.send` names. Pass several styles objects to layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  checkboxGroup: Supported<"CheckboxGroup", Has, Reads, typeof CheckboxGroup>,
  ...layers: Layers<List>
) => {
  const root = slot(layers, stateOf, (styles: Styles) => styles.root);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof CheckboxGroup<Msg, RV, RF>>[0],
    options: Parameters<typeof CheckboxGroup<Msg, RV, RF>>[1],
  ): ReturnType<typeof CheckboxGroup<Msg, RV, RF>> =>
    checkboxGroup(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          root: (element) => parts.root(withClass(element, root)),
        }),
    });
};
