// A view: it draws effect/ui/kit's Button with the recipe. It makes no style.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Html from "effect/ui/html/Html";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import * as UiButton from "effect/ui/kit/Button";

import { button } from "./button.css.ts";

// `Style.on` makes the element, so a caller gives none.
type Kit<Msg> = Omit<NonNullable<Parameters<typeof UiButton.Button<Msg>>[1]>, "element">;

/** The kit's options, the recipe's props, and `style` for a caller's override. */
export type ButtonOptions<Msg> = Kit<Msg> & Recipe.Options<typeof button>;

export const Button = <Msg>(h: Pick<Html.H<Msg>, "button">, options: ButtonOptions<Msg> = {}) => {
  const { variant, tone, wide, style, ...kit } = options;

  return Style.on(h, "button", button, {
    // Every prop of the recipe is named, so a variant added to it is an error here.
    props: { variant, tone, wide },
    override: style,
    // The kit's component is given the element `h` makes, before the seal.
    part: (element) => UiButton.Button(h, { ...kit, element }),
  });
};
