// The button Toggle and a ToggleGroup's item share: the theme's button, marked while pressed.
import * as stylex from "@stylexjs/stylex";

import { color } from "../tokens.stylex.ts";
import { base } from "./base.ts";

const styles = stylex.create({
  // The edge takes the accent and the fill deepens, so a pressed toggle differs from a hovered
  // one, whose edge is color.control, by more than a color: the accent on the surface is the 3:1
  // WCAG 1.4.11 asks of a state. A plain value replaces base.button's hover edge, so the mark
  // stays under the pointer. The mix resolves on the toggle, so it follows a part's colors. Forced
  // colors drop the fill, so there it takes the system's selection colors, as list.activeItem
  // does; take base.systemColors with it. The color names the text's again: a `null` default
  // would remove base.button's and leave the browser's own for a button.
  pressed: {
    borderColor: color.accent,
    backgroundColor: {
      default: `color-mix(in oklab, ${color.text} 12%, ${color.surface})`,
      "@media (forced-colors: active)": "Highlight",
    },
    color: { default: color.text, "@media (forced-colors: active)": "HighlightText" },
  },
});

/** A toggle, by the state Toggle and a ToggleGroup's item share. */
export const toggle = (state: Readonly<{ pressed: boolean; disabled: boolean }>) => [
  base.button,
  base.focusRing,
  state.pressed && [styles.pressed, base.systemColors],
  state.disabled && base.disabledButton,
];
