import type { CheckedLayers, PartStyle } from "./internal/part.ts";
import type { PartReads, Supported, WithOptions } from "./internal/supported.ts";
import type { Toolbar, ToolbarOrientation } from "@effect/ui-kit/Toolbar";
import type * as Component from "@effect/ui/Component";

import { has, oneOf } from "./internal/state.ts";
import { slot, withClass, type Attributes } from "./internal/styled.ts";

// The values @effect/ui-kit gives `data-orientation`, its default first. The states take their
// types from them, so they promise no value the readers below cannot return, and `Reads` holds
// them against the installed @effect/ui-kit's.
const orientations = ["horizontal", "vertical"] as const;

// A separator in a toolbar that is horizontal, the default, is vertical.
const across = ["vertical", "horizontal"] as const;

/**
 * The state of every part of a Toolbar but the separator, read from the data attributes
 * @effect/ui-kit writes on each. A link has no more than this.
 */
export interface State {
  /** `data-orientation`: the toolbar's `orientation` prop, `"horizontal"` unless set. */
  readonly orientation: (typeof orientations)[number];
}

/** The root's and a group's state. */
export interface RootState extends State {
  /**
   * True with `data-disabled`: the toolbar's `disabled` prop is set or, on a group, that of the
   * group's entry in `groups`.
   */
  readonly disabled: boolean;
}

/** A button's and an input's state. */
export interface ButtonState extends State {
  /**
   * True with `data-disabled`: the item's entry in `items`, its group or the toolbar is disabled.
   * While `focusable` is true the element then has `aria-disabled`, not the native `disabled`, so
   * `:disabled` does not match it, and an input is `readonly`.
   */
  readonly disabled: boolean;
  /**
   * True with `data-focusable`: the item stays in the arrow keys' order while it is disabled,
   * which it does unless its entry sets `focusableWhenDisabled: false`. An enabled item has it
   * too.
   */
  readonly focusable: boolean;
}

/** The separator's state. */
export interface SeparatorState {
  /**
   * `data-orientation`: the separator's own, across the toolbar's. It is `"vertical"` in a
   * horizontal toolbar, where it stands between items in a row.
   */
  readonly orientation: (typeof across)[number];
}

/**
 * Styles for each part of a Toolbar. An item part is often the element of another component's
 * part too, as @effect/ui-kit documents: a Menu's trigger or a ToggleGroup's item inside it,
 * `toolbar.button({ element: menu.trigger(h.button), value })`, and a Tooltip's trigger or a
 * Button outside it, `Button(h, { element: toolbar.button({ element: h.button, value }) })`. Both
 * parts' styles then resolve as one list, in which the part applied last wins.
 */
export interface Styles {
  /** The `<div role="toolbar">` around the items. */
  readonly root?: PartStyle<RootState>;
  /** Each `<div role="group">` around some of the items. */
  readonly group?: PartStyle<RootState>;
  /**
   * Each button item. The toolbar writes `data-disabled` on the finished element, after a Button
   * stacked outside it has written its own. So a styled Button there reads `disabled` from its
   * own prop alone: style a toolbar item's disabled look here, or pass the Button
   * `disabled: toolbar.isDisabled(value)` too. Style focus with `':focus-visible'`.
   */
  readonly button?: PartStyle<ButtonState>;
  /** Each link item: an `<a>`. */
  readonly link?: PartStyle<State>;
  /** Each input item. A styled Input stacked outside it reads `disabled` as a Button does. */
  readonly input?: PartStyle<ButtonState>;
  /** Each `<div role="separator">` between items. */
  readonly separator?: PartStyle<SeparatorState>;
}

// Everything this module reads from @effect/ui-kit's Toolbar, which `Supported` checks the
// installed one still has: the parts it wraps and how each is applied, and the values of the
// orientation its states hold.
type Reads = Readonly<{
  Parts: PartReads<
    Styles,
    Readonly<{
      group: WithOptions<"value">;
      button: WithOptions<"value">;
      link: WithOptions<"value">;
      input: WithOptions<"value">;
    }>
  >;
  Values: Readonly<Pick<State, "orientation">>;
}>;

type Has = Readonly<{
  Parts: Component.Headless.Parts<typeof Toolbar>;
  Values: Readonly<{ orientation: ToolbarOrientation }>;
}>;

const stateOf = (attributes: Attributes): State => ({
  orientation: oneOf(attributes, "data-orientation", orientations),
});

const rootState = (attributes: Attributes): RootState => ({
  ...stateOf(attributes),
  disabled: has(attributes, "data-disabled"),
});

const buttonState = (attributes: Attributes): ButtonState => ({
  ...rootState(attributes),
  focusable: has(attributes, "data-focusable"),
});

const separatorState = (attributes: Attributes): SeparatorState => ({
  orientation: oneOf(attributes, "data-orientation", across),
});

/**
 * Styles objects applied in order after the ones in `Before`, each checked against `Styles`, the
 * properties its parts cannot set and every styles object before it.
 */
export type Layers<
  List extends ReadonlyArray<Styles>,
  Before extends ReadonlyArray<Styles> = [],
> = CheckedLayers<List, Styles, "Toolbar", Before>;

/**
 * `Toolbar` whose parts add the styles for their state as one class on the builder they get. Call
 * it once at module scope and use the result as you would `Toolbar` in a view. Keep `Toolbar`
 * itself for what names the component, such as `Story.parts`. Pass several styles objects to
 * layer them: later ones win property by property.
 */
export const styled = <const List extends ReadonlyArray<Styles>>(
  toolbar: Supported<"Toolbar", Has, Reads, typeof Toolbar>,
  ...layers: Layers<List>
) => {
  const root = slot(layers, rootState, (styles: Styles) => styles.root);
  const group = slot(layers, rootState, (styles: Styles) => styles.group);
  const button = slot(layers, buttonState, (styles: Styles) => styles.button);
  const link = slot(layers, stateOf, (styles: Styles) => styles.link);
  const input = slot(layers, buttonState, (styles: Styles) => styles.input);
  const separator = slot(layers, separatorState, (styles: Styles) => styles.separator);

  return <Msg, RV = never, RF = never>(
    h: Parameters<typeof Toolbar<Msg, RV, RF>>[0],
    options: Parameters<typeof Toolbar<Msg, RV, RF>>[1],
  ): ReturnType<typeof Toolbar<Msg, RV, RF>> =>
    toolbar(h, {
      ...options,
      view: (parts) =>
        options.view({
          ...parts,
          root: (element) => parts.root(withClass(element, root)),
          group: (part) => parts.group({ ...part, element: withClass(part.element, group) }),
          button: (part) => parts.button({ ...part, element: withClass(part.element, button) }),
          link: (part) => parts.link({ ...part, element: withClass(part.element, link) }),
          input: (part) => parts.input({ ...part, element: withClass(part.element, input) }),
          separator: (element) => parts.separator(withClass(element, separator)),
        }),
    });
};
