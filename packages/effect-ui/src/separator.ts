// Separator: effect/ui/kit's Separator, drawn. A view function that returns its element, as
// Button is: a hairline across its container, or as tall as the row it stands in.

import type { Styled } from "@kutur-kit/effect-ui-stylex/style";
import type * as Html from "effect/ui/html/Html";

import * as stylex from "@stylexjs/stylex";
import * as UiSeparator from "effect/ui/kit/Separator";

import { rule } from "./looks.ts";

/**
 * effect/ui/kit's `Separator` options, with styles of the caller's over the line. A purely
 * decorative line takes `role="none"` on its `element`, as effect/ui/kit documents.
 */
export type SeparatorOptions<Msg, R = never> = NonNullable<
  Parameters<typeof UiSeparator.Separator<Msg, R>>[1]
> &
  Styled;

/**
 * effect/ui/kit's `Separator`, drawn: a hairline in the color of the page's quiet lines. It
 * sets no margin, so the gap around it is its container's. A vertical one stretches to the height
 * of the flex or grid row it stands in.
 */
export const Separator = <Msg, R = never>(
  h: Pick<Html.H<Msg>, "div">,
  options: SeparatorOptions<Msg, R> = {},
) => {
  const { style, ...separator } = options;

  return UiSeparator.Separator(h, {
    ...separator,
    element: (separator.element ?? h.div).attrs(
      stylex.attrs(rule.line, rule[separator.props?.orientation ?? "horizontal"], style),
    ),
  });
};
