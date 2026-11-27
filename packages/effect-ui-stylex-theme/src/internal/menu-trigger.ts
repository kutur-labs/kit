// What a Menubar tells the triggers of the menus inside it, so that they draw as items of the bar.
// A Menubar's root and a Menu's trigger are parts of two components on two elements, so neither
// look can read the other's state. The root sets custom properties, which the triggers inherit and
// read with the look of a button as their fallback. They are no tokens, hence the underscore: no
// app sets them, and they are set on an element, where a token's `--eus-*` property would change
// nothing.
import * as stylex from "@stylexjs/stylex";

import { color, shadow } from "../tokens.stylex.ts";

export const menuTrigger = stylex.create({
  // After base.button on a Menu's trigger, with base.hitArea. Outside a Menubar it changes the
  // look of nothing. The hover fill is the button's own, which an item of the bar shows only under
  // the pointer. Positioned for base.hitArea, which gives back the corners the radius takes from
  // the pointer: a trigger with a short label, as a bar's have, is little wider than a target.
  item: {
    position: "relative",
    borderWidth: "var(--_eus-menu-trigger-edge, 1px)",
    backgroundColor: {
      default: `var(--_eus-menu-trigger-fill, ${color.subtle})`,
      ":hover": { default: null, "@media (hover: hover)": color.subtle },
    },
    boxShadow: `var(--_eus-menu-trigger-shadow, ${shadow.control})`,
  },
  // While the trigger's menu is open: an item of the bar keeps the fill it has under the pointer.
  open: { backgroundColor: color.subtle },
  // On a Menubar's root. An item of the bar is its label alone: no edge, fill or shadow at rest.
  // Forced colors drop fills, so there an item keeps the edge, which the system draws.
  inBar: {
    "--_eus-menu-trigger-edge": { default: "0px", "@media (forced-colors: active)": "1px" },
    "--_eus-menu-trigger-fill": "transparent",
    "--_eus-menu-trigger-shadow": "none",
  },
});
