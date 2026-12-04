// Button: effect/ui/kit's Button, drawn. An ordinary module: it makes no style.
import type * as Part from "../../src/Part.ts";
import type * as Html from "effect/ui/html/Html";

import * as UiButton from "effect/ui/kit/Button";

import * as Style from "../../src/Style.ts";
import { button as ButtonPart, control, held, sizes, tones, variants } from "./button.css.ts";

export interface ButtonLook {
  readonly variant?: keyof typeof variants | undefined;
  readonly tone?: keyof typeof tones | undefined;
  readonly size?: keyof typeof sizes | undefined;
  /** Keeps the look it has under the pointer: the trigger of an open popup. */
  readonly active?: boolean | undefined;
}

/** A button's looks as a value, for an element that is no `Button`. */
export const buttonLooks = ({
  variant = "outline",
  tone = "neutral",
  size,
  active = false,
}: ButtonLook = {}) =>
  [
    control,
    size !== undefined && sizes[size],
    tones[tone],
    variants[variant],
    active && held[variant],
  ] as const;

export type ButtonOptions<Msg, R = never> = NonNullable<
  Parameters<typeof UiButton.Button<Msg, R>>[1]
> &
  ButtonLook & { readonly style?: Part.Override<typeof ButtonPart> | undefined };

export const Button = <Msg, R = never>(
  h: Pick<Html.H<Msg>, "button">,
  options: ButtonOptions<Msg, R> = {},
) => {
  const { variant, tone, size, active, style, ...button } = options;

  return (button.element ?? h.button).pipe(
    Style.part(
      ButtonPart,
      buttonLooks({ variant, tone, size, active }),
      style,
      (element: UiButton.ButtonElement<Msg, R>) => UiButton.Button(h, { ...button, element }),
    ),
  );
};
