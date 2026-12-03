// Menubar: effect/ui/kit's Menubar, drawn. A bar as tall as a control, with the edge of a field,
// that holds menus whose triggers are small quiet buttons: the bar's padding is what a control
// leaves around a small one, so each trigger is concentric with the bar.

import type { Not, Styled } from "../mechanism/style.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as Menubar from "effect/ui/kit/Menubar";

import * as stylex from "@stylexjs/stylex";

import { edge, focus, sizes } from "../design/looks.ts";
import { color, layers, radius, shadow, space } from "../design/tokens.stylex.ts";

// The component itself is effect/ui/kit's. Draw each menu inside the root with `Menu`, its
// trigger a `Button` with `variant: "ghost"` and `active: menu.open`.
export { Menubar } from "effect/ui/kit/Menubar";

/** What `Menubar`'s view gets: its parts, and its state as plain values. */
export type MenubarParts = Component.Headless.Parts<typeof Menubar.Menubar>;

const s = stylex.create({
  // A medium control's box around small ones: 4px around each trigger, and a corner the
  // triggers' own 4px out. The edge is a field's hairline, under the ring; forced colors drop
  // it, and `edge.focusable`, before it, draws it there.
  root: {
    [layers.edge]: shadow.edge,
    [layers.surface]: color.raised,
    boxSizing: "border-box",
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.x1,
    inlineSize: "fit-content",
    paddingBlock: space.x1,
    paddingInline: space.x1,
    borderRadius: {
      default: radius.outset,
      "@supports (corner-shape: squircle)": radius.outsetSmooth,
    },
    cornerShape: radius.curve,
    backgroundColor: color.raised,
  },
  // A vertical bar stands its menus under each other, as wide as the widest.
  vertical: { flexDirection: "column", alignItems: "stretch" },
});

/**
 * The bar. It sets the small size around its menus' triggers, and itself is a medium control
 * tall. It edges itself with a shadow, so `boxShadow` is not a style's to set: set `layers.edge`.
 *
 * effect/ui/kit makes the bar the tab stop until it has found its triggers, as the server draws
 * it, and moves the keyboard's focus from it to a trigger then. Focused, it draws the ring inside
 * it, in its padding: its fill is what its triggers' rings leave behind them, so its own ring
 * would take that fill and not the page's as its gap. Forced colors paint that fill Canvas, as
 * the page, so there it draws its outline outside it, as `edge.focusable` does.
 */
export const MenubarRoot = <Msg>(
  h: Html.H<Msg>,
  menubar: Pick<MenubarParts, "root" | "orientation">,
  options: Styled<Not<"boxShadow">> = {},
) =>
  menubar.root(
    h.div.attrs(
      stylex.attrs(
        focus.ring,
        focus.inside,
        sizes.sm,
        edge.focusable,
        s.root,
        menubar.orientation === "vertical" && s.vertical,
        options.style,
      ),
    ),
  );
