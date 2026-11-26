import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type { PartReads, Supported, WithOptions } from "./internal/supported.ts";
import type { Tabs, TabsActivationDirection, TabsOrientation } from "@effect/ui-kit/Tabs";
import type * as Component from "@effect/ui/Component";

import { tabs as rules } from "./internal/functional-styles.ts";
import {
  has,
  numberOf,
  oneOf,
  transitionStatusOf,
  type TransitionStatus,
} from "./internal/state.ts";
import { slot, withClass, type Attributes } from "./internal/styled.ts";

// The values @effect/ui-kit gives each enumerated attribute, its default first. `State` takes its
// types from them, so it promises no value the readers below cannot return, and `Reads` holds them
// against the installed @effect/ui-kit's.
const orientations = ["horizontal", "vertical"] as const;

const activationDirections = ["none", "left", "right", "up", "down"] as const;

/** The state of every part of Tabs, read from the data attributes @effect/ui-kit writes on each. */
export interface State {
  /** `data-orientation`: the `orientation` prop, `"horizontal"` unless set. */
  readonly orientation: (typeof orientations)[number];
  /**
   * `data-activation-direction`: where the active tab sits relative to the one active before it,
   * and `"none"` before the first change. Slide a panel in from that side with it.
   */
  readonly activationDirection: (typeof activationDirections)[number];
}

/** A tab's state. Style focus with `':focus-visible'`. */
export interface TabState extends State {
  /** True with `data-active`: the tab's `value` is the `value` prop. */
  readonly active: boolean;
  /**
   * True with `data-disabled`. The tab has `aria-disabled`, not the native `disabled`, so it
   * keeps its focus and `:disabled` does not match it.
   */
  readonly disabled: boolean;
}

/** A panel's state. */
export interface PanelState extends State {
  /** `data-index`: the position of the panel's tab in the `tabs` prop, from 0. */
  readonly index: number;
  /**
   * True with `data-hidden`: a panel kept mounted while its tab is not active. This package adds
   * `display: none` after its styles, so a `display` of yours does not show it.
   */
  readonly hidden: boolean;
  /**
   * `"starting"` with `data-starting-style`, for the first frame of a panel that becomes active,
   * and `"ending"` with `data-ending-style`, while the panel that stopped being active plays its
   * exit. @effect/ui-kit waits for the panel's own transitions.
   */
  readonly transitionStatus: TransitionStatus;
}

/** Styles for each part of Tabs. */
export interface Styles {
  /** The element around the list and the panels. */
  readonly root?: PartStyle<State>;
  /**
   * The element with `role="tablist"`, around the tabs and the indicator. This package sets
   * `position: relative` on it, which the indicator's custom properties are measured against.
   */
  readonly list?: PartStyle<State>;
  /** Each tab: a `<button>` or an `<a>`. */
  readonly tab?: PartStyle<TabState>;
  /** Each panel that is drawn: the active one, one playing its exit, and those kept mounted. */
  readonly panel?: PartStyle<PanelState>;
  /**
   * The element inside the list that marks the active tab. @effect/ui-kit measures the tab in
   * the browser and writes `--active-tab-left`, `-right`, `-top`, `-bottom`, `-width` and
   * `-height` on it in pixels: place it with `var()`. It is hidden until they are measured.
   */
  readonly indicator?: PartStyle<State>;
}

// Everything this module reads from @effect/ui-kit's Tabs, which `Supported` checks the installed
// one still has: the parts it wraps and how each is applied, and the values of the enumerated
// attributes its states hold.
type Reads = Readonly<{
  Parts: PartReads<Styles, Readonly<{ tab: WithOptions<"value">; panel: WithOptions<"value"> }>>;
  Values: Readonly<Pick<State, "orientation" | "activationDirection">>;
}>;

type Has = Readonly<{
  Parts: Component.Headless.Parts<typeof Tabs>;
  Values: Readonly<{
    orientation: TabsOrientation;
    activationDirection: TabsActivationDirection;
  }>;
}>;

const stateOf = (attributes: Attributes): State => ({
  orientation: oneOf(attributes, "data-orientation", orientations),
  activationDirection: oneOf(attributes, "data-activation-direction", activationDirections),
});

const tabState = (attributes: Attributes): TabState => ({
  ...stateOf(attributes),
  active: has(attributes, "data-active"),
  disabled: has(attributes, "data-disabled"),
});

const panelState = (attributes: Attributes): PanelState => ({
  ...stateOf(attributes),
  index: numberOf(attributes, "data-index"),
  hidden: has(attributes, "data-hidden"),
  transitionStatus: transitionStatusOf(attributes),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Tabs", Before>;

/**
 * `Tabs` whose parts add the styles for their state as one class on the builder they get. Call it
 * once at module scope and use the result as you would `Tabs` in a view. Keep `Tabs` itself for
 * what names the component, such as `Story.parts`. Pass several styles objects to layer them:
 * later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  tabs: Supported<"Tabs", Has, Reads, typeof Tabs>,
  ...layers: Layers<List>
) => {
  const root = slot(layers, stateOf, (styles: Styles) => styles.root);
  const list = slot(layers, stateOf, (styles: Styles) => styles.list, { before: rules.list });
  const tab = slot(layers, tabState, (styles: Styles) => styles.tab);
  const panel = slot(layers, panelState, (styles: Styles) => styles.panel);
  const indicator = slot(layers, stateOf, (styles: Styles) => styles.indicator);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof Tabs<Msg, RV, RF>>[0],
    options: Parameters<typeof Tabs<Msg, RV, RF>>[1],
  ): ReturnType<typeof Tabs<Msg, RV, RF>> =>
    tabs(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          root: (element) => parts.root(withClass(element, root)),
          list: (element) => parts.list(withClass(element, list)),
          tab: (part) => parts.tab({ ...part, element: withClass(part.element, tab) }),
          panel: (part) => parts.panel({ ...part, element: withClass(part.element, panel) }),
          indicator: (element) => parts.indicator(withClass(element, indicator)),
        }),
    });
};
