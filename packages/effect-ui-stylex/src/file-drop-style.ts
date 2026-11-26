import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type { PartReads, Supported } from "./internal/supported.ts";
import type { FileDrop } from "@effect/ui-kit/FileDrop";
import type * as Component from "@effect/ui/Component";

import { has } from "./internal/state.ts";
import { slot, withClass, type Attributes } from "./internal/styled.ts";

/** The trigger's state, read from the data attributes @effect/ui-kit writes on it. */
export interface TriggerState {
  /**
   * True with `data-disabled`: the `disabled` prop is set. The trigger also has the native
   * `disabled`; the root ignores drags and drops and stays a drop target, so the browser does not
   * open a dropped file.
   */
  readonly disabled: boolean;
}

/** The root's state, read from the data attributes @effect/ui-kit writes on it. */
export interface State extends TriggerState {
  /**
   * True with `data-drag-over`: files are being dragged over the root. Never true while
   * `disabled` is.
   */
  readonly dragOver: boolean;
}

/** Styles for each part of a FileDrop. */
export interface Styles {
  /** The drop zone: any element, usually a `<div>` around the trigger. */
  readonly root?: PartStyle<State>;
  /**
   * The `<button>` that opens the browser's file picker. Drawn on the root's own element,
   * `fileDrop.root(fileDrop.trigger(h.button))`, the root's styles win over these.
   */
  readonly trigger?: PartStyle<TriggerState>;
}

// Everything this module reads from @effect/ui-kit's FileDrop, which `Supported` checks the
// installed one still has: the parts it wraps, each applied to one builder.
type Reads = Readonly<{ Parts: PartReads<Styles> }>;

type Has = Readonly<{ Parts: Component.Headless.Parts<typeof FileDrop> }>;

const triggerState = (attributes: Attributes): TriggerState => ({
  disabled: has(attributes, "data-disabled"),
});

const stateOf = (attributes: Attributes): State => ({
  ...triggerState(attributes),
  dragOver: has(attributes, "data-drag-over"),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "FileDrop", Before>;

/**
 * `FileDrop` whose parts add the styles for their state as one class on the builder they get.
 * Call it once at module scope and use the result as you would `FileDrop` in a view. Keep
 * `FileDrop` itself for what names the component, such as `Story.parts`. Pass several styles
 * objects to layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  fileDrop: Supported<"FileDrop", Has, Reads, typeof FileDrop>,
  ...layers: Layers<List>
) => {
  const root = slot(layers, stateOf, (styles: Styles) => styles.root);
  const trigger = slot(layers, triggerState, (styles: Styles) => styles.trigger);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof FileDrop<Msg, RV, RF>>[0],
    options: Parameters<typeof FileDrop<Msg, RV, RF>>[1],
  ): ReturnType<typeof FileDrop<Msg, RV, RF>> =>
    fileDrop(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          root: (element) => parts.root(withClass(element, root)),
          trigger: (element) => parts.trigger(withClass(element, trigger)),
        }),
    });
};
