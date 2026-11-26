import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type { Supported } from "./internal/supported.ts";
import type { Input } from "@effect/ui-kit/Input";

import { has } from "./internal/state.ts";
import { slot, withClass, type Attributes, type Styled } from "./internal/styled.ts";

/** An input's state, read from the data attribute @effect/ui-kit writes on it. */
export interface State {
  /**
   * True with `data-disabled`: the `disabled` prop is set. The input also has the native
   * `disabled`, so `:disabled` matches it too. `readonly`, `required` and the validity are yours
   * to set on the element and match with a pseudo-class.
   */
  readonly disabled: boolean;
}

/** Styles for the one element of an Input. */
export interface Styles {
  /** The `<input>` that `Input` returns: `h.input`, or the `element` option. */
  readonly root?: PartStyle<State>;
}

// Everything this module reads from @effect/ui-kit's Input, which `Supported` checks the installed
// one still has: the builder it hooks when the app passes none, and the option it passes the
// hooked builder as.
type Reads = Readonly<{
  Helper: Readonly<{ input: object }>;
  Options: Readonly<{ element?: object | undefined }>;
}>;

type Has = Readonly<{
  Helper: Parameters<typeof Input<never>>[0];
  Options: Parameters<typeof Input<never>>[1];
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
> = CheckedLayers<List, Styles, "Input", Before>;

/**
 * `Input` with the styles for its state as one class on the element it returns. Call it once at
 * module scope and use the result as you would `Input`. Pass several styles objects to layer
 * them: later ones win property by property. It takes @effect/ui-kit's `Input`, not a styled one.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  input: Supported<"Input", Has, Reads, typeof Input>,
  ...layers: Layers<List>
) => {
  const root = slot(layers, stateOf, (styles: Styles) => styles.root);

  const call = <Msg, R = never>(
    h: Parameters<typeof Input<Msg, R>>[0],
    options: Parameters<typeof Input<Msg, R>>[1],
  ): ReturnType<typeof Input<Msg, R>> =>
    input(h, { ...options, element: withClass(options.element ?? h.input, root) });

  // SAFETY: `Styled` adds an optional mark that exists as a type only.
  return call as Styled<typeof call>;
};
