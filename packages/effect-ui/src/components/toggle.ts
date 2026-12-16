// Toggle: effect/ui/kit's Toggle, drawn: a button that stays pressed, with the variant, tone and
// size every pressable control takes.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Html from "effect/ui/html/Html";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import * as UiToggle from "effect/ui/kit/Toggle";

import { toggle } from "./toggle.css.ts";

/**
 * effect/ui/kit's `Toggle` options, the recipe's props and `style` for a caller's override.
 * `Style.on` makes the element, so a caller gives none: a key or an id is chained on the result.
 */
export type ToggleOptions<Msg, R = never> = Omit<
  Parameters<typeof UiToggle.Toggle<Msg, R>>[1],
  "element"
> &
  Recipe.Options<typeof toggle, "pressed" | "disabled">;

/**
 * effect/ui/kit's `Toggle`, drawn: call it as you would `Toggle`, with `variant`, `tone`, `size`,
 * `icon` and `style` beside `props` and `onToggle`, and chain its label on the result. Keep its
 * name the same in both states: `aria-pressed` says which it is in.
 */
export const Toggle = <Msg, R = never>(
  h: Pick<Html.H<Msg>, "button">,
  options: ToggleOptions<Msg, R>,
) => {
  const { variant, tone, size, icon, style, ...kit } = options;

  return Style.on(h, "button", toggle, {
    props: {
      variant,
      tone,
      size,
      icon,
      pressed: kit.props.pressed,
      disabled: kit.props.disabled === true,
    },
    override: style,
    part: (element) => UiToggle.Toggle(h, { ...kit, element }),
  });
};
