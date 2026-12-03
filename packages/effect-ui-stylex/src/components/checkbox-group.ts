// CheckboxGroup: the element of effect/ui/kit's CheckboxGroup, drawn. Its checkboxes are
// Checkbox's to draw.

import type { Size } from "../design/looks.ts";
import type { Styled } from "../mechanism/style.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as CheckboxGroup from "effect/ui/kit/CheckboxGroup";

import * as stylex from "@stylexjs/stylex";

import { choice, sizes } from "../design/looks.ts";

export { CheckboxGroup } from "effect/ui/kit/CheckboxGroup";

/** What `CheckboxGroup`'s view gets: its parts, and its state as plain values. */
export type CheckboxGroupParts = Component.Headless.Parts<typeof CheckboxGroup.CheckboxGroup>;

/**
 * The `<div role="group">` around the checkboxes, each in a `choice.row` with its label, one
 * under the other. Pass `style: choice.inline` for a row of them. A disabled group dims nothing
 * itself: each checkbox reads the group and dims its own box. Name it with `aria-labelledby`.
 */
export const CheckboxGroupRoot = <Msg>(
  h: Html.H<Msg>,
  group: Pick<CheckboxGroupParts, "root">,
  options: Styled &
    Readonly<{
      /** Left out, the size around the group, and `md` on a page. */
      size?: Size | undefined;
    }> = {},
) =>
  group.root(
    h.div.attrs(
      stylex.attrs(choice.group, options.size !== undefined && sizes[options.size], options.style),
    ),
  );
