// Button: effect/ui/kit's Button, drawn.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Html from "effect/ui/html/Html";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import * as UiButton from "effect/ui/kit/Button";

import { button } from "./button.css.ts";

/**
 * effect/ui/kit's `Button` options, the recipe's props and `style` for a caller's override.
 * `Style.on` makes the element, so a caller gives none: a key or an id is chained on the result.
 *
 * `part` is a component of effect/ui/kit the button goes through first, as a detached trigger:
 * `Button(h, { part: (element) => DialogTrigger(h, { element, props: { open }, onPress }) })`.
 * A part that is generic in its element takes the drawn button instead:
 * `dialog.trigger(Button(h))`.
 */
export type ButtonOptions<Msg, R = never> = Omit<Kit<Msg, R>, "element"> &
  Recipe.Options<typeof button, "disabled"> & {
    readonly part?: Through<Msg> | undefined;
  };

// A function's parameters are compared both ways where it is declared as a method, and one way
// as a property. Read off a method, `part` is a property that options written for no message
// give to a button of any.
type Through<Msg> = {
  through(element: Style.Lend<Html.H<Msg>["button"]>): Given<Msg>;
}["through"];

type Kit<Msg, R> = NonNullable<Parameters<typeof UiButton.Button<Msg, R>>[1]>;

// The element effect/ui/kit's `Button` takes from a part: the lent one, as a component of the
// kit returns it.
type Given<Msg> = NonNullable<Kit<Msg, Style.Lent>["element"]>;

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
  const { variant, tone, size, icon, active, style, part, ...kit } = options;

  return Style.on(h, "button", button, {
    props: { variant, tone, size, icon, active, disabled: kit.props?.disabled === true },
    override: style,
    part: (element) =>
      UiButton.Button(h, { ...kit, element: part === undefined ? element : part(element) }),
  });
};
