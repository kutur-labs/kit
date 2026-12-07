// Button: effect/ui/kit's Button, drawn.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Html from "effect/ui/html/Html";

import * as Style from "@kutur-kit/strict-css/Style";
import * as UiButton from "effect/ui/kit/Button";

import { button } from "./button.css.ts";

/**
 * effect/ui/kit's `Button` options, the recipe's props and `style` for a caller's override.
 * `Style.on` makes the element, so a caller gives none: a key or an id is chained on the result.
 */
export type ButtonOptions<Msg, R = never> = Omit<
  NonNullable<Parameters<typeof UiButton.Button<Msg, R>>[1]>,
  "element"
> &
  Recipe.Options<typeof button, "disabled">;

/**
 * effect/ui/kit's `Button`, drawn: call it as you would `Button`, with `variant`, `tone`, `size`,
 * `icon`, `active` and `style` beside `props` and `onPress`. It returns the `<button>`, so a
 * part that wants a button takes it: `dialog.trigger(Button(h, { variant: "solid" }))`. Its
 * class and its style are the recipe's: restyle it with `style`.
 */
export const Button = <Msg, R = never>(
  h: Pick<Html.H<Msg>, "button">,
  options: ButtonOptions<Msg, R> = {},
) => {
  const { variant, tone, size, icon, active, style, ...kit } = options;

  return Style.on(h, "button", button, {
    props: { variant, tone, size, icon, active, disabled: kit.props?.disabled === true },
    override: style,
    part: (element) => UiButton.Button(h, { ...kit, element }),
  });
};
