// Tabs. An ordinary module: it makes no style, and chooses none.
//
// Five elements share `variant` and `size`. They are taken once, by `TabsElements`, and each
// element is drawn by a function that holds them: a list and a tab of two variants cannot be
// written.
import type * as Recipe from "../../../src/Recipe.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiTabs from "effect/ui/kit/Tabs";

import * as Style from "../../../src/effect-ui/Style.ts";
import { indicator, list, panel, root, tab } from "./tabs.css.ts";

export { Tabs } from "effect/ui/kit/Tabs";

export type TabsParts = Component.Headless.Parts<typeof UiTabs.Tabs>;

/** What the elements of one Tabs share. */
export type TabsShared = Pick<Recipe.Props<typeof tab>, "variant" | "size">;

export interface TabItem {
  readonly value: string;
  readonly disabled?: boolean | undefined;
  readonly icon?: Recipe.Props<typeof tab>["icon"];
  readonly style?: Recipe.Override<typeof tab>;
}

type Styled<R> = Pick<Recipe.Options<R>, "style">;

export const TabsElements = <Msg>(h: Html.H<Msg>, tabs: TabsParts, shared: TabsShared = {}) => {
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

    tab: (item: TabItem) =>
      Style.on(h, "button", tab, {
        props: {
          variant,
          size,
          icon: item.icon,
          orientation,
          active: tabs.value === item.value,
          disabled: item.disabled === true,
        },
        override: item.style,
        part: (element) => tabs.tab({ element, value: item.value }),
      }).key(item.value),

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
      })?.key(value),
  };
};
