// Button: effect/ui/kit's Button, drawn. A variant, a tone and a size, the same three names every
// pressable control of the library takes.

import type { Caps, Size, Tone, Variant } from "../design/looks.ts";
import type { Not, Styled } from "../mechanism/style.ts";
import type * as Html from "effect/ui/html/Html";

import * as stylex from "@stylexjs/stylex";
import * as UiButton from "effect/ui/kit/Button";

import { caps, control, focus, held, sizes, tones, variants } from "../design/looks.ts";

/** How a button is drawn. */
export interface ButtonLook {
  /** `solid` for the one main action of a view, `outline` (default) for the rest. */
  readonly variant?: Variant | undefined;
  /** `neutral` (default), `accent` for the brand's action, `danger` for one that destroys. */
  readonly tone?: Tone | undefined;
  /** Left out, the size around the button: its field's or its toolbar's, and `md` on a page. */
  readonly size?: Size | undefined;
  /**
   * Which ends hold an icon: `start`, `end`, `both`, or `only` for one icon and no label, which
   * `aria-label` then names. That end's padding is the cap, so the icon is concentric with the
   * corner and an icon alone makes a square.
   */
  readonly icon?: Caps | undefined;
  /**
   * Keeps the look it has under the pointer: the trigger of an open popup, a pressed toggle.
   * Pass the value effect/ui/kit gives the view, as `active: dialog.open`.
   */
  readonly active?: boolean | undefined;
}

/**
 * A button's styles as a value, for an element that is no `Button`:
 * `h.a.attrs({ href, ...stylex.attrs(buttonStyles({ variant: "ghost" })) })`.
 */
export const buttonStyles = ({
  variant = "outline",
  tone = "neutral",
  size,
  icon,
  active = false,
}: ButtonLook = {}) =>
  [
    focus.ring,
    control.base,
    size !== undefined && sizes[size],
    icon !== undefined && caps[icon],
    tones[tone],
    variants[variant],
    active && held[variant],
  ] as const;

/**
 * effect/ui/kit's `Button` options, with the look and styles of the caller's over it. The
 * button's shadow holds its focus ring, so a style sets `layers.edge` and not `boxShadow`.
 */
export type ButtonOptions<Msg, R = never> = NonNullable<
  Parameters<typeof UiButton.Button<Msg, R>>[1]
> &
  ButtonLook &
  Styled<Not<"boxShadow">>;

/**
 * effect/ui/kit's `Button`, drawn: call it as you would `Button`, with `variant`, `tone`, `size`
 * and `style` beside `props` and `onPress`. It returns the `<button>` builder, so a part that
 * wants a button takes it: `dialog.trigger(Button(h, { variant: "solid" }))`. Restyle it with
 * `style`: a `.class(...)` chained on the result replaces the look.
 */
export const Button = <Msg, R = never>(
  h: Pick<Html.H<Msg>, "button">,
  options: ButtonOptions<Msg, R> = {},
) => {
  const { variant, tone, size, icon, active, style, ...button } = options;

  return UiButton.Button(h, {
    ...button,
    element: (button.element ?? h.button).attrs(
      stylex.attrs(
        buttonStyles({ variant, tone, size, icon, active }),
        button.props?.disabled === true && control.disabled,
        style,
      ),
    ),
  });
};
