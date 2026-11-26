import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type { PartReads, Supported } from "./internal/supported.ts";
import type { Accordion, AccordionItem, AccordionOrientation } from "@effect/ui-kit/Accordion";
import type { CollapsibleTransitionStatus } from "@effect/ui-kit/Collapsible";
import type * as Component from "@effect/ui/Component";

import {
  has,
  numberOf,
  oneOf,
  transitionStatusOf,
  type TransitionStatus,
} from "./internal/state.ts";
import { slot, withClass, type Attributes } from "./internal/styled.ts";

// The values @effect/ui-kit gives `data-orientation`, its default first. `RootState` takes its
// type from them, so it promises no value the reader below cannot return, and `Reads` holds them
// against the installed @effect/ui-kit's.
const orientations = ["vertical", "horizontal"] as const;

/** The accordion's root's state, read from the data attributes @effect/ui-kit writes on it. */
export interface RootState {
  /** `data-orientation`: the accordion's `orientation` prop, `"vertical"` unless set. */
  readonly orientation: (typeof orientations)[number];
  /** True with `data-disabled`: the accordion's `disabled` prop. */
  readonly disabled: boolean;
}

/** What every part of an item has, read from the data attributes @effect/ui-kit writes on each. */
export interface ItemPartState {
  /** `data-orientation`: the accordion's `orientation` prop, `"vertical"` unless set. */
  readonly orientation: (typeof orientations)[number];
  /**
   * `data-index`: the item's position among the items the accordion's root draws, from 0, or its
   * `index` prop. `null` for an item the root does not draw itself, such as one inside another
   * component's view, that has no `index` prop.
   */
  readonly index: number | null;
  /** True with `data-disabled`: the item's `disabled` prop or the accordion's. */
  readonly disabled: boolean;
}

/** An item's header's state. */
export interface HeaderState extends ItemPartState {
  /** True with `data-open`, false with `data-closed`: the accordion's `value` lists the item's. */
  readonly open: boolean;
}

/** An item's root's and its panel's state. */
export interface ItemState extends HeaderState {
  /**
   * `"starting"` with `data-starting-style`, for the first frame after the panel opens, and
   * `"ending"` with `data-ending-style`, while it closes. Put `transition*` on the base style and
   * the closed look, such as `height: 0`, on both. A panel that is open on the first render has
   * neither. Without a browser, as on the server, a panel that opens stays at `"starting"`.
   */
  readonly transitionStatus: TransitionStatus;
}

/** An item's trigger's state. The trigger also has the native `disabled` while disabled. */
export interface TriggerState extends ItemPartState {
  /** True with `data-panel-open`: the accordion's `value` lists the item's. */
  readonly panelOpen: boolean;
  /** The panel's transition: `"starting"` with `data-starting-style`, `"ending"` with `data-ending-style`. */
  readonly transitionStatus: TransitionStatus;
}

/** Styles for the part of an Accordion and each part of an AccordionItem. */
export interface Styles {
  /** The accordion's `<div>` around the items. */
  readonly root?: PartStyle<RootState>;
  /**
   * An item's `<div>` around its header and its panel: the `root` part of `AccordionItem`, which
   * `styledItem` styles.
   */
  readonly item?: PartStyle<ItemState>;
  /** An item's heading, `<h1>` to `<h6>`, around its trigger. */
  readonly header?: PartStyle<HeaderState>;
  /** An item's `<button>` that opens and closes its panel. */
  readonly trigger?: PartStyle<TriggerState>;
  /**
   * An item's `<div>` with its content. @effect/ui-kit writes `--accordion-panel-height` and
   * `--accordion-panel-width` on it, in pixels while it opens or closes and `auto` otherwise: set
   * `height: var(--accordion-panel-height)` with `overflow: hidden` and a transition on `height`.
   * It waits for the panel's own transitions and animations before it removes it.
   *
   * It also writes `animation-name: none` inline on a panel that is open on the first render or
   * has not been measured yet, and `transition-duration: 0s` and `animation-duration: 0s` on one
   * that find-in-page opened, so your values for those three do not apply then.
   *
   * With `hiddenUntilFound`, a closed panel has `transitionStatus: "starting"` and
   * `hidden="until-found"`. When the browser reveals a match in it, @effect/ui-kit removes
   * `data-starting-style` in the browser before the next render, which no state follows: put the
   * closed look of such a panel under `":is([data-starting-style])"`.
   */
  readonly panel?: PartStyle<ItemState>;
}

