// ToggleGroup: the elements of effect/ui/kit's ToggleGroup, drawn. Each takes the view's `h` and
// the parts `ToggleGroup` hands its view, applies its own part and returns the element.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiToggleGroup from "effect/ui/kit/ToggleGroup";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { item, root } from "./toggle-group.css.ts";

export { ToggleGroup } from "effect/ui/kit/ToggleGroup";

/** What `ToggleGroup`'s view gets: its parts, and its state as plain values. */
export type ToggleGroupParts = Component.Headless.Parts<typeof UiToggleGroup.ToggleGroup>;

/** One item, as the group's `items` hold it. */
export interface ToggleGroupItem {
  readonly value: string;
  readonly disabled?: boolean | undefined;
}

/**
 * The `<div role="group">` around the items: a well as tall as a control, with the items inside
 * it in a row, or a column when the group is vertical. Name it with `aria-label`.
 */
export const ToggleGroupRoot = <Msg>(
  h: Html.H<Msg>,
  toggleGroup: Pick<ToggleGroupParts, "root" | "orientation">,
  options: Recipe.Options<typeof root, "orientation"> = {},
) =>
  Style.on(h, "div", root, {
    props: { orientation: toggleGroup.orientation, size: options.size },
    override: options.style,
    part: toggleGroup.root,
  });

/**
 * One item, a `<button>` that `value` is the one of the group's `items` it draws: a segment of
 * the well, its label quiet while it is not pressed and raised out of the well while it is. The
 * focus ring is drawn inside it, where the next segment would cover one outside.
 */
export const ToggleGroupItem = <Msg>(
  h: Html.H<Msg>,
  toggleGroup: Pick<ToggleGroupParts, "item" | "value" | "disabled">,
  value: ToggleGroupItem,
  options: Recipe.Options<typeof item, "pressed" | "disabled"> = {},
) =>
  Style.on(h, "button", item, {
    props: {
      tone: options.tone,
      icon: options.icon,
      pressed: toggleGroup.value.includes(value.value) ? "on" : "off",
      disabled: toggleGroup.disabled || value.disabled === true,
    },
    override: options.style,
    part: (element) => toggleGroup.item({ element, value: value.value }),
  });
