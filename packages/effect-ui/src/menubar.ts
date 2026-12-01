// Menubar: @effect/ui-kit's Menubar, drawn. A bar as tall as a control, with the edge of a field,
// that holds menus whose triggers are small quiet buttons: the bar's padding is what a control
// leaves around a small one, so each trigger is concentric with the bar.

import type { Menubar } from "@effect/ui-kit/Menubar";
import type * as Component from "@effect/ui/Component";
import type { Html } from "@effect/ui/html";
import type { Not, Styled } from "@kutur-kit/effect-ui-stylex/style";

import * as stylex from "@stylexjs/stylex";

import { sizes } from "./looks.ts";
import { color, layers, radius, shadow, space } from "./tokens.stylex.ts";

// The component itself is @effect/ui-kit's. Draw each menu inside the root with `Menu`, its
// trigger a `Button` with `variant: "ghost"` and `active: menu.open`.
export { Menubar } from "@effect/ui-kit/Menubar";

/** What `Menubar`'s view gets: its parts, and its state as plain values. */
export type MenubarParts = Component.Headless.Parts<typeof Menubar>;

const s = stylex.create({
  // A medium control's box around small ones: 36px tall with 4px around a 28px trigger. The edge
  // is a field's hairline; forced colors drop it, so there an outline inside the box is.
  root: {
    [layers.edge]: shadow.edge,
    boxSizing: "border-box",
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.x1,
    inlineSize: "fit-content",
    paddingBlock: space.x1,
    paddingInline: space.x1,
    borderRadius: {
      default: `calc(${radius.control} * 4 / 3)`,
      "@supports (corner-shape: squircle)": `calc(${radius.controlSmooth} * 4 / 3)`,
    },
    cornerShape: radius.curve,
    outlineColor: "CanvasText",
    outlineOffset: -1,
    outlineStyle: { default: "none", "@media (forced-colors: active)": "solid" },
    outlineWidth: 1,
    backgroundColor: color.raised,
    boxShadow: layers.edge,
  },
  // A vertical bar stands its menus under each other, as wide as the widest.
  vertical: { flexDirection: "column", alignItems: "stretch" },
});

/**
 * The bar. It sets the small size around its menus' triggers, and itself is a medium control
 * tall. It edges itself with a shadow, so `boxShadow` is not a style's to set: set `layers.edge`.
 */
export const MenubarRoot = <Msg>(
  h: Html.H<Msg>,
  menubar: Pick<MenubarParts, "root" | "orientation">,
  options: Styled<Not<"boxShadow">> = {},
) =>
  menubar.root(
    h.div.attrs(
      stylex.attrs(
        sizes.sm,
        s.root,
        menubar.orientation === "vertical" && s.vertical,
        options.style,
      ),
    ),
  );
