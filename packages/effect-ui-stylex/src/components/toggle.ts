// Toggle: effect/ui/kit's Toggle, drawn: a button that stays pressed, with the variant, tone and
// size every pressable control takes.

import type { Caps, Pressable, Size, Tone } from "../design/looks.ts";
import type { Not, Styled } from "../mechanism/style.ts";
import type * as Html from "effect/ui/html/Html";

import * as stylex from "@stylexjs/stylex";
import * as UiToggle from "effect/ui/kit/Toggle";

import { control, pressed } from "../design/looks.ts";
import { buttonStyles } from "./button.ts";

/** How a toggle is drawn. */
export interface ToggleLook {
  /**
   * `outline` (default), or `ghost` in a toolbar. A solid or soft control has no look that tells
   * pressed from not, so a toggle has neither.
   */
  readonly variant?: Pressable | undefined;
  /** `neutral` (default), or the tone its pressed tint takes. */
  readonly tone?: Tone | undefined;
  /** Left out, the size around the toggle: its toolbar's, and `md` on a page. */
  readonly size?: Size | undefined;
  /** Which ends hold an icon, as a `Button`'s `icon`. Name an icon alone with `aria-label`. */
  readonly icon?: Caps | undefined;
}

/**
 * effect/ui/kit's `Toggle` options, with the look and styles of the caller's over it. Its shadow
 * holds its focus ring, so a style sets `layers.edge` and not `boxShadow`.
 */
export type ToggleOptions<Msg, R = never> = Parameters<typeof UiToggle.Toggle<Msg, R>>[1] &
  ToggleLook &
  Styled<Not<"boxShadow">>;

/**
 * effect/ui/kit's `Toggle`, drawn: a `Button` of the same variant, tone and size, which keeps a
 * deeper tint while pressed. Call it as you would `Toggle`, and chain its label on the result. Keep
 * its name the same in both states: `aria-pressed` says which it is in.
 */
export const Toggle = <Msg, R = never>(
  h: Pick<Html.H<Msg>, "button">,
  options: ToggleOptions<Msg, R>,
) => {
  const { variant = "outline", tone, size, icon, style, ...toggle } = options;

  return UiToggle.Toggle(h, {
    ...toggle,
    element: (toggle.element ?? h.button).attrs(
      stylex.attrs(
        buttonStyles({ variant, tone, size, icon }),
        toggle.props.pressed && pressed[variant],
        toggle.props.disabled === true && control.disabled,
        style,
      ),
    ),
  });
};
