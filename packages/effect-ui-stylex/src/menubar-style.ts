import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type { PartReads, Supported } from "./internal/supported.ts";
import type { Menubar } from "@effect/ui-kit/Menubar";
import type * as Component from "@effect/ui/Component";

import { has, oneOf } from "./internal/state.ts";
import { slot, withClass, type Attributes } from "./internal/styled.ts";

// The values @effect/ui-kit gives `data-orientation`, its default first. `State` takes its type
// from them, so it promises no value the reader below cannot return, and `Reads` holds them
// against the installed @effect/ui-kit's.
const orientations = ["horizontal", "vertical"] as const;

/** A menubar's state, read from the data attributes @effect/ui-kit writes on the root. */
export interface State {
  /** `data-orientation`: the `orientation` prop, `"horizontal"` unless set. */
  readonly orientation: (typeof orientations)[number];
  /**
   * True with `data-modal`: the `modal` prop, which is on unless it is set to `false`. While a
   * menu is open, the page then does not scroll and a press outside only closes the menu.
   */
  readonly modal: boolean;
  /** True with `data-has-submenu-open`: one of the menubar's menus is open. */
  readonly hasSubmenuOpen: boolean;
}

/**
 * Styles for the one part of a Menubar. Each menu inside it is a Menu, with MenuStyle's parts. The
 * `disabled` prop writes nothing on the root: it disables each menu inside, whose trigger has the
 * state.
 */
export interface Styles {
  /** The `<div role="menubar">` around the menus. */
  readonly root?: PartStyle<State>;
}

// Everything this module reads from @effect/ui-kit's Menubar, which `Supported` checks the
// installed one still has: the part it wraps, applied to one builder, and the values of the
// orientation its State holds.
type Reads = Readonly<{
  Parts: PartReads<Styles>;
  Values: Readonly<Pick<State, "orientation">>;
}>;

type Has = Readonly<{
  Parts: Component.Headless.Parts<typeof Menubar>;
  Values: Readonly<Pick<Component.Headless.Parts<typeof Menubar>, "orientation">>;
}>;

const stateOf = (attributes: Attributes): State => ({
  orientation: oneOf(attributes, "data-orientation", orientations),
  modal: has(attributes, "data-modal"),
  hasSubmenuOpen: has(attributes, "data-has-submenu-open"),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Menubar", Before>;

/**
 * `Menubar` whose root adds the styles for the menubar's state as one class on the builder it
 * gets. Call it once at module scope and use the result as you would `Menubar` in a view. Keep
 * `Menubar` itself for what names the component, such as `Story.parts`. Pass several styles
 * objects to layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  menubar: Supported<"Menubar", Has, Reads, typeof Menubar>,
  ...layers: Layers<List>
) => {
  const root = slot(layers, stateOf, (styles: Styles) => styles.root);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof Menubar<Msg, RV, RF>>[0],
    options: Parameters<typeof Menubar<Msg, RV, RF>>[1],
  ): ReturnType<typeof Menubar<Msg, RV, RF>> =>
    menubar(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          root: (element) => parts.root(withClass(element, root)),
        }),
    });
};
