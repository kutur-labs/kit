// A style module: everything Slider's elements can be drawn with, a recipe each.
import * as Contrast from "@kutur-kit/strict-css/Contrast";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Focus from "@kutur-kit/strict-css/Focus";
import * as Forced from "@kutur-kit/strict-css/Forced";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";
import * as Surface from "@kutur-kit/strict-css/Surface";
import * as Token from "@kutur-kit/strict-css/Token";

import { rtl } from "../design/conds.css.ts";
import * as Facts from "../design/facts.css.ts";
import { disabled, field, sizes, themes, tones } from "../design/looks.css.ts";
import {
  box,
  color,
  glyph,
  layers,
  palette,
  pill,
  shadow,
  size,
  space,
  tone,
  type,
} from "../design/tokens.css.ts";

// The thumb is the line square, as an icon is. At the least and the greatest value its centre is
// on the control's edge, so the control stands this much and the cap in from the root's edges:
// the thumb then lies in the root's cap at either end, where a field's icon lies, under a label
// that starts where it does.
const half = "0.5lh";

// The thickness of the track, as a progress bar's.
const thickness = "0.375rem";

const inset = Css.plus(size.cap, half);

const outdent = Css.times(half, -1);

const at = Facts.slider.thumb.vars.sliderThumbPosition;

const filled = Facts.slider.indicator.vars;

// effect/ui/kit counts the parts' places from the left and the bottom in either direction: an
// override cannot move them.
const counted = [
  "insetBlockStart",
  "insetBlockEnd",
  "insetInlineStart",
  "insetInlineEnd",
  "translate",
] as const;

export const parts = {
  control: Part.make("@kutur-kit/effect-ui/Slider.control", Part.noFacts, {
    deny: [
      "marginBlockStart",
      "marginBlockEnd",
      "marginInlineStart",
      "marginInlineEnd",
      "touchAction",
    ],
    tokens: themes,
  }),
  track: Part.make("@kutur-kit/effect-ui/Slider.track", Part.noFacts, {
    deny: [
      "marginBlockStart",
      "marginBlockEnd",
      "marginInlineStart",
      "marginInlineEnd",
      "borderBlockStartWidth",
      "borderBlockEndWidth",
      "borderInlineStartWidth",
      "borderInlineEndWidth",
    ],
    tokens: themes,
  }),
  indicator: Part.make("@kutur-kit/effect-ui/Slider.indicator", Facts.slider.indicator, {
    deny: [...counted, "inlineSize", "blockSize"],
    tokens: themes,
  }),
  // Its shadow holds its edge and its focus ring.
  thumb: Part.make("@kutur-kit/effect-ui/Slider.thumb", Facts.slider.thumb, {
    deny: [...counted, "boxShadow", "position"],
    tokens: [...themes, layers],
  }),
  root: Part.make("@kutur-kit/effect-ui/Slider.root", Part.noFacts, { tokens: themes }),
  label: Part.make("@kutur-kit/effect-ui/Slider.label", Part.noFacts, { tokens: themes }),
  value: Part.make("@kutur-kit/effect-ui/Slider.value", Part.noFacts, { tokens: themes }),
};

const orientation = Recipe.literals(["horizontal", "vertical"]);

// --- Root, label and value ---------------------------------------------------------------------

/** The label at the start and the value at the end, over the control. */
export const root = Recipe.make(parts.root, {
  base: Look.make({
    display: "grid",
    gridTemplateColumns: Css.tracks([Css.minmax(0, "1fr"), "auto"]),
    alignItems: "baseline",
    columnGap: space.x3,
    inlineSize: "100%",
    minInlineSize: 0,
    color: color.fg,
    fontFamily: type.sans,
    fontSize: box.font,
    lineHeight: box.line,
  }),
  variants: {
    /** Left out, the size around the slider, and `md` on a page. */
    size: Recipe.optional(sizes),
    /** The indicator's color: `accent` (default), `neutral` or `danger`. */
    tone: Recipe.withDefault(tones, "accent"),
    orientation: Recipe.like(orientation, {
      horizontal: Look.empty,
      // As tall as its container, the control taking what the label leaves, and as wide as the
      // label and the value.
      vertical: Look.make({
        gridTemplateRows: Css.tracks(["auto", Css.minmax(0, "1fr")]),
        justifyItems: "center",
        inlineSize: "auto",
        blockSize: "100%",
      }),
    }),
  },
});

/** What names the slider, over the control at its start: where the thumb lies at the least value. */
export const label = Recipe.make(parts.label, { base: field.label });

/**
 * The value's text, at the end of the label's line: quiet by its weight and its color, and its
 * end where the track's is. Its digits keep one width, so it does not shake as the value moves.
 */
export const value = Recipe.make(parts.value, {
  base: Look.make({
    gridColumnStart: 2,
    paddingInline: size.cap,
    color: color.fgMuted,
    fontVariantNumeric: "tabular-nums",
    fontWeight: type.quiet,
    textWrapMode: "nowrap",
  }),
});

// --- Control and track -------------------------------------------------------------------------

/**
 * What takes the presses: a control's height across the track, so a slider stands in a row of
 * controls as they do. effect/ui/kit counts the thumbs' and the indicator's places along its
 * content box. A browser takes a touch drag for a scroll without `touch-action`.
 */
