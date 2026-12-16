import type { Through } from "../internal/through.ts";
// NumberField: the elements of effect/ui/kit's NumberField, drawn. A field for a number with a
// minus button in its start cap and a plus button in its end cap, and a scrub area, usually
// around its label, that a drag across changes the number from.
import type * as Part from "@kutur-kit/strict-css/Part";
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiNumberField from "effect/ui/kit/NumberField";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";
import * as Override from "@kutur-kit/strict-css/Override";

import { Icon, Minus, Plus } from "../design/icons.ts";
import { input } from "./input.css.ts";
import {
  centred,
  group,
  type number,
  root,
  scrubArea,
  scrubAreaCursor,
  stepper,
} from "./number-field.css.ts";

export { NumberField } from "effect/ui/kit/NumberField";

/** What `NumberField`'s view gets: its parts, and its state as plain values. */
export type NumberFieldParts = Component.Headless.Parts<typeof UiNumberField.NumberField>;

/**
 * The `<div>` around the field: the scrub area or label, the group and what goes under it, a
 * gap apart, as a `FieldRoot`'s parts are. `size` is the size of all of them.
 */
export const NumberFieldRoot = <Msg>(
  h: Html.H<Msg>,
  numberField: Pick<NumberFieldParts, "root">,
  options: Recipe.Options<typeof root> = {},
) =>
  Style.on(h, "div", root, {
    props: { size: options.size },
    override: options.style,
    part: numberField.root,
  });

/**
 * The `<div>` the page lays out around the input and its buttons: as wide as its container.
 * Chain `NumberFieldDecrement`, `NumberFieldInput` and `NumberFieldIncrement` on it, in that
 * order.
 */
export const NumberFieldGroup = <Msg>(
  h: Html.H<Msg>,
  numberField: Pick<NumberFieldParts, "group">,
  options: Recipe.Options<typeof group> = {},
) => Style.on(h, "div", group, { override: options.style, part: numberField.group });

/** What `NumberFieldInput` takes. */
export interface NumberFieldInputOptions<Msg> {
  /** The value is wrong: the edge and the focus ring take the danger color. */
  readonly invalid?: boolean | undefined;
  /** An override of the `<input>`: an Input's, less the number's place and its digits. */
  readonly style?: Part.OverrideOf<typeof number> | undefined;
  /**
   * Another part the `<input>` goes through first, as a field's `control`. An id of the
   * caller's is given here too, as `(element) => element.id("seats")`: effect/ui/kit reads it
   * where its own part runs, for the buttons' `aria-controls`.
   */
  readonly part?: Through<Msg, "input"> | undefined;
}

/**
 * The `<input>`: a field's box, the number centred between the buttons. Pass a `Field`'s
 * control as `part`, and its `invalid`.
 */
export const NumberFieldInput = <Msg>(
  h: Html.H<Msg>,
  numberField: Pick<NumberFieldParts, "input" | "disabled">,
  options: NumberFieldInputOptions<Msg> = {},
) =>
  Style.on(h, "input", input, {
    props: { adorned: "both", invalid: options.invalid, disabled: numberField.disabled },
    override: Override.compose(centred, options.style),
    part: (element) =>
      numberField.input(options.part === undefined ? element : options.part(element)),
  });

/** What a stepper takes: an override, and `disabled`, which takes this button alone out of use. */
export type NumberFieldStepperOptions = Recipe.Options<typeof stepper, "side">;

// A button of a field that is off or read-only steps nothing: it dims and takes no pointer.
const stepperProps = (
  numberField: Pick<NumberFieldParts, "disabled" | "readOnly">,
  side: Recipe.Props<typeof stepper>["side"],
  options: NumberFieldStepperOptions,
) => ({
  side,
  disabled: numberField.disabled || numberField.readOnly || options.disabled === true,
});

/** The minus in the start cap, which effect/ui/kit names "Decrease". */
export const NumberFieldDecrement = <Msg>(
  h: Html.H<Msg>,
  numberField: Pick<NumberFieldParts, "decrement" | "disabled" | "readOnly">,
  options: NumberFieldStepperOptions = {},
) =>
  Style.on(h, "button", stepper, {
    props: stepperProps(numberField, "start", options),
    override: options.style,
    part: (element) => numberField.decrement({ element, disabled: options.disabled }),
  }).children(Minus(h));

/** The plus in the end cap, which effect/ui/kit names "Increase". */
export const NumberFieldIncrement = <Msg>(
  h: Html.H<Msg>,
  numberField: Pick<NumberFieldParts, "increment" | "disabled" | "readOnly">,
  options: NumberFieldStepperOptions = {},
) =>
  Style.on(h, "button", stepper, {
    props: stepperProps(numberField, "end", options),
    override: options.style,
    part: (element) => numberField.increment({ element, disabled: options.disabled }),
  }).children(Plus(h));

/** What `NumberFieldScrubArea` takes beside its recipe's `direction` and an override. */
export type NumberFieldScrubAreaOptions = Recipe.Options<typeof scrubArea, "locked"> & {
  /** How many pixels the pointer moves for one step: 2 when left out. */
  readonly pixelSensitivity?: number | undefined;
  /** How far the cursor goes from the area before it comes back on the other side. */
  readonly teleportDistance?: number | undefined;
};

/**
 * A `<span>` that a drag across changes the number from: put the field's label in it. Its
 * cursor says which way to drag. Chain `NumberFieldScrubAreaCursor` in it as well.
 */
export const NumberFieldScrubArea = <Msg>(
  h: Html.H<Msg>,
  numberField: Pick<NumberFieldParts, "scrubArea" | "disabled" | "readOnly">,
  options: NumberFieldScrubAreaOptions = {},
) => {
  const { direction, pixelSensitivity, teleportDistance, style } = options;

  return Style.on(h, "span", scrubArea, {
    props: { direction, locked: numberField.disabled || numberField.readOnly },
    override: style,
    part: (element) =>
      numberField.scrubArea({ element, direction, pixelSensitivity, teleportDistance }),
  });
};

/**
 * The cursor that stands in for the pointer while a drag holds it: arrows both ways.
 * `undefined` unless a drag is under way.
 */
export const NumberFieldScrubAreaCursor = <Msg>(
  h: Html.H<Msg>,
  numberField: Pick<NumberFieldParts, "scrubAreaCursor">,
  options: Recipe.Options<typeof scrubAreaCursor> = {},
) =>
  Style.on(h, "span", scrubAreaCursor, {
    override: options.style,
    part: numberField.scrubAreaCursor,
  })?.children(Icon(h, "M1.75 8h12.5", "m4.25 5.5-2.5 2.5 2.5 2.5", "m11.75 5.5 2.5 2.5-2.5 2.5"));
