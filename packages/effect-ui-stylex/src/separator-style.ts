import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type { Supported } from "./internal/supported.ts";
import type { Separator, SeparatorProps } from "@effect/ui-kit/Separator";

import { oneOf } from "./internal/state.ts";
import { slot, withClass, type Attributes, type Styled } from "./internal/styled.ts";

// The values @effect/ui-kit gives `data-orientation`, its default first. `State` takes its type
// from them, so it promises no value the reader below cannot return, and `Reads` holds them
// against the installed @effect/ui-kit's.
const orientations = ["horizontal", "vertical"] as const;

/** A separator's state, read from the data attribute @effect/ui-kit writes on it. */
export interface State {
  /**
   * `data-orientation`: the `orientation` prop, `"horizontal"` unless set. It names the line the
   * separator draws, so a `"vertical"` one stands between items laid out in a row.
   */
  readonly orientation: (typeof orientations)[number];
}

/** Styles for the one element of a Separator. */
export interface Styles {
  /**
   * The `<div>` that `Separator` returns: `h.div`, or the `element` option. It has
   * `role="separator"`, unless the element you pass has `role="none"` or `"presentation"`.
   */
  readonly root?: PartStyle<State>;
}

// Everything this module reads from @effect/ui-kit's Separator, which `Supported` checks the
// installed one still has: the builder it hooks when the app passes none, the option it passes
// the hooked builder as, and the values of the orientation its State holds.
type Reads = Readonly<{
  Helper: Readonly<{ div: object }>;
  Options: Readonly<{ element?: object | undefined }>;
  Values: Readonly<Pick<State, "orientation">>;
}>;

type Has = Readonly<{
  Helper: Parameters<typeof Separator<never>>[0];
  Options: NonNullable<Parameters<typeof Separator<never>>[1]>;
  Values: Readonly<{ orientation: NonNullable<SeparatorProps["orientation"]> }>;
}>;

const stateOf = (attributes: Attributes): State => ({
  orientation: oneOf(attributes, "data-orientation", orientations),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Separator", Before>;

/**
 * `Separator` with the styles for its state as one class on the element it returns. Call it once
 * at module scope and use the result as you would `Separator`. Pass several styles objects to
 * layer them: later ones win property by property. It takes @effect/ui-kit's `Separator`, not a
 * styled one.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  separator: Supported<"Separator", Has, Reads, typeof Separator>,
  ...layers: Layers<List>
) => {
  const root = slot(layers, stateOf, (styles: Styles) => styles.root);

  const call = <Msg, R = never>(
    h: Parameters<typeof Separator<Msg, R>>[0],
    options: NonNullable<Parameters<typeof Separator<Msg, R>>[1]> = {},
  ): ReturnType<typeof Separator<Msg, R>> =>
    separator(h, { ...options, element: withClass(options.element ?? h.div, root) });

  // SAFETY: `Styled` adds an optional mark that exists as a type only.
  return call as Styled<typeof call>;
};
