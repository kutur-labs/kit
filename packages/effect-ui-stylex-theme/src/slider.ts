// @effect/ui-kit's Slider, styled by the theme, with `restyle`.
import { Slider as UiSlider } from "@effect/ui-kit/Slider";
import { SliderStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { field } from "./internal/field.ts";
import { themed } from "./internal/themed.ts";
import { color, shadow, size, space } from "./tokens.stylex.ts";

// Half a thumb. @effect/ui-kit puts a thumb's centre on the control's edge at the least and the
// greatest value, so the control stops this far short of the root at each end and the thumb
// stays inside the root.
const overhang = `calc(${size.mark} / 2)`;

const styles = stylex.create({
  // As wide as its container, as a field is: centred in a flex or grid cell, it would shrink to
  // its value.
  root: { display: "grid", gap: space.xs, inlineSize: "100%", color: color.text },
  // As tall as its container, and as wide as its value.
  verticalRoot: { justifyItems: "center", inlineSize: "auto", blockSize: "100%" },
  // What takes the presses, size.target across the track, which is thinner than a pointer target.
  // @effect/ui-kit counts the thumbs' and the indicator's percentages along its content box, so it
  // has no padding and is what they are placed against.
  control: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    blockSize: size.target,
    marginInline: overhang,
    cursor: "pointer",
  },
  // Stretches the track, which a percentage could not size in a control as tall as its content.
  verticalControl: {
    alignItems: "stretch",
    justifyContent: "center",
    inlineSize: size.target,
    blockSize: "100%",
    minBlockSize: "10rem",
    marginBlock: overhang,
    marginInline: 0,
  },
  track: { position: "relative", flexGrow: 1, blockSize: "0.25rem", borderRadius: 9999 },
  verticalTrack: { flexGrow: 0, inlineSize: "0.25rem", blockSize: "auto" },
  // @effect/ui-kit counts from the left in both directions, and from the bottom when vertical.
  indicator: {
    position: "absolute",
    left: "var(--slider-indicator-start)",
    inlineSize: "var(--slider-indicator-size)",
    blockSize: "100%",
    borderRadius: 9999,
    backgroundColor: color.accent,
  },
  verticalIndicator: {
    bottom: "var(--slider-indicator-start)",
    left: 0,
    inlineSize: "100%",
    blockSize: "var(--slider-indicator-size)",
  },
  // Centred on its value. The <input> inside has the focus, so the thumb draws the ring for it.
  thumb: {
    position: "absolute",
    top: "50%",
    left: "var(--slider-thumb-position)",
    boxSizing: "border-box",
    inlineSize: size.mark,
    blockSize: size.mark,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.accent,
    borderRadius: 9999,
    outlineColor: color.accent,
    outlineOffset: 2,
    outlineStyle: { default: "none", ":has(:focus-visible)": "solid" },
    outlineWidth: 2,
    backgroundColor: color.surface,
    boxShadow: shadow.control,
    cursor: "grab",
    translate: "-50% -50%",
  },
  verticalThumb: {
    top: "auto",
    bottom: "var(--slider-thumb-position)",
    left: "50%",
    translate: "-50% 50%",
  },
  // On the control too: a drag follows the pointer off the thumb.
  dragging: { cursor: "grabbing" },
  // The root dims; the parts under the pointer say why.
  still: { cursor: "not-allowed" },
});

// A thin track filled with the accent up to a round, raised thumb, in a control size.target
// across that takes the presses.
const look = {
  root: (state) => [
    styles.root,
    state.orientation === "vertical" && styles.verticalRoot,
    state.disabled && base.disabled,
  ],
  value: [field.label, field.value],
  control: (state) => [
    styles.control,
    state.orientation === "vertical" && styles.verticalControl,
    state.dragging && styles.dragging,
    state.disabled && styles.still,
  ],
  track: (state) => [
    styles.track,
    base.borderFill,
    state.orientation === "vertical" && styles.verticalTrack,
  ],
  indicator: (state) => [
    styles.indicator,
    state.orientation === "vertical" && styles.verticalIndicator,
  ],
  thumb: (state) => [
    styles.thumb,
    base.hitArea,
    state.orientation === "vertical" && styles.verticalThumb,
    state.dragging && styles.dragging,
    state.disabled && styles.still,
  ],
} satisfies SliderStyle.Styles;

// `Slider`'s call signature, as @effect/ui-kit types a function that wraps a component. Named, so
// that this package's declarations follow the installed @effect/ui-kit and do not spell out the
// props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiSlider<Msg, RV, RF>>[0],
  options: Parameters<typeof UiSlider<Msg, RV, RF>>[1],
) => ReturnType<typeof UiSlider<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<SliderStyle.Styles>>(
  ...layers: SliderStyle.Layers<List, [typeof look]>
): Call => SliderStyle.styled(UiSlider, look, ...layers);

/**
 * @effect/ui-kit's `Slider`, styled by the theme: call it in a view as you would `Slider`, and
 * keep `Slider` from `@effect/ui-kit` for what names the component. Draw
 * `slider.indicator(h.div)` inside `slider.track(h.div)`, and the track and each thumb inside
 * `slider.control(h.div)`. A vertical slider is as tall as its container, and at least 10rem.
 */
export const Slider = themed(restyle, {});
