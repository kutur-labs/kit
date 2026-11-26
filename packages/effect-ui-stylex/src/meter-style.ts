import type { CheckedLayers, StatelessPart } from "./internal/part.ts";
import type { PartReads, Supported } from "./internal/supported.ts";
import type { Meter } from "@effect/ui-kit/Meter";
import type * as Component from "@effect/ui/Component";

import { staticSlot, withClass } from "./internal/styled.ts";

/**
 * Styles for each part of a Meter. @effect/ui-kit writes no data attribute on any of them, so
 * each part has one class: for a look that follows the value, read `percentage` from the parts
 * object in the view and pick a class of your own with `sx`.
 */
export interface Styles {
  /** The `<div role="meter">` around the other parts. */
  readonly root?: StatelessPart;
  /** The `<span>` that names the meter. */
  readonly label?: StatelessPart;
  /** The `<span>` with the value's text, the percentage unless `valueText` is set. */
  readonly value?: StatelessPart;
  /** The `<div>` the indicator fills. Set the bar's height here: the indicator inherits it. */
  readonly track?: StatelessPart;
  /**
   * The `<div>` inside the track that shows the value. @effect/ui-kit writes its `width`, the
   * value's share of the range, with `height: inherit` and `inset-inline-start: 0` inline, so it
   * takes none of them: style its color. For a vertical meter or a ring, draw an element of your
   * own from `percentage` instead of this part.
   */
  readonly indicator?: StatelessPart;
}

// Everything this module reads from @effect/ui-kit's Meter, which `Supported` checks the installed
// one still has: the parts it wraps, each applied to one builder.
type Reads = Readonly<{ Parts: PartReads<Styles> }>;

type Has = Readonly<{ Parts: Component.Headless.Parts<typeof Meter> }>;

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Meter", Before>;

/**
 * `Meter` whose parts add their styles as one class on the builder they get. Call it once at
 * module scope and use the result as you would `Meter` in a view. Keep `Meter` itself for what
 * names the component, such as `Story.parts`. Pass several styles objects to layer them: later
 * ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  meter: Supported<"Meter", Has, Reads, typeof Meter>,
  ...layers: Layers<List>
) => {
  const root = staticSlot(layers, (styles: Styles) => styles.root);
  const label = staticSlot(layers, (styles: Styles) => styles.label);
  const value = staticSlot(layers, (styles: Styles) => styles.value);
  const track = staticSlot(layers, (styles: Styles) => styles.track);
  const indicator = staticSlot(layers, (styles: Styles) => styles.indicator);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof Meter<Msg, RV, RF>>[0],
    options: Parameters<typeof Meter<Msg, RV, RF>>[1],
  ): ReturnType<typeof Meter<Msg, RV, RF>> =>
    meter(h, {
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
