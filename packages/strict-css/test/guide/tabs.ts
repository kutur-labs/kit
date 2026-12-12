// A view: the tabs, drawn over a part written here in place of one of effect/ui/kit. The part
// writes the states its facts declare; the recipes read them.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Html from "effect/ui/html/Html";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { indicator, listLook, tab } from "./tabs.css.ts";

export interface TabsOptions extends Recipe.Options<typeof tab, "active"> {
  readonly names: ReadonlyArray<string>;
  readonly selected: string;
  /** The tab held down. */
  readonly active?: string | undefined;
}

export const Tabs = <Msg>(h: Html.H<Msg>, options: TabsOptions) =>
  Style.on(h, "div", listLook)
    .attr("role", "tablist")
    .children(
      options.names.map((name, index) =>
        Style.on(h, "button", tab, {
          props: { variant: options.variant, active: options.active === name },
          override: options.style,
          // What a headless part does: it is given the element `h` makes, writes its states and
          // returns it. A state that is on is the attribute with no value, and one that is off
          // is no attribute. A state with values is written with the value.
          part: (element) =>
            element
              .attr("role", "tab")
              .attr("aria-selected", options.selected === name ? "true" : "false")
              .attr("data-selected", options.selected === name ? "" : undefined)
              .attr("data-edge", index === 0 ? "start" : "end"),
        })
          .key(name)
          .children(name),
      ),
      // The part writes the width of the selected tab as a custom property, and its place inline.
      // A view has no way to: this element's style is its recipe's.
      Style.on(h, "span", indicator, { props: { variant: options.variant } }),
    );
