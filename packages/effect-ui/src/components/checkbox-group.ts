// CheckboxGroup: the element of effect/ui/kit's CheckboxGroup, drawn. Its checkboxes are
// Checkbox's to draw.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiCheckboxGroup from "effect/ui/kit/CheckboxGroup";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { root } from "./checkbox-group.css.ts";

export { CheckboxGroup } from "effect/ui/kit/CheckboxGroup";

/** What `CheckboxGroup`'s view gets: its parts, and its state as plain values. */
export type CheckboxGroupParts = Component.Headless.Parts<typeof UiCheckboxGroup.CheckboxGroup>;

/**
 * The `<div role="group">` around the checkboxes, each in a `choice.row` with its label, one
 * under the other, or side by side with `inline`. A disabled group dims nothing itself: each checkbox reads the group and dims
 * its own box. Name it with `aria-labelledby`.
 */
export const CheckboxGroupRoot = <Msg>(
  h: Html.H<Msg>,
  group: Pick<CheckboxGroupParts, "root">,
  options: Recipe.Options<typeof root> = {},
) =>
  Style.on(h, "div", root, {
    props: { size: options.size, inline: options.inline },
    override: options.style,
    part: group.root,
  });
