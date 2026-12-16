// The type of a component's `part` option, declared once for the components that take one.
import type * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import type * as Html from "effect/ui/html/Html";

/**
 * One more part an element goes through before its component's own, as a field's `control`: it
 * is given the element `h` makes for `Tag`, as `Style.on` lends it, and returns that element. A
 * part of effect/ui/kit is given as it is.
 */
export type Through<Msg, Tag extends keyof Html.H<Msg>> = (
  element: Style.Lend<Html.H<Msg>[Tag]>,
) => Style.Lend<Html.H<Msg>[Tag]>;
