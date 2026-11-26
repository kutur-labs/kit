import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type { PartReads, Supported } from "./internal/supported.ts";
import type { Collapsible, CollapsibleTransitionStatus } from "@effect/ui-kit/Collapsible";
import type * as Component from "@effect/ui/Component";

import { has, transitionStatusOf, type TransitionStatus } from "./internal/state.ts";
import { slot, withClass, type Attributes } from "./internal/styled.ts";

/** The root's and the panel's state, read from the data attributes @effect/ui-kit writes on them. */
export interface State {
  /** True with `data-open`, false with `data-closed`: the `open` prop, not whether the panel still shows. */
  readonly open: boolean;
  /** True with `data-disabled`: the `disabled` prop. */
  readonly disabled: boolean;
  /**
   * `"starting"` with `data-starting-style`, for the first frame after the panel opens, and
   * `"ending"` with `data-ending-style`, while it closes. Put `transition*` on the base style and
   * the closed look, such as `height: 0`, on both. A panel that is open on the first render has
   * neither. Without a browser, as on the server, a panel that opens stays at `"starting"`.
   */
  readonly transitionStatus: TransitionStatus;
}

/** The trigger's state, read from the data attributes @effect/ui-kit writes on it. */
export interface TriggerState {
  /** True with `data-panel-open`: the `open` prop. */
  readonly panelOpen: boolean;
  /** True with `data-disabled`. The trigger also has the native `disabled`. */
  readonly disabled: boolean;
  /** The panel's transition: `"starting"` with `data-starting-style`, `"ending"` with `data-ending-style`. */
  readonly transitionStatus: TransitionStatus;
}

/** Styles for each part of a Collapsible. */
export interface Styles {
  /** The element around the trigger and the panel. */
  readonly root?: PartStyle<State>;
  /** The `<button>` that opens and closes the panel. */
  readonly trigger?: PartStyle<TriggerState>;
  /**
   * The element with the content. @effect/ui-kit writes `--collapsible-panel-height` and
   * `--collapsible-panel-width` on it, in pixels while it opens or closes and `auto` otherwise:
   * set `height: var(--collapsible-panel-height)` with `overflow: hidden` and a transition on
   * `height`. It waits for the panel's own transitions and animations before it removes it.
   *
   * It also writes `animation-name: none` inline on a panel that is open on the first render or
   * has not been measured yet, and `transition-duration: 0s` and `animation-duration: 0s` on one
   * that find-in-page opened, so your values for those three do not apply then.
   *
   * With `hiddenUntilFound`, a closed panel has `transitionStatus: "starting"` and
   * `hidden="until-found"`. When the browser reveals a match in it, @effect/ui-kit removes
   * `data-starting-style` in the browser before the next render, which no state follows: put the
   * closed look of such a panel under `":is([data-starting-style])"`. With `keepMounted: "css"`
   * a closed panel has no `hidden`, and your styles hide it.
   */
  readonly panel?: PartStyle<State>;
}

// Everything this module reads from @effect/ui-kit's Collapsible, which `Supported` checks the
// installed one still has: the parts it wraps, each applied to one builder, and the values of the
// transition status its states hold.
type Reads = Readonly<{
  Parts: PartReads<Styles>;
  Values: Readonly<{ transitionStatus: TransitionStatus }>;
}>;

type Has = Readonly<{
  Parts: Component.Headless.Parts<typeof Collapsible>;
  Values: Readonly<{ transitionStatus: CollapsibleTransitionStatus }>;
}>;

const stateOf = (attributes: Attributes): State => ({
  open: has(attributes, "data-open"),
  disabled: has(attributes, "data-disabled"),
  transitionStatus: transitionStatusOf(attributes),
});

const triggerState = (attributes: Attributes): TriggerState => ({
  panelOpen: has(attributes, "data-panel-open"),
  disabled: has(attributes, "data-disabled"),
  transitionStatus: transitionStatusOf(attributes),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Collapsible", Before>;

/**
 * `Collapsible` whose parts add the styles for their state as one class on the builder they get.
 * Call it once at module scope and use the result as you would `Collapsible` in a view. Keep
 * `Collapsible` itself for what names the component, such as `Story.parts`. Pass several styles
 * objects to layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  collapsible: Supported<"Collapsible", Has, Reads, typeof Collapsible>,
  ...layers: Layers<List>
) => {
  const root = slot(layers, stateOf, (styles: Styles) => styles.root);
  const trigger = slot(layers, triggerState, (styles: Styles) => styles.trigger);
  const panel = slot(layers, stateOf, (styles: Styles) => styles.panel);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof Collapsible<Msg, RV, RF>>[0],
    options: Parameters<typeof Collapsible<Msg, RV, RF>>[1],
  ): ReturnType<typeof Collapsible<Msg, RV, RF>> =>
    collapsible(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          root: (element) => parts.root(withClass(element, root)),
          trigger: (element) => parts.trigger(withClass(element, trigger)),
          panel: (element) => parts.panel(withClass(element, panel)),
        }),
    });
};
