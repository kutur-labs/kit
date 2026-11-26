import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type { Supported } from "./internal/supported.ts";
import type { Button } from "@effect/ui-kit/Button";

import { has } from "./internal/state.ts";
import { slot, withClass, type Attributes, type Styled } from "./internal/styled.ts";

/** A button's state, read from the data attributes @effect/ui-kit writes on it. */
export interface State {
  /**
   * True with `data-disabled`: the `disabled` prop is set. With `focusableWhenDisabled` the button
   * has `aria-disabled` in place of the native `disabled`, so `:disabled` does not match it.
   */
  readonly disabled: boolean;
}

/** Styles for the one element of a Button. */
export interface Styles {
  /** The `<button>` that `Button` returns: `h.button`, or the `element` option. */
  readonly root?: PartStyle<State>;
}

// Everything this module reads from @effect/ui-kit's Button, which `Supported` checks the
// installed one still has: the builder it hooks when the app passes none, and the option it passes
// the hooked builder as.
type Reads = Readonly<{
  Helper: Readonly<{ button: object }>;
  Options: Readonly<{ element?: object | undefined }>;
}>;

type Has = Readonly<{
  Helper: Parameters<typeof Button<never>>[0];
  Options: NonNullable<Parameters<typeof Button<never>>[1]>;
}>;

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
> = CheckedLayers<List, Styles, "Button", Before>;

/**
 * `Button` with the styles for its state as one class on the element it returns. Call it once at
 * module scope and use the result as you would `Button`. Pass several styles objects to layer
 * them: later ones win property by property. It takes @effect/ui-kit's `Button`, not a styled one.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  button: Supported<"Button", Has, Reads, typeof Button>,
  ...layers: Layers<List>
) => {
  const root = slot(layers, stateOf, (styles: Styles) => styles.root);

  const call = <Msg, R = never>(
    h: Parameters<typeof Button<Msg, R>>[0],
    options: NonNullable<Parameters<typeof Button<Msg, R>>[1]> = {},
  ): ReturnType<typeof Button<Msg, R>> =>
    button(h, { ...options, element: withClass(options.element ?? h.button, root) });

  // SAFETY: `Styled` adds an optional mark that exists as a type only.
  return call as Styled<typeof call>;
};
