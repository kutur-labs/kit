import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type { PartReads, Supported, Typed } from "./internal/supported.ts";
import type { Switch, SwitchButton, SwitchParts, SwitchSpan } from "@effect/ui-kit/Switch";
import type * as View from "@effect/ui/View";

import { has } from "./internal/state.ts";
import { slot, withClass, type Attributes, type Styled } from "./internal/styled.ts";

/**
 * A switch's state, read from the data attributes @effect/ui-kit writes on the root and the thumb
 * alike.
 */
export interface State {
  /** True with `data-checked`, false with `data-unchecked`: the `checked` prop. */
  readonly checked: boolean;
  /** True with `data-disabled`. The root also has the native `disabled`, so it leaves the tab order. */
  readonly disabled: boolean;
  /** True with `data-readonly`. The switch stays focusable and ignores clicks. */
  readonly readOnly: boolean;
  /** True with `data-required`. It does not block the form's submission. */
  readonly required: boolean;
}

/** Styles for each part of a Switch. */
export interface Styles {
  /** The `<button role="switch">`. @effect/ui-kit adds the hidden form input inside it. */
  readonly root?: PartStyle<State>;
  /** The `<span>` drawn inside the root, which @effect/ui-kit hides from screen readers. */
  readonly thumb?: PartStyle<State>;
}

// Everything this module reads from @effect/ui-kit's Switch, which `Supported` checks the
// installed one still has: the parts it wraps, each applied to one builder of the part's own type.
type Reads = Readonly<{
  Parts: PartReads<
    Styles,
    Readonly<{ root: Typed<SwitchButton<never>>; thumb: Typed<SwitchSpan<never>> }>
  >;
}>;

type Has = Readonly<{ Parts: SwitchParts<never> }>;

const stateOf = (attributes: Attributes): State => ({
  checked: has(attributes, "data-checked"),
  disabled: has(attributes, "data-disabled"),
  readOnly: has(attributes, "data-readonly"),
  required: has(attributes, "data-required"),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Switch", Before>;

/**
 * `Switch` whose parts add the styles for the switch's state as one class on the builder they
 * get. Call it once at module scope and use the result as you would `Switch`. Pass several styles
 * objects to layer them: later ones win property by property. It takes @effect/ui-kit's `Switch`,
 * not a styled one.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  switchView: Supported<"Switch", Has, Reads, typeof Switch>,
  ...layers: Layers<List>
) => {
  const root = slot(layers, stateOf, (styles: Styles) => styles.root);
  const thumb = slot(layers, stateOf, (styles: Styles) => styles.thumb);

  const call = <Msg, A extends View.Content<Msg, unknown>>(
    h: Parameters<typeof Switch<Msg, A>>[0],
    options: Parameters<typeof Switch<Msg, A>>[1],
  ): A =>
    switchView(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          root: (element) => parts.root(withClass(element, root)),
          thumb: (element) => parts.thumb(withClass(element, thumb)),
        }),
    });

  // SAFETY: `Styled` adds an optional mark that exists as a type only.
  return call as Styled<typeof call>;
};
