// RadioGroup: the elements of effect/ui/kit's RadioGroup, drawn. Each takes the view's `h` and
// the parts `RadioGroup` hands its view, applies its own part and returns the builder.

import type { Size } from "../design/looks.ts";
import type { Not, Styled } from "../mechanism/style.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as RadioGroup from "effect/ui/kit/RadioGroup";

import * as stylex from "@stylexjs/stylex";

import { choice, control, field, focus, sizes } from "../design/looks.ts";
import { radius, time } from "../design/tokens.stylex.ts";

export { RadioGroup } from "effect/ui/kit/RadioGroup";

/** What `RadioGroup`'s view gets: its parts, and its state as plain values. */
export type RadioGroupParts = Component.Headless.Parts<typeof RadioGroup.RadioGroup>;

/** One radio, as the group's `items` hold it. */
export type RadioGroupItem = Readonly<{
  value: string;
  disabled?: boolean | undefined;
  readOnly?: boolean | undefined;
}>;

const s = stylex.create({
  // A dot in the tone's label color, 2/5 of the ring on whole pairs of pixels, so it centres on a
  // pixel in a ring of an even size. It grows in and fades out; under reduced motion it only
  // fades. effect/ui/kit draws it for a first frame as starting and keeps it while it ends,
  // until its transition does, and hands the view no value for either: the attributes say so.
  dot: {
    inlineSize: "round(nearest, calc(1lh * 0.4), 2px)",
    blockSize: "round(nearest, calc(1lh * 0.4), 2px)",
    borderRadius: radius.full,
    backgroundColor: "currentColor",
    opacity: { default: 1, ":is([data-starting-style], [data-ending-style])": 0 },
    scale: {
      default: 1,
      "@media (prefers-reduced-motion: no-preference)": {
        default: 1,
        ":is([data-starting-style], [data-ending-style])": 0.4,
      },
    },
    transitionDuration: time.fast,
    transitionProperty: "opacity, scale",
    transitionTimingFunction: time.out,
  },
});

/**
 * The `<div role="radiogroup">` around the radios, each in a `choice.row` with its label, one
 * under the other. Pass `style: choice.inline` for a row of them. Name it with
 * `aria-labelledby`.
 */
export const RadioGroupRoot = <Msg>(
  h: Html.H<Msg>,
  radioGroup: Pick<RadioGroupParts, "root">,
  options: Styled &
    Readonly<{
      /** Left out, the size around the group, and `md` on a page. */
      size?: Size | undefined;
    }> = {},
) =>
  radioGroup.root(
    h.div.attrs(
      stylex.attrs(choice.group, options.size !== undefined && sizes[options.size], options.style),
    ),
  );

/** The dot inside a picked radio. `undefined` while its radio is not picked and has left. */
export const RadioGroupIndicator = <Msg>(
  h: Html.H<Msg>,
  radioGroup: Pick<RadioGroupParts, "indicator">,
  value: string,
  options: Styled = {},
) =>
  radioGroup.indicator({
    element: h.span.attrs(stylex.attrs(s.dot, options.style)),
    value,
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
  options: Styled<Not<"boxShadow">> = {},
) =>
  radioGroup
    .radio({
      element: h.button.attrs(
        stylex.attrs(
          focus.ring,
          choice.mark,
          choice.round,
          radioGroup.value === item.value && choice.on,
          radioGroup.invalid && field.invalid,
          (radioGroup.readOnly || item.readOnly === true) && choice.readOnly,
          (radioGroup.disabled || item.disabled === true) && control.disabled,
          options.style,
        ),
      ),
      value: item.value,
    })
    .children(RadioGroupIndicator(h, radioGroup, item.value));
