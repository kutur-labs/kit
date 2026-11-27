// @effect/ui-kit's NavigationMenu, styled by the theme, with `restyle` and the `vertical` layer.
import { NavigationMenu as UiNavigationMenu } from "@effect/ui-kit/NavigationMenu";
import { NavigationMenuStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { list } from "./internal/list.ts";
import { themed } from "./internal/themed.ts";
import { color, fontSize, fontWeight, lineHeight, radius, size, space } from "./tokens.stylex.ts";

const styles = stylex.create({
  // The links side by side, on as many lines as they need. A <ul>, whose marks, margin and padding
  // the browser sets.
  list: {
    display: "flex",
    flexWrap: "wrap",
    gap: space.xs,
    margin: 0,
    padding: 0,
    listStyleType: "none",
  },
  vertical: { flexDirection: "column" },
  // The link fills its item, so a column's links are as wide as each other.
  item: { display: "flex" },
  // Its minimum size counts the padding, so a short label keeps even padding. Every link has one
  // weight, so the current one moves nothing. Positioned for base.hitArea, which gives back the
  // corners its radius takes from the pointer.
  link: {
    position: "relative",
    boxSizing: "border-box",
    display: "inline-flex",
    flexGrow: 1,
    alignItems: "center",
    minInlineSize: size.control,
    minBlockSize: size.control,
    paddingInline: space.sm,
    borderRadius: radius.control,
    backgroundColor: {
      default: "transparent",
      ":hover": { default: null, "@media (hover: hover)": color.subtle },
    },
    color: {
      default: color.muted,
      ":hover": { default: null, "@media (hover: hover)": color.text },
    },
    fontSize: fontSize.md,
    fontWeight: fontWeight.medium,
    lineHeight: lineHeight.md,
    textDecorationLine: "none",
    transitionProperty: "background-color",
  },
  // After list.activeItem, whose color only forced colors set: there the link's text stays
  // readable on the Highlight fill.
  current: {
    color: { default: color.text, "@media (forced-colors: active)": "HighlightText" },
  },
});

// A row of links, each a control tall, the link to the page being shown filled like a list's
// highlighted item.
const look = {
  list: styles.list,
  item: styles.item,
  // The focus ring comes last: list.activeItem sets the outline's color for a list's own ring,
  // which lies inside the item, and a link's lies around it.
  link: (state) => [
    styles.link,
    base.highlight,
    base.hitArea,
    state.active && [list.activeItem, base.systemColors, styles.current],
    base.focusRing,
  ],
} satisfies NavigationMenuStyle.Styles;

// `NavigationMenu`'s call signature, as @effect/ui-kit types a function that wraps a component.
// Named, so that this package's declarations follow the installed @effect/ui-kit and do not spell
// out the props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiNavigationMenu<Msg, RV, RF>>[0],
  options: Parameters<typeof UiNavigationMenu<Msg, RV, RF>>[1],
) => ReturnType<typeof UiNavigationMenu<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<NavigationMenuStyle.Styles>>(
  ...layers: NavigationMenuStyle.Layers<List, [typeof look]>
): Call => NavigationMenuStyle.styled(UiNavigationMenu, look, ...layers);

/**
 * @effect/ui-kit's `NavigationMenu`, styled by the theme: call it in a view as you would
 * `NavigationMenu`, and keep `NavigationMenu` from `@effect/ui-kit` for what names the component.
 * The links stand in a row, and the one drawn with `active: true` is filled.
 */
export const NavigationMenu = themed(restyle, {
  /**
   * A layer for a menu with `orientation: "vertical"`, which stands the links under each other,
   * as wide as each other: `NavigationMenu.restyle(NavigationMenu.vertical)`. @effect/ui-kit writes
   * the orientation on no part, so the look cannot follow the prop by itself.
   */
  vertical: { list: styles.vertical } satisfies NavigationMenuStyle.Styles,
});
