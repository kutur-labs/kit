// Slider: the elements of effect/ui/kit's Slider, drawn. Each takes the view's `h` and the parts
// `Slider` hands its view, applies its own part and returns the builder.

import type { Size, Tone } from "../design/looks.ts";
import type { Not, Styled } from "../mechanism/style.ts";
import type * as Component from "effect/ui/Component";
import type * as Html from "effect/ui/html/Html";
import type * as Slider from "effect/ui/kit/Slider";
import type * as View from "effect/ui/View";

import * as stylex from "@stylexjs/stylex";

import { control, field, focus, sizes, tones } from "../design/looks.ts";
import {
  box,
  color,
  font,
  layers,
  palette,
  radius,
  shadow,
  size,
  space,
  tone,
} from "../design/tokens.stylex.ts";

export { Slider } from "effect/ui/kit/Slider";

/** What `Slider`'s view gets: its parts, and its state as plain values. */
export type SliderParts = Component.Headless.Parts<typeof Slider.Slider>;

// The thumb is the line square, as an icon is. At the least and the greatest value its centre is
// on the control's edge, so the control stands this much and the cap in from the root's edges:
// the thumb then lies in the root's cap at either end, where a field's icon lies, under a label
// that starts where it does.
const half = "0.5lh";

// The thickness of the track, as a progress bar's.
const thickness = "0.375rem";

// Properties effect/ui/kit counts the parts' places in, from the left and the bottom in either
// direction: a style cannot move them.
type Counted = Not<
  "left" | "right" | "top" | "bottom" | "insetInline" | "insetBlock" | "inset" | "translate"
>;