// Everything this module reads from @effect/ui-kit's Accordion, which `Supported` checks the
// installed one still has: the part it wraps, applied to one builder, and the values of the
// orientation its states hold.
type Reads = Readonly<{
  Parts: PartReads<Pick<Styles, "root">>;
  Values: Readonly<Pick<RootState, "orientation">>;
}>;

type Has = Readonly<{
  Parts: Component.Headless.Parts<typeof Accordion>;
  Values: Readonly<{ orientation: AccordionOrientation }>;
}>;

// The same for AccordionItem, whose own `root` is `item` in `Styles`.
type ItemReads = Readonly<{
  Parts: PartReads<
    Pick<Styles, "header" | "trigger" | "panel"> & Readonly<{ root?: Styles["item"] }>
  >;
  Values: Readonly<{ transitionStatus: TransitionStatus }>;
}>;

type ItemHas = Readonly<{
  Parts: Component.Headless.Parts<typeof AccordionItem>;
  Values: Readonly<{ transitionStatus: CollapsibleTransitionStatus }>;
}>;

const rootState = (attributes: Attributes): RootState => ({
  orientation: oneOf(attributes, "data-orientation", orientations),
  disabled: has(attributes, "data-disabled"),
});

const itemPartState = (attributes: Attributes): ItemPartState => ({
  ...rootState(attributes),
  index: has(attributes, "data-index") ? numberOf(attributes, "data-index") : null,
});

const headerState = (attributes: Attributes): HeaderState => ({
  ...itemPartState(attributes),
  open: has(attributes, "data-open"),
});

const itemState = (attributes: Attributes): ItemState => ({
  ...headerState(attributes),
  transitionStatus: transitionStatusOf(attributes),
});

const triggerState = (attributes: Attributes): TriggerState => ({
  ...itemPartState(attributes),
  panelOpen: has(attributes, "data-panel-open"),
  transitionStatus: transitionStatusOf(attributes),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Accordion", Before>;

/**
 * `Accordion` whose root adds the styles for its state as one class on the builder it gets. Call
 * it once at module scope and use the result as you would `Accordion` in a view, with items from
 * `styledItem` inside. Keep `Accordion` itself for what names the component, such as
 * `Story.parts`. Pass several styles objects to layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  accordion: Supported<"Accordion", Has, Reads, typeof Accordion>,
  ...layers: Layers<List>
) => {
  const root = slot(layers, rootState, (styles: Styles) => styles.root);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof Accordion<Msg, RV, RF>>[0],
    options: Parameters<typeof Accordion<Msg, RV, RF>>[1],
  ): ReturnType<typeof Accordion<Msg, RV, RF>> =>
    accordion(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          root: (element) => parts.root(withClass(element, root)),
        }),
    });
};

/**
 * `AccordionItem` whose parts add the styles for their state as one class on the builder they
 * get. Pass it the styles objects you pass `styled`: it reads their `item`, for the item's own
 * `root` part, `header`, `trigger` and `panel`. Call it once at module scope and use the result
 * as you would `AccordionItem`, inside an accordion's view.
 */
export const styledItem = <const List extends ReadonlyArray<Styles>>(
  accordionItem: Supported<"AccordionItem", ItemHas, ItemReads, typeof AccordionItem>,
  ...layers: Layers<List>
) => {
  const item = slot(layers, itemState, (styles: Styles) => styles.item);
  const header = slot(layers, headerState, (styles: Styles) => styles.header);
  const trigger = slot(layers, triggerState, (styles: Styles) => styles.trigger);
  const panel = slot(layers, itemState, (styles: Styles) => styles.panel);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof AccordionItem<Msg, RV, RF>>[0],
    options: Parameters<typeof AccordionItem<Msg, RV, RF>>[1],
  ): ReturnType<typeof AccordionItem<Msg, RV, RF>> =>
    accordionItem(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          root: (element) => parts.root(withClass(element, item)),
          header: (element) => parts.header(withClass(element, header)),
          trigger: (element) => parts.trigger(withClass(element, trigger)),
          panel: (element) => parts.panel(withClass(element, panel)),
        }),
    });
};
