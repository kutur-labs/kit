// Separator: effect/ui/kit's Separator, drawn. A view function that returns its element, as
// Button is: a hairline across its container, or as tall as the row it stands in.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Html from "effect/ui/html/Html";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import * as UiSeparator from "effect/ui/kit/Separator";

import { separator } from "./separator.css.ts";

/**
 * effect/ui/kit's `Separator` options, with `style` for a caller's override of the line.
 * `Style.on` makes the `<div>`, so a caller gives none: a purely decorative line takes
 * `role="none"` chained on the result, as effect/ui/kit documents.
 */
export type SeparatorOptions<Msg, R = never> = Omit<
  NonNullable<Parameters<typeof UiSeparator.Separator<Msg, R>>[1]>,
  "element"
> &
  Recipe.Options<typeof separator, "orientation">;

/**
 * effect/ui/kit's `Separator`, drawn: a hairline in the color of the page's quiet lines. It
 * sets no margin, so the gap around it is its container's. A vertical one stretches to the height
 * of the flex or grid row it stands in.
 */
export const Separator = <Msg, R = never>(
  h: Pick<Html.H<Msg>, "div">,
  options: SeparatorOptions<Msg, R> = {},
) => {
  const { style, ...kit } = options;

  return Style.on(h, "div", separator, {
    props: { orientation: kit.props?.orientation },
    override: style,
    part: (element) => UiSeparator.Separator(h, { ...kit, element }),
  });
};
