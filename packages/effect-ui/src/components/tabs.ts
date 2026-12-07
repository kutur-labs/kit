// Tabs: the elements of effect/ui/kit's Tabs, drawn. Each takes the view's `h` and the parts
// `Tabs` hands its view, applies its own part and returns the element. Two looks, which the
// list, its tabs and its indicator take alike: `segment`, a ToggleGroup's well with the active
// tab raised in it, as tall as a button, and `line`, quiet labels over a hairline, the active one
// underlined.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiTabs from "effect/ui/kit/Tabs";

import * as Style from "@kutur-kit/strict-css/Style";

import { indicator, list, panel, root, tab } from "./tabs.css.ts";

export { Tabs } from "effect/ui/kit/Tabs";

/** What `Tabs`' view gets: its parts, and its state as plain values. */
export type TabsParts = Component.Headless.Parts<typeof UiTabs.Tabs>;

/** How a list of tabs is drawn: `segment` (default) or `line`. */
export type TabsVariant = NonNullable<Recipe.Props<typeof tab>["variant"]>;

/** The `<div>` around the list and the panels: the list over them, or beside them when vertical. */
export const TabsRoot = <Msg>(
  h: Html.H<Msg>,
  tabs: Pick<TabsParts, "root" | "orientation">,
  options: Recipe.Options<typeof root, "orientation"> = {},
) =>
  Style.on(h, "div", root, {
    props: { orientation: tabs.orientation },
    override: options.style,
    part: tabs.root,
  });

/**
 * The `<div>` that holds the tabs: a well as tall as a button, or a row over a hairline. It is as
 * wide as its tabs, and scrolls them where they do not fit. Name it with `aria-label` when the
 * page has more than one. The list, its tabs and its indicator take one `variant`.
 */
export const TabsList = <Msg>(
  h: Html.H<Msg>,
  tabs: Pick<TabsParts, "list" | "orientation">,
  options: Recipe.Options<typeof list, "orientation"> = {},
) =>
  Style.on(h, "div", list, {
    props: { variant: options.variant, size: options.size, orientation: tabs.orientation },
    override: options.style,
    part: tabs.list,
  });

/** One tab: its value, and whether it is disabled, as in the `tabs` prop. */
export interface TabItem {
  readonly value: string;
  readonly disabled?: boolean | undefined;
}

/**
 * A tab, as a `<button>` keyed by its value: chain its label on it. A disabled tab takes focus, so
 * a screen reader finds it, and never activates. `icon` names an end that holds an icon, as on a
 * `Button`; `only` wants an `aria-label`.
 */
export const TabsTab = <Msg>(
  h: Html.H<Msg>,
  tabs: Pick<TabsParts, "tab" | "value" | "orientation">,
  item: TabItem,
  options: Recipe.Options<typeof tab, "orientation" | "active" | "disabled"> = {},
) =>
  Style.on(h, "button", tab, {
    props: {
      variant: options.variant,
      size: options.size,
      icon: options.icon,
      orientation: tabs.orientation,
      active: tabs.value === item.value,
      disabled: item.disabled === true,
    },
    override: options.style,
    part: (element) => tabs.tab({ element, value: item.value }),
  }).key(item.value);

/**
 * The mark that slides to the active tab: the raised tab of the well, or the bar over the
 * hairline. Draw it inside the list, with the list's `variant`. `undefined` while no tab is
 * active.
 */
export const TabsIndicator = <Msg>(
  h: Html.H<Msg>,
  tabs: Pick<TabsParts, "indicator" | "orientation">,
  options: Recipe.Options<typeof indicator, "orientation"> = {},
) =>
  Style.on(h, "span", indicator, {
    props: { variant: options.variant, orientation: tabs.orientation },
    override: options.style,
    part: tabs.indicator,
  });

/**
 * The panel of the tab with `value`, which the keyboard reaches after the list. `undefined`
 * while its tab is not active, unless it is kept in the page.
 */
export const TabsPanel = <Msg>(
  h: Html.H<Msg>,
  tabs: Pick<TabsParts, "panel" | "orientation">,
  value: string,
  options: Recipe.Options<typeof panel, "orientation"> = {},
) =>
  Style.on(h, "div", panel, {
    props: { orientation: tabs.orientation },
    override: options.style,
    part: (element) => tabs.panel({ element, value }),
  })?.key(value);
