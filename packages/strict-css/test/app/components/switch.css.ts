// A style module: a Switch's two elements, a recipe each.
import * as Css from "../../../src/Css.ts";
import * as Look from "../../../src/Look.ts";
import * as Recipe from "../../../src/Recipe.ts";
import * as Surface from "../../../src/Surface.ts";
import * as Token from "../../../src/Token.ts";
import { forced, hover, reduced, rtl } from "../conds.css.ts";
import { control, focus, free, ringed, tones } from "../looks.css.ts";
import { color, palette, time, tone } from "../tokens.css.ts";

const track = Token.vars("track", { width: "2.25rem", height: "1.25rem", gap: "0.125rem" });

const sizes = {
  sm: Token.theme(track, { width: "1.75rem", height: "1rem" }),
  md: Token.theme(track, { width: "2.25rem", height: "1.25rem" }),
};

const knob = Css.minus(track.height, Css.times(track.gap, 2));

const travel = Css.minus(track.width, track.height);

const pace = Look.make({
  transitionDuration: { rest: time.fast, [reduced]: "0s" },
  transitionTimingFunction: time.out,
});

export const root = Recipe.make(ringed, {
  base: Look.merge(
    focus.ring,
    pace,
    Look.merge(
      Surface.decor({
        // Off: a quiet well. Under forced colors the system draws the control's own colors.
        fill: { rest: color.field, [forced]: Css.system("ButtonFace") },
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
        transitionProperty: Css.props("backgroundColor"),
        forcedColorAdjust: "none",
      }),
    ),
  ),
  variants: {
    size: Recipe.withDefault(sizes, "md"),
    tone: Recipe.withDefault(tones, "accent"),
    checked: Recipe.flag(
      Surface.decor({
        // `hover` and `forced` can both hold, so the look says what is drawn under both: the
        // types refuse this property without the branch nested in `forced`.
        fill: {
          rest: tone.base,
          [hover]: color.toneHover,
          [forced]: { rest: Css.system("Highlight"), [hover]: Css.system("Highlight") },
        },
      }),
    ),
    disabled: Recipe.flag(control.disabled),
  },
});

export const thumb = Recipe.make(free, {
  base: Look.merge(
    pace,
    Look.merge(
      Surface.decor({ fill: { rest: palette.bg, [forced]: Css.system("ButtonText") } }),
      Look.make({
        display: "block",
        inlineSize: knob,
        blockSize: knob,
        borderRadius: "9999px",
        transitionProperty: Css.props("translate"),
      }),
    ),
  ),
  variants: {
    checked: Recipe.flag(
      Look.merge(
        Surface.decor({ fill: { rest: tone.on, [forced]: Css.system("HighlightText") } }),
        Look.make({ translate: { rest: travel, [rtl]: Css.times(travel, -1) } }),
      ),
    ),
  },
});
