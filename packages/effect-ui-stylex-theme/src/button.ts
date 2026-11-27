// @effect/ui-kit's Button, styled by the theme, with `restyle` and the `primary` and `quiet` layers.
import { Button as UiButton } from "@effect/ui-kit/Button";
import { ButtonStyle, type Styled } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { themed } from "./internal/themed.ts";
import { color } from "./tokens.stylex.ts";

const styles = stylex.create({
  // The hover moves the fill's lightness away from the surface, which onAccent defaults to, so the
  // label keeps the contrast tokenContrast checks on the accent: a mix toward the surface took a
  // 4.9:1 accent below 4.5:1. The scheme gives the direction, so a part that inverts its surface
  // without its color-scheme loses contrast on hover. It changes the fill rather than fading the
  // button, because an opacity here would replace base.disabledButton's. The fill shows through a
  // transparent edge, so the hover changes it to the rim. Under forced colors base.systemColors
  // keeps that edge transparent, and the Highlight fill bounds the button.
  primary: {
    borderColor: "transparent",
    backgroundColor: {
      default: color.accent,
      ":hover": {
        default: null,
        "@media (hover: hover)": `light-dark(oklch(from ${color.accent} calc(l - 0.06) c h), oklch(from ${color.accent} calc(l + 0.06) c h))`,
      },
    },
    color: color.onAccent,
  },
  // base.quietButton mutes its label for the icons in the theme's own close and dismiss buttons.
  // An action keeps the text color, so it does not read as disabled beside an outlined button.
  quiet: { color: color.text },
});

// A hairline on the subtle fill, size.control tall, its edge at 3:1 under the pointer.
const look = {
  root: (state) => [base.button, base.focusRing, state.disabled && base.disabledButton],
} satisfies ButtonStyle.Styles;

const restyle = <const List extends ReadonlyArray<ButtonStyle.Styles>>(
  ...layers: ButtonStyle.Layers<List, [typeof look]>
): Styled<typeof UiButton> => ButtonStyle.styled(UiButton, look, ...layers);

/**
 * @effect/ui-kit's `Button`, styled by the theme: call it as you would `Button`. The styles are
 * one class on the `<button>` it returns, which a `.class(...)` of yours does not replace.
 */
export const Button = themed(restyle, {
  /** A layer for the main action: filled with the accent, as `Button.restyle(Button.primary)`. */
  primary: { root: [styles.primary, base.systemColors] } satisfies ButtonStyle.Styles,
  /** A layer for a button drawn as its label alone, filled only under the pointer. */
  quiet: { root: [base.quietButton, styles.quiet] } satisfies ButtonStyle.Styles,
});
