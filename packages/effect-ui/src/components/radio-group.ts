// RadioGroup: the elements of effect/ui/kit's RadioGroup, drawn. Each takes the view's `h` and
// the parts `RadioGroup` hands its view, applies its own part and returns the element.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiRadioGroup from "effect/ui/kit/RadioGroup";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { indicator, radio, root } from "./radio-group.css.ts";

export { RadioGroup } from "effect/ui/kit/RadioGroup";

/** What `RadioGroup`'s view gets: its parts, and its state as plain values. */
export type RadioGroupParts = Component.Headless.Parts<typeof UiRadioGroup.RadioGroup>;

/** One radio, as the group's `items` hold it. */
export interface RadioGroupItem {
  readonly value: string;
  readonly disabled?: boolean | undefined;
  readonly readOnly?: boolean | undefined;
}

/**
 * The `<div role="radiogroup">` around the radios, each in a `choice.row` with its label, one
 * under the other, or side by side with `inline`. Name it with `aria-labelledby`.
 */
export const RadioGroupRoot = <Msg>(
  h: Html.H<Msg>,
  radioGroup: Pick<RadioGroupParts, "root">,
  options: Recipe.Options<typeof root> = {},
) =>
  Style.on(h, "div", root, {
    props: { size: options.size, inline: options.inline },
    override: options.style,
    part: radioGroup.root,
  });

/** The dot inside a picked radio. `undefined` while its radio is not picked and has left. */
export const RadioGroupIndicator = <Msg>(
  h: Html.H<Msg>,
  radioGroup: Pick<RadioGroupParts, "indicator">,
  value: string,
  options: Recipe.Options<typeof indicator> = {},
) =>
  Style.on(h, "span", indicator, {
    override: options.style,
    part: (element) => radioGroup.indicator({ element, value }),
  });

/**
 * One radio: a ring, the line square, with its dot inside, filled with the accent while picked.
 * `item` is the one of the group's `items` it draws. Name it with a `<label>` whose `for` is its
 * id, in `choice.row` beside it.
 */
export const RadioGroupRadio = <Msg>(
  h: Html.H<Msg>,
  radioGroup: Pick<
    RadioGroupParts,
    "radio" | "indicator" | "value" | "disabled" | "readOnly" | "invalid"
  >,
  item: RadioGroupItem,
  options: Recipe.Options<typeof radio, "on" | "invalid" | "readOnly" | "disabled"> = {},
) =>
  Style.on(h, "button", radio, {
    props: {
      on: radioGroup.value === item.value,
      invalid: radioGroup.invalid,
      readOnly: radioGroup.readOnly || item.readOnly === true,
      disabled: radioGroup.disabled || item.disabled === true,
    },
    override: options.style,
    part: (element) => radioGroup.radio({ element, value: item.value }),
  }).children(RadioGroupIndicator(h, radioGroup, item.value));
