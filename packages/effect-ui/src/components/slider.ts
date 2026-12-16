// Slider: the elements of effect/ui/kit's Slider, drawn. Each takes the view's `h` and the parts
// `Slider` hands its view, applies its own part and returns the element.
import type * as Recipe from "@kutur-kit/strict-css/Recipe";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as UiSlider from "effect/ui/kit/Slider";

import * as Style from "@kutur-kit/strict-css/effect-ui/Style";

import { controlBox, indicator, label, root, thumb, track, value } from "./slider.css.ts";

export { Slider } from "effect/ui/kit/Slider";

/** What `Slider`'s view gets: its parts, and its state as plain values. */
export type SliderParts = Component.Headless.Parts<typeof UiSlider.Slider>;

/**
 * The element with `role="group"` around the other parts: the label and the value over the
 * control. `tone` is the indicator's, the accent unless given. Name it with `aria-labelledby`.
 */
export const SliderRoot = <Msg>(
  h: Html.H<Msg>,
  slider: Pick<SliderParts, "root" | "orientation">,
  options: Recipe.Options<typeof root, "orientation"> = {},
) =>
  Style.on(h, "div", root, {
    props: { size: options.size, tone: options.tone, orientation: slider.orientation },
    override: options.style,
    part: slider.root,
  });

/**
 * The `<div>` that names the slider, over the control at its start: where the thumb lies at the
 * least value. Point the thumbs' inputs at it with `aria-labelledby`, or name them on their own.
 */
export const SliderLabel = <Msg>(h: Html.H<Msg>, options: Recipe.Options<typeof label> = {}) =>
  Style.on(h, "div", label, { override: options.style });

/** The `<output>` for the value's text, which the app writes, at the end of the label's line. */
export const SliderValue = <Msg>(
  h: Html.H<Msg>,
  slider: Pick<SliderParts, "value">,
  options: Recipe.Options<typeof value> = {},
) => Style.on(h, "output", value, { override: options.style, part: slider.value });

/** What `SliderControl` and `SliderContent` take: an override of the control. */
export type SliderControlOptions = Recipe.Options<
  typeof controlBox,
  "orientation" | "dragging" | "disabled"
>;

/**
 * The `<div>` that takes the presses, around the track and the thumbs, as tall as a control. A
 * vertical one is as tall as the root, and 10rem at least. Disabled, it dims and takes no
 * pointer; the label and the value stay as they are, so what the slider is for still reads.
 */
export const SliderControl = <Msg>(
  h: Html.H<Msg>,
  slider: Pick<SliderParts, "control" | "orientation" | "dragging" | "disabled">,
  options: SliderControlOptions = {},
) =>
  Style.on(h, "div", controlBox, {
    props: {
      orientation: slider.orientation,
      dragging: slider.dragging,
      disabled: slider.disabled,
    },
    override: options.style,
    part: slider.control,
  });

/** The well inside the control, which the indicator fills. */
export const SliderTrack = <Msg>(
  h: Html.H<Msg>,
  slider: Pick<SliderParts, "track" | "orientation">,
  options: Recipe.Options<typeof track, "orientation"> = {},
) =>
  Style.on(h, "div", track, {
    props: { orientation: slider.orientation },
    override: options.style,
    part: slider.track,
  });

/** The filled range inside the track, in the root's tone. */
export const SliderIndicator = <Msg>(
  h: Html.H<Msg>,
  slider: Pick<SliderParts, "indicator" | "orientation">,
  options: Recipe.Options<typeof indicator, "orientation"> = {},
) =>
  Style.on(h, "div", indicator, {
    props: { orientation: slider.orientation },
    override: options.style,
    part: slider.indicator,
  });

/**
 * The `<input>` a thumb is given: `h.input`, with what names it chained on it. One type, and not
 * any input a part takes: `Style.on` holds what the thumb's part returns to the element it lent,
 * which it cannot tell of an element whose requirements are a type parameter.
 */
export type SliderInput<Msg> = ReturnType<Html.H<Msg>["input"]["attr"]>;

/**
 * The knob of the value at `index`, around `input`, the `<input type="range">` that takes the
 * focus, the keys and the form value. Name the input, as `h.input.attr("aria-label", "Volume")`.
 */
export const SliderThumb = <Msg>(
  h: Html.H<Msg>,
  slider: Pick<SliderParts, "thumb" | "orientation" | "dragging">,
  given: { readonly input: SliderInput<Msg>; readonly index?: number | undefined },
  options: Recipe.Options<typeof thumb, "orientation" | "dragging"> = {},
) =>
  Style.on(h, "div", thumb, {
    props: { orientation: slider.orientation, dragging: slider.dragging },
    override: options.style,
    part: (element) => slider.thumb({ element, input: given.input, index: given.index }),
  });

/**
 * The control with its track, its indicator and a thumb for each of `inputs`, in the order of
 * the values: one input for one value, two for a range.
 */
export const SliderContent = <Msg>(
  h: Html.H<Msg>,
  slider: Pick<
    SliderParts,
    "control" | "track" | "indicator" | "thumb" | "orientation" | "dragging" | "disabled"
  >,
  inputs: ReadonlyArray<SliderInput<Msg>>,
  options: SliderControlOptions = {},
) =>
  SliderControl(h, slider, options).children(
    SliderTrack(h, slider).children(SliderIndicator(h, slider)),
    inputs.map((input, index) => SliderThumb(h, slider, { input, index })),
  );
