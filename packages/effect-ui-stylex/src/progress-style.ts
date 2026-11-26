import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type { PartReads, Supported } from "./internal/supported.ts";
import type { Progress } from "@effect/ui-kit/Progress";
import type * as Component from "@effect/ui/Component";

import { has } from "./internal/state.ts";
import { slot, withClass, type Attributes } from "./internal/styled.ts";

/**
 * The state of every part of a Progress, read from the data attributes @effect/ui-kit writes on
 * each. Exactly one of the three is true.
 */
export interface State {
  /** True with `data-progressing`: the value is known and below `max`. */
  readonly progressing: boolean;
  /** True with `data-complete`: the value is `max` or above. */
  readonly complete: boolean;
  /** True with `data-indeterminate`: the value is `null`, or not a finite number. */
  readonly indeterminate: boolean;
}

/** Styles for each part of a Progress. */
export interface Styles {
  /** The `<div role="progressbar">` around the other parts. */
  readonly root?: PartStyle<State>;
  /** The `<span>` that names the bar. */
  readonly label?: PartStyle<State>;
  /**
   * The `<span>` with the value's text: `valueText`, or the percentage while the value is known.
   * It is empty while indeterminate without a `valueText`.
   */
  readonly value?: PartStyle<State>;
  /** The `<div>` the indicator fills. Set the bar's height here: the indicator inherits it. */
  readonly track?: PartStyle<State>;
  /**
   * The `<div>` inside the track that shows the value. While the value is known, @effect/ui-kit
   * writes its `width`, the value's share of the range, with `height: inherit` and
   * `inset-inline-start: 0` inline, and your values for those three do not apply. While
   * `state.indeterminate` it writes none of them: give the indicator a size and an animation
   * there. For a vertical bar or a ring, draw an element of your own from `percentage` instead of
   * this part.
   */
  readonly indicator?: PartStyle<State>;
}

// Everything this module reads from @effect/ui-kit's Progress, which `Supported` checks the
// installed one still has: the parts it wraps, each applied to one builder.
type Reads = Readonly<{ Parts: PartReads<Styles> }>;

type Has = Readonly<{ Parts: Component.Headless.Parts<typeof Progress> }>;

const stateOf = (attributes: Attributes): State => ({
  progressing: has(attributes, "data-progressing"),
  complete: has(attributes, "data-complete"),
  indeterminate: has(attributes, "data-indeterminate"),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Progress", Before>;

/**
 * `Progress` whose parts add the styles for their state as one class on the builder they get.
 * Call it once at module scope and use the result as you would `Progress` in a view. Keep
 * `Progress` itself for what names the component, such as `Story.parts`. Pass several styles
 * objects to layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  progress: Supported<"Progress", Has, Reads, typeof Progress>,
  ...layers: Layers<List>
) => {
  const root = slot(layers, stateOf, (styles: Styles) => styles.root);
  const label = slot(layers, stateOf, (styles: Styles) => styles.label);
  const value = slot(layers, stateOf, (styles: Styles) => styles.value);
  const track = slot(layers, stateOf, (styles: Styles) => styles.track);
  const indicator = slot(layers, stateOf, (styles: Styles) => styles.indicator);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof Progress<Msg, RV, RF>>[0],
    options: Parameters<typeof Progress<Msg, RV, RF>>[1],
  ): ReturnType<typeof Progress<Msg, RV, RF>> =>
    progress(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          root: (element) => parts.root(withClass(element, root)),
          label: (element) => parts.label(withClass(element, label)),
          value: (element) => parts.value(withClass(element, value)),
          track: (element) => parts.track(withClass(element, track)),
          indicator: (element) => parts.indicator(withClass(element, indicator)),
        }),
    });
};