const s = stylex.create({
  // The label at the start and the value at the end, over the control.
  root: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    alignItems: "baseline",
    columnGap: space.x3,
    inlineSize: "100%",
    minInlineSize: 0,
    color: color.fg,
    fontFamily: font.sans,
    fontSize: box.font,
    lineHeight: box.line,
  },
  // As tall as its container, the control taking what the label leaves, and as wide as the
  // label and the value.
  verticalRoot: {
    gridTemplateRows: "auto minmax(0, 1fr)",
    justifyItems: "center",
    inlineSize: "auto",
    blockSize: "100%",
  },
  // The value's text, at the end of the label's line: quiet by its weight and its color, and its
  // end where the track's is. Its digits keep one width, so it does not shake as the value moves.
  value: {
    gridColumnStart: 2,
    paddingInline: size.cap,
    color: color.fgMuted,
    fontVariantNumeric: "tabular-nums",
    fontWeight: font.quiet,
    whiteSpace: "nowrap",
  },
  // What takes the presses: a control's height across the track, so a slider stands in a row of
  // controls as they do. effect/ui/kit counts the thumbs' and the indicator's places along its
  // content box. A browser takes a touch drag for a scroll without `touch-action`.
  control: {
    position: "relative",
    display: "flex",
    alignItems: "center",
    gridColumnStart: 1,
    gridColumnEnd: -1,
    blockSize: size.height,
    marginBlock: 0,
    marginInline: `calc(${size.cap} + ${half})`,
    touchAction: "none",
    cursor: "pointer",
  },
  verticalControl: {
    flexDirection: "column",
    justifyContent: "center",
    inlineSize: size.height,
    blockSize: "auto",
    minBlockSize: "10rem",
    marginBlock: `calc(${size.cap} + ${half})`,
    marginInline: 0,
  },
  // A well as long as the control and half a thumb at each end, so it starts and ends where the
  // thumb does at either end of the range. The half thumbs are its inline borders, in its own
  // color: its padding box, which places the indicator, is then the control's content box.
  // Forced colors keep it, in GrayText.
  track: {
    position: "relative",
    boxSizing: "content-box",
    flexGrow: 1,
    blockSize: thickness,
    marginInline: `calc(-1 * ${half})`,
    borderBlockWidth: 0,
    borderInlineWidth: half,
    borderStyle: "solid",
    borderColor: { default: color.bgHover, "@media (forced-colors: active)": "GrayText" },
    borderRadius: radius.full,
    backgroundColor: { default: color.bgHover, "@media (forced-colors: active)": "GrayText" },
    forcedColorAdjust: "none",
  },
  verticalTrack: {
    inlineSize: thickness,
    blockSize: "auto",
    marginBlock: `calc(-1 * ${half})`,
    marginInline: 0,
    borderBlockWidth: half,
    borderInlineWidth: 0,
  },
  // The range from the least value, or from the lower thumb, to the thumb, in the tone. It reaches
  // half a thumb back, under the thumb or to the track's start. Forced colors keep it, in
  // Highlight: the tone is a system color there.
  indicator: {
    position: "absolute",
    insetBlock: 0,
    // oxlint-disable-next-line kit/effect-ui-look-level -- SliderIndicator's `style` excludes the insets: effect/ui/kit counts the place from the left in either direction
    left: `calc(var(--slider-indicator-start) - ${half})`,
    inlineSize: `calc(var(--slider-indicator-size) + ${half})`,
    borderRadius: radius.full,
    backgroundColor: tone.base,
    forcedColorAdjust: "none",
  },
  verticalIndicator: {
    insetBlock: "auto",
    // oxlint-disable-next-line kit/effect-ui-look-level -- SliderIndicator's `style` excludes the insets: effect/ui/kit counts the place from the bottom
    left: 0,
    // oxlint-disable-next-line kit/effect-ui-look-level -- as above
    bottom: `calc(var(--slider-indicator-start) - ${half})`,
    inlineSize: "100%",
    blockSize: `calc(var(--slider-indicator-size) + ${half})`,
  },
  // The knob, the line square, centred on its value and raised off the track: the page's color
  // in a hairline at 3:1 on a light page, the text's on a dark one. Its <input> has the focus, so
  // `focus.within` draws the ring for it, and forced colors draw its edge as an outline inside it.
  thumb: {
    [layers.edge]: shadow.edgeStrong,
    position: "absolute",
    // oxlint-disable-next-line kit/effect-ui-look-level -- SliderThumb's `style` excludes the insets: effect/ui/kit counts the place from the left in either direction
    left: "var(--slider-thumb-position)",
    // oxlint-disable-next-line kit/effect-ui-look-level -- as above
    top: "50%",
    boxSizing: "border-box",
    inlineSize: size.icon,
    blockSize: size.icon,
    borderRadius: radius.full,
    outlineColor: {
      default: "transparent",
      "@media (forced-colors: active)": {
        default: "ButtonBorder",
        ":has(:focus-visible)": "Highlight",
      },
    },
    outlineOffset: {
      default: 2,
      "@media (forced-colors: active)": { default: -1, ":has(:focus-visible)": 2 },
    },
    outlineStyle: {
      default: "none",
      ":has(:focus-visible)": "solid",
      "@media (forced-colors: active)": "solid",
    },
    outlineWidth: {
      default: 2,
      "@media (forced-colors: active)": { default: 1, ":has(:focus-visible)": 2 },
    },
    backgroundColor: `light-dark(${palette.bg}, ${palette.fg})`,
    cursor: "grab",
    translate: "-50% -50%",
    // The thumb is smaller than a pointer's target: a box of the target's size takes the pointer
    // for it.
    "::before": {
      content: '""',
      position: "absolute",
      top: "50%",
      left: "50%",
      inlineSize: size.target,
      blockSize: size.target,
      translate: "-50% -50%",
    },
  },
  verticalThumb: {
    // oxlint-disable-next-line kit/effect-ui-look-level -- SliderThumb's `style` excludes the insets: effect/ui/kit counts the place from the bottom
    left: "50%",
    // oxlint-disable-next-line kit/effect-ui-look-level -- as above
    top: "auto",
    // oxlint-disable-next-line kit/effect-ui-look-level -- as above
    bottom: "var(--slider-thumb-position)",
    translate: "-50% 50%",
  },
  // On the control and the thumbs while a thumb is dragged: the drag follows the pointer off them.
  dragging: { cursor: "grabbing" },
});

/**
 * The element with `role="group"` around the other parts: the label and the value over the
 * control. `tone` is the indicator's, the accent unless given. Name it with `aria-labelledby`.
 */
export const SliderRoot = <Msg>(
  h: Html.H<Msg>,
  slider: Pick<SliderParts, "root" | "orientation">,
  options: Styled &
    Readonly<{
      /** Left out, the size around the slider, and `md` on a page. */
      size?: Size | undefined;
      /** The indicator's color: `accent` (default), `neutral` or `danger`. */
      tone?: Tone | undefined;
    }> = {},
) =>
  slider.root(
    h.div.attrs(
      stylex.attrs(
        s.root,
        options.size !== undefined && sizes[options.size],
        tones[options.tone ?? "accent"],
        slider.orientation === "vertical" && s.verticalRoot,
        options.style,
      ),
    ),
  );

