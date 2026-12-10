// A style module: a Switch's two elements, a recipe each.
import * as Css from "../../../src/Css.ts";
import * as Forced from "../../../src/Forced.ts";
import * as Look from "../../../src/Look.ts";
import * as Motion from "../../../src/Motion.ts";
import * as Recipe from "../../../src/Recipe.ts";
import * as Surface from "../../../src/Surface.ts";
import * as Token from "../../../src/Token.ts";
import { hover, rtl } from "../conds.css.ts";
import { control, focus, free, ringed, tones } from "../looks.css.ts";
import { color, moves, palette, time, tone } from "../tokens.css.ts";

const track = Token.vars("track", { width: "2.25rem", height: "1.25rem", gap: "0.125rem" });

const sizes = {
  sm: Token.theme(track, { width: "1.75rem", height: "1rem" }),
  md: Token.theme(track, { width: "2.25rem", height: "1.25rem" }),
};

const knob = Css.minus(track.height, Css.times(track.gap, 2));

const travel = Css.minus(track.width, track.height);

export const root = Recipe.make(ringed, {
  base: Look.merge(
    focus.ring,
    Motion.transitions(Motion.fade("backgroundColor", time.fast, time.out)),
    Look.merge(
      Surface.decor({
        // Off: a quiet well. Under forced colors the system draws the control's own colors.
        fill: Forced.as(color.field, "ButtonFace"),
      }),
      Look.make({
        boxSizing: "border-box",
        display: "inline-flex",
        flexShrink: 0,
        alignItems: "center",
        inlineSize: track.width,
        blockSize: track.height,
        paddingBlock: 0,
        paddingInline: track.gap,
        borderStyle: "none",
        borderRadius: "9999px",
        cursor: "pointer", // The track draws no text: its knob is an element of its own.
      }),
    ),
  ),
  variants: {
    size: Recipe.withDefault(sizes, "md"),
    tone: Recipe.withDefault(tones, "accent"),
    checked: Recipe.flag(
      Surface.decor({
        // Under forced colors the checked track is Highlight, under the pointer too.
        fill: {
          rest: Forced.as(tone.base, "Highlight"),
          [hover]: Forced.as(color.toneHover, "Highlight"),
        },
      }),
    ),
    disabled: Recipe.flag(control.disabled),
  },
});

export const thumb = Recipe.make(free, {
  base: Look.merge(
    Motion.transitions(Motion.move("translate", moves.fast, time.out)),
    Look.merge(
      Surface.decor({ fill: Forced.as(palette.bg, "ButtonText") }),
      Look.make({
        display: "block",
        inlineSize: knob,
        blockSize: knob,
        borderRadius: "9999px",
      }),
    ),
  ),
  variants: {
    checked: Recipe.flag(
      Look.merge(
        Surface.decor({ fill: Forced.as(tone.on, "HighlightText") }),
        Look.make({ translate: { rest: travel, [rtl]: Css.times(travel, -1) } }),
      ),
    ),
  },
});
