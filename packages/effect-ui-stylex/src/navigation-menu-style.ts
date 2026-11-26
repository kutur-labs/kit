import type { CheckedLayers, PartStyle, StatelessPart } from "./internal/part.ts";
import type { PartReads, Supported, WithOptions } from "./internal/supported.ts";
import type { NavigationMenu } from "@effect/ui-kit/NavigationMenu";
import type * as Component from "@effect/ui/Component";

import { has } from "./internal/state.ts";
import { slot, staticSlot, withClass, type Attributes } from "./internal/styled.ts";

/** A link's state, read from the data attribute @effect/ui-kit writes on it. */
export interface LinkState {
  /**
   * True with `data-active`: the link was drawn with `active: true`, for the page being shown.
   * It then has `aria-current="page"` too.
   */
  readonly active: boolean;
}

/**
 * Styles for each part of a NavigationMenu. The `orientation` prop picks the arrow keys and is
 * written on no part: lay the list out to match it in the list's own styles.
 */
export interface Styles {
  /** The `<nav>` landmark around the list. */
  readonly root?: StatelessPart;
  /** The `<ul>` with the items. */
  readonly list?: StatelessPart;
  /** Each `<li>` around a link. */
  readonly item?: StatelessPart;
  /**
   * Each `<a>`. A link you mark `aria-disabled="true"` is skipped by the arrow keys and has no
   * state for it: match it with `":is([aria-disabled=true])"`.
   */
  readonly link?: PartStyle<LinkState>;
}

// Everything this module reads from @effect/ui-kit's NavigationMenu, which `Supported` checks the
// installed one still has: the parts it wraps and how each is applied.
type Reads = Readonly<{ Parts: PartReads<Styles, Readonly<{ link: WithOptions }>> }>;

type Has = Readonly<{ Parts: Component.Headless.Parts<typeof NavigationMenu> }>;

const linkState = (attributes: Attributes): LinkState => ({
  active: has(attributes, "data-active"),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "NavigationMenu", Before>;

/**
 * `NavigationMenu` whose parts add the styles for their state as one class on the builder they
 * get. Call it once at module scope and use the result as you would `NavigationMenu` in a view.
 * Keep `NavigationMenu` itself for what names the component, such as `Story.parts`. Pass several
 * styles objects to layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  navigationMenu: Supported<"NavigationMenu", Has, Reads, typeof NavigationMenu>,
  ...layers: Layers<List>
) => {
  const root = staticSlot(layers, (styles: Styles) => styles.root);
  const list = staticSlot(layers, (styles: Styles) => styles.list);
  const item = staticSlot(layers, (styles: Styles) => styles.item);
  const link = slot(layers, linkState, (styles: Styles) => styles.link);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof NavigationMenu<Msg, RV, RF>>[0],
    options: Parameters<typeof NavigationMenu<Msg, RV, RF>>[1],
  ): ReturnType<typeof NavigationMenu<Msg, RV, RF>> =>
    navigationMenu(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          root: (element) => parts.root(withClass(element, root)),
          list: (element) => parts.list(withClass(element, list)),
          item: (element) => parts.item(withClass(element, item)),
          link: (part) => parts.link({ ...part, element: withClass(part.element, link) }),
        }),
    });
};