/**
 * The `<div>` that names the slider, over the control at its start: where the thumb lies at the
 * least value. Point the thumbs' inputs at it with `aria-labelledby`, or name them on their own.
 */
export const SliderLabel = <Msg>(h: Html.H<Msg>, options: Styled = {}) =>
  h.div.attrs(stylex.attrs(field.label, options.style));

/** The `<output>` for the value's text, which the app writes, at the end of the label's line. */
export const SliderValue = <Msg>(
  h: Html.H<Msg>,
  slider: Pick<SliderParts, "value">,
  options: Styled = {},
) => slider.value(h.output.attrs(stylex.attrs(s.value, options.style)));

/**
 * The `<div>` that takes the presses, around the track and the thumbs, as tall as a control. A
 * vertical one is as tall as the root, and 10rem at least. Disabled, it dims and takes no
 * pointer; the label and the value stay as they are, so what the slider is for still reads.
 */
export const SliderControl = <Msg>(
  h: Html.H<Msg>,
  slider: Pick<SliderParts, "control" | "orientation" | "dragging" | "disabled">,
  options: Styled<Not<"marginInline" | "marginBlock" | "touchAction">> = {},
) =>
  slider.control(
    h.div.attrs(
      stylex.attrs(
        s.control,
        slider.orientation === "vertical" && s.verticalControl,
        slider.dragging && s.dragging,
        slider.disabled && control.disabled,
        options.style,
      ),
    ),
  );

/** The well inside the control, which the indicator fills. */
export const SliderTrack = <Msg>(
  h: Html.H<Msg>,
  slider: Pick<SliderParts, "track" | "orientation">,
  options: Styled<
    Not<"marginInline" | "marginBlock" | "borderInlineWidth" | "borderBlockWidth">
  > = {},
) =>
  slider.track(
    h.div.attrs(
      stylex.attrs(s.track, slider.orientation === "vertical" && s.verticalTrack, options.style),
    ),
  );

/** The filled range inside the track, in the root's tone. */
export const SliderIndicator = <Msg>(
  h: Html.H<Msg>,
  slider: Pick<SliderParts, "indicator" | "orientation">,
  options: Styled<Counted & Not<"inlineSize" | "blockSize">> = {},
) =>
  slider.indicator(
    h.div.attrs(
      stylex.attrs(
        s.indicator,
        slider.orientation === "vertical" && s.verticalIndicator,
        options.style,
      ),
    ),
  );

/**
 * The knob of the value at `index`, around `input`, the `<input type="range">` that takes the
 * focus, the keys and the form value. Name the input, as `h.input.attr("aria-label", "Volume")`.
 */
export const SliderThumb = <Msg, I extends View.PartTarget<"input">>(
  h: Html.H<Msg>,
  slider: Pick<SliderParts, "thumb" | "orientation" | "dragging">,
  thumb: Readonly<{ input: I; index?: number | undefined }>,
  options: Styled<Counted & Not<"boxShadow" | "position">> = {},
  // Written out: effect/ui/kit types the part's result with a helper of a module it does not
  // export, which a declaration file of this package could not name.
): Html.Element<Msg, View.Requirements<I>, Html.Events, HTMLDivElement, "div"> =>
  slider.thumb({
    element: h.div.attrs(
      stylex.attrs(
        focus.within,
        s.thumb,
        slider.orientation === "vertical" && s.verticalThumb,
        slider.dragging && s.dragging,
        options.style,
      ),
    ),
    input: thumb.input,
    index: thumb.index,
  });

/**
 * The control with its track, its indicator and a thumb for each of `inputs`, in the order of
 * the values: one input for one value, two for a range.
 */
export const SliderContent = <Msg, I extends View.PartTarget<"input">>(
  h: Html.H<Msg>,
  slider: Pick<
    SliderParts,
    "control" | "track" | "indicator" | "thumb" | "orientation" | "dragging" | "disabled"
  >,
  inputs: ReadonlyArray<I>,
  options: Styled<Not<"marginInline" | "marginBlock" | "touchAction">> = {},
) =>
  SliderControl(h, slider, options).children(
    SliderTrack(h, slider).children(SliderIndicator(h, slider)),
    inputs.map((input, index) => SliderThumb(h, slider, { input, index })),
  );
