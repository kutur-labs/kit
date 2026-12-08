// Button. An ordinary module: it makes no style, and chooses none.
import type * as Recipe from "../../../src/Recipe.ts";
import type * as Html from "effect/ui/html/Html";

import * as UiButton from "effect/ui/kit/Button";

import * as Style from "../../../src/effect-ui/Style.ts";
import { button } from "./button.css.ts";

/** What effect/ui/kit takes, what a caller chooses, and `style`. `disabled` is the part's own. */
export type ButtonOptions<Msg, R = never> = Omit<
  NonNullable<Parameters<typeof UiButton.Button<Msg, R>>[1]>,
  // `Style.on` makes the element, so a caller gives none.
  "element"
> &
  Recipe.Options<typeof button, "disabled">;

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