export const controlBox = Recipe.make(parts.control, {
  base: Look.make({
    position: "relative",
    display: "flex",
    alignItems: "center",
    gridColumnStart: 1,
    gridColumnEnd: -1,
    blockSize: size.height,
    marginBlock: 0,
    marginInline: inset,
    touchAction: "none",
    cursor: "pointer",
  }),
  variants: {
    orientation: Recipe.like(orientation, {
      horizontal: Look.empty,
      vertical: Look.make({
        flexDirection: "column",
        justifyContent: "center",
        inlineSize: size.height,
        blockSize: "auto",
        minBlockSize: "10rem",
        marginBlock: inset,
        marginInline: 0,
      }),
    }),
    /** A thumb is dragged: the drag follows the pointer off it. */
    dragging: Recipe.flag(Look.make({ cursor: "grabbing" })),
    /** Dimmed, and it takes no pointer. The label and the value stay as they are. */
    disabled: disabled,
  },
});

/**
 * A well as long as the control and half a thumb at each end, so it starts and ends where the
 * thumb does at either end of the range. The half thumbs are its borders along its length, in
 * its own color: its padding box, which places the indicator, is then the control's content
 * box. Forced colors keep it, in GrayText.
 */
export const track = Recipe.make(parts.track, {
  base: Look.merge(
    Surface.decor({ fill: Forced.as(color.bgHover, "GrayText") }),
    Contrast.decorative(
      Look.make({
        position: "relative",
        boxSizing: "content-box",
        flexGrow: 1,
        blockSize: thickness,
        marginInline: outdent,
        borderBlockStartWidth: 0,
        borderBlockEndWidth: 0,
        borderInlineStartWidth: half,
        borderInlineEndWidth: half,
        borderStyle: "solid",
        borderColor: Forced.as(color.bgHover, "GrayText"),
        borderRadius: pill,
      }),
      { because: "the track border extends the track fill beneath the thumb" },
    ),
  ),
  variants: {
    orientation: Recipe.like(orientation, {
      horizontal: Look.empty,
      vertical: Look.make({
        inlineSize: thickness,
        blockSize: "auto",
        marginBlock: outdent,
        marginInline: 0,
        borderBlockStartWidth: half,
        borderBlockEndWidth: half,
        borderInlineStartWidth: 0,
        borderInlineEndWidth: 0,
      }),
    }),
  },
});

// --- Indicator ---------------------------------------------------------------------------------

/**
 * The range from the least value, or from the lower thumb, to the thumb, in the tone. It reaches
 * half a thumb back, under the thumb or to the track's start. Forced colors keep it, in
 * Highlight: the tone is a system color there.
 */
export const indicator = Recipe.make(parts.indicator, {
  base: Look.merge(
    Surface.decor({ fill: Forced.as(tone.base, "Highlight") }),
    Look.make({ position: "absolute", borderRadius: pill }),
  ),
  variants: {
    orientation: Recipe.like(orientation, {
      // The left edge is the inline start, and on a right-to-left page the inline end: `left`,
      // in logical names.
      horizontal: Look.make({
        insetBlock: 0,
        insetInlineStart: { rest: Css.minus(filled.sliderIndicatorStart, half), [rtl]: "auto" },
        insetInlineEnd: { [rtl]: Css.minus(filled.sliderIndicatorStart, half) },
        inlineSize: Css.plus(filled.sliderIndicatorSize, half),
      }),
      vertical: Look.make({
        insetBlockStart: "auto",
        insetBlockEnd: Css.minus(filled.sliderIndicatorStart, half),
        insetInlineStart: { rest: 0, [rtl]: "auto" },
        insetInlineEnd: { [rtl]: 0 },
        inlineSize: "100%",
        blockSize: Css.plus(filled.sliderIndicatorSize, half),
      }),
    }),
  },
});

// --- Thumb -------------------------------------------------------------------------------------

/**
 * The knob, the line square, centred on its value and raised off the track: the page's color in
 * a hairline at 3:1 on a light page, the text's on a dark one. Its `<input>` has the focus, so
 * the ring is drawn while focus is inside it, and forced colors draw its edge as an outline
 * inside it. The thumb is smaller than a pointer's target: a box of the target's size takes the
 * pointer for it.
 */
export const thumb = Recipe.make(parts.thumb, {
  base: Look.merge(
    Token.theme(layers, { edge: shadow.edgeStrong }),
    // The ring while its `<input>` shows the keyboard's ring, and the edge under forced colors.
    Focus.within({
      color: "#000000",
      halo: "#ffffff",
      under: layers.edge,
      width: "2px",
      gap: "2px",
      when: "focus-visible",
      edge: Forced.edge({ color: "ButtonBorder", inside: true }),
    }),
    Look.merge(
      Surface.decor({ fill: Css.lightDark(palette.bg, palette.fg) }),
      Look.make({
        position: "absolute",
        boxSizing: "border-box",
        inlineSize: glyph,
        blockSize: glyph,
        borderRadius: pill,
        cursor: "grab",
        "::before": {
          content: Css.str(""),
          position: "absolute",
          insetBlockStart: "50%",
          insetInlineStart: { rest: "50%", [rtl]: "auto" },
          insetInlineEnd: { [rtl]: "50%" },
          inlineSize: size.target,
          blockSize: size.target,
          translate: Css.xy("-50%", "-50%"),
        },
      }),
    ),
  ),
  variants: {
    orientation: Recipe.like(orientation, {
      horizontal: Look.make({
        insetBlockStart: "50%",
        insetInlineStart: { rest: at, [rtl]: "auto" },
        insetInlineEnd: { [rtl]: at },
        translate: Css.xy("-50%", "-50%"),
      }),
      vertical: Look.make({
        insetBlockStart: "auto",
        insetBlockEnd: at,
        insetInlineStart: { rest: "50%", [rtl]: "auto" },
        insetInlineEnd: { [rtl]: "50%" },
        translate: Css.xy("-50%", "50%"),
      }),
    }),
    dragging: Recipe.flag(Look.make({ cursor: "grabbing" })),
  },
});
