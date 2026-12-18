// Tabs: the elements of effect/ui/kit's Tabs, drawn. `TabsElements` takes the view's `h`, the
// parts `Tabs` hands its view and what the elements share, once, and gives a function for each
// element: a list, a tab and an indicator of two variants cannot be written. Two looks:
// `segment`, a ToggleGroup's well with the active tab raised in it, as tall as a button, and
// `line`, quiet labels over a hairline, the active one underlined.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiTabs from "effect/ui/kit/Tabs";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import * as Effect from "effect/Effect";
import * as Mount from "effect/ui/Mount";

import { indicator, list, panel, root, tab } from "./tabs.css.ts";

export { Tabs } from "effect/ui/kit/Tabs";

// A partly visible tab can receive keyboard focus behind the scroll fade.
// Move only the list and only on focus, so wheel scrolling stays independent.
const revealTab = Mount.make("RevealFocusedTab", {}, (node: HTMLElement) =>
  Effect.callback<never>((_, signal) => {
    node.addEventListener(
      "focus",
      () => {
        const list = node.closest('[role="tablist"]');

        if (!list || !node.matches(":focus-visible") || list.scrollWidth <= list.clientWidth)
          return;
        const bounds = list.getBoundingClientRect();
        const tab = node.getBoundingClientRect();
        const fade = parseFloat(getComputedStyle(list).scrollPaddingInlineStart);

        if (tab.left < bounds.left + fade || tab.right > bounds.right - fade)
          list.scrollBy({
            left: (tab.left + tab.right - bounds.left - bounds.right) / 2,
            behavior: "instant",
          });
      },
      { signal },
    );
  }),
);

/** What `Tabs`' view gets: its parts, and its state as plain values. */
export type TabsParts = Component.Headless.Parts<typeof UiTabs.Tabs>;

/** How a list of tabs is drawn: `segment` (default) or `line`. */
export type TabsVariant = NonNullable<Recipe.Props<typeof tab>["variant"]>;

/**
 * What the elements of one Tabs share: how the list, its tabs and its indicator are drawn, and
 * the size of the list and its tabs. Left out, `segment`, and the size around the tabs.
 */
export type TabsShared = Pick<Recipe.Props<typeof tab>, "variant" | "size">;

/** One tab: its value, and whether it is disabled, as in the `tabs` prop. */
export interface TabItem {
  readonly value: string;
  readonly disabled?: boolean | undefined;
}

// An element's override, and no prop: the shared ones are bound, and the parts give the rest.
type Styled<R> = Pick<Recipe.Options<R>, "style">;

/** What a tab takes of its own: an end that holds an icon, and an override. */
export type TabOptions = Pick<Recipe.Options<typeof tab>, "icon" | "style">;

/**
 * The elements of one Tabs, each a function that applies its own part and returns the element.
 *
 * - `root`: the `<div>` around the list and the panels: the list over them, or beside them
 *   when vertical.
 * - `list`: the `<div>` that holds the tabs: a well as tall as a button, or a row over a
 *   hairline. It is as wide as its tabs, and scrolls them where they do not fit. Name it with
 *   `aria-label` when the page has more than one.
 * - `tab`: a tab, as a `<button>` keyed by its value: chain its label on it. A disabled tab
 *   takes focus, so a screen reader finds it, and never activates. `icon` names an end that
 *   holds an icon, as on a `Button`; `only` wants an `aria-label`.
 * - `indicator`: the mark that slides to the active tab: the raised tab of the well, or the bar
 *   over the hairline. Draw it inside the list. `undefined` while no tab is active.
 * - `panel`: the panel of the tab with a value, which the keyboard reaches after the list.
 *   `undefined` while its tab is not active, unless it is kept in the page.
 */
export const TabsElements = <Msg>(
  h: Html.H<Msg>,
  tabs: Pick<TabsParts, "root" | "list" | "tab" | "indicator" | "panel" | "value" | "orientation">,
  shared: TabsShared = {},
) => {
  const { variant, size } = shared;
  const { orientation } = tabs;

  return {
    root: (options: Styled<typeof root> = {}) =>
      Style.on(h, "div", root, {
        props: { orientation },
        override: options.style,
        part: tabs.root,
      }),

    list: (options: Styled<typeof list> = {}) =>
      Style.on(h, "div", list, {
        props: { variant, size, orientation },
        override: options.style,
        part: tabs.list,
      }),

    tab: (item: TabItem, options: TabOptions = {}) =>
      Style.on(h, "button", tab, {
        props: {
          variant,
          size,
          icon: options.icon,
          orientation,
          active: tabs.value === item.value,
          disabled: item.disabled === true,
        },
        override: options.style,
        part: (element) => tabs.tab({ element, value: item.value }),
      }).onMount(revealTab()),

    indicator: (options: Styled<typeof indicator> = {}) =>
      Style.on(h, "span", indicator, {
        props: { variant, orientation },
        override: options.style,
        part: tabs.indicator,
      }),

    panel: (value: string, options: Styled<typeof panel> = {}) =>
      Style.on(h, "div", panel, {
        props: { orientation },
        override: options.style,
        part: (element) => tabs.panel({ element, value }),
      }),
  };
};
