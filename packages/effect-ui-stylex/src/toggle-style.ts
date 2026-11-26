import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type { Supported } from "./internal/supported.ts";
import type { Toggle } from "@effect/ui-kit/Toggle";

import { has } from "./internal/state.ts";
import { slot, withClass, type Attributes, type Styled } from "./internal/styled.ts";

/** A toggle's state, read from the data attributes @effect/ui-kit writes on it. */
export interface State {
  /** True with `data-pressed`: the `pressed` prop. The button has `aria-pressed` in both states. */
  readonly pressed: boolean;
  /**
   * True with `data-disabled`: the `disabled` prop is set. The button also has the native
   * `disabled`, so it leaves the tab order and `:disabled` matches it too.
   */
  readonly disabled: boolean;
}

/** Styles for the one element of a Toggle. */
export interface Styles {
  /** The `<button>` that `Toggle` returns: `h.button`, or the `element` option. */
  readonly root?: PartStyle<State>;
}

// Everything this module reads from @effect/ui-kit's Toggle, which `Supported` checks the
// installed one still has: the builder it hooks when the app passes none, and the option it passes
// the hooked builder as.
type Reads = Readonly<{
  Helper: Readonly<{ button: object }>;
  Options: Readonly<{ element?: object | undefined }>;
}>;

type Has = Readonly<{
  Helper: Parameters<typeof Toggle<never>>[0];
  Options: Parameters<typeof Toggle<never>>[1];
}>;

const stateOf = (attributes: Attributes): State => ({
  pressed: has(attributes, "data-pressed"),
  disabled: has(attributes, "data-disabled"),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Toggle", Before>;

/**
 * `Toggle` with the styles for its state as one class on the element it returns. Call it once at
 * module scope and use the result as you would `Toggle`. Pass several styles objects to layer
 * them: later ones win property by property. It takes @effect/ui-kit's `Toggle`, not a styled one.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  toggle: Supported<"Toggle", Has, Reads, typeof Toggle>,
  ...layers: Layers<List>
) => {
  const root = slot(layers, stateOf, (styles: Styles) => styles.root);

  const call = <Msg, R = never>(
    h: Parameters<typeof Toggle<Msg, R>>[0],
    options: Parameters<typeof Toggle<Msg, R>>[1],
  ): ReturnType<typeof Toggle<Msg, R>> =>
    toggle(h, { ...options, element: withClass(options.element ?? h.button, root) });

  // SAFETY: `Styled` adds an optional mark that exists as a type only.
  return call as Styled<typeof call>;
};
