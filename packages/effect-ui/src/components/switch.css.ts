// A style module: the track of a Switch and the thumb inside it, a recipe each.
import * as Contrast from "@kutur-kit/strict-css/Contrast";
import * as Css from "@kutur-kit/strict-css/Css";
import * as Look from "@kutur-kit/strict-css/Look";
import * as Part from "@kutur-kit/strict-css/Part";
import * as Recipe from "@kutur-kit/strict-css/Recipe";

import { forced } from "../design/conds.css.ts";
import { choice, control, motion, ringed, themes } from "../design/looks.css.ts";
import { palette, pill, shadow, tone } from "../design/tokens.css.ts";

// A control that takes no input, by opacity. Its other variant says what its colors draw, and a
// compound of the two says it is inactive. It is no export: drawn alone, the text it fades would
// fall below 4.5:1, and the build reads each export as an element.
const dimmed = Look.make({ opacity: 0.5, pointerEvents: "none" });

// The thumb lies this far inside the track.
const inset = "0.125rem";

// The thumb: the line less the inset on both sides.
const thumbSize = Css.minus("1lh", Css.times(inset, 2));

const parts = {
  // The thumb slides along its start margin.
  thumb: Part.make(Part.noFacts, {
    deny: ["marginInlineStart", "marginInlineEnd"],
    tokens: themes,
  }),
};

/**
 * A track the line tall and two thumbs and the insets long, so the thumb moves by its own width
 * toward the line's end, in either direction: a field's fill in a hairline while off, the accent
 * while on. Its shadow holds its focus ring, so an override sets no `boxShadow`.
 */
export const root = Recipe.make(ringed, {
  base: Look.replace(
    choice.round,
    Look.make({
      display: "inline-flex",
      alignItems: "center",
      inlineSize: Css.plus(Css.times(thumbSize, 2), Css.times(inset, 2)),
      paddingInline: inset,
    }),
  ),
  variants: {
    on: Recipe.flag(Look.merge(choice.on, choice.lifted)),
    readOnly: Recipe.flag(choice.readOnly),
    disabled: Recipe.flag(dimmed),
  },
  compound: {
    // A switch on that takes no input says so as a disabled one does.
    inactive: { when: { on: true, disabled: true }, look: control.inactive },
  },
});

/**
 * A round knob, raised off the track: the page's color on a light page and the text's on a dark
 * one, as a knob reads as a thing to push in both. On the tone it takes the tone's label color.
 * Forced colors keep both: the palette is system colors there. It slides along its start margin,
 * which follows the line's direction, and snaps under reduced motion.
 */
export const thumb = Recipe.make(parts.thumb, {
  base: Look.merge(
    motion.move,
    Look.make({
      display: "block",
      flexShrink: 0,
      inlineSize: thumbSize,
      blockSize: thumbSize,
      marginInline: 0,
      borderRadius: pill,
      backgroundColor: {
        rest: Css.lightDark(palette.bg, palette.fg),
        [forced]: Css.system("CanvasText"),
      },
      boxShadow: shadow.lift,
      // The knob is the switch's mark, which the track's colors are checked for.
      contrast: Contrast.nothing,
      forcedColorAdjust: "none",
      transitionProperty: Css.props("marginInlineStart"),
    }),
  ),
  variants: {
    slid: Recipe.flag(
      Look.make({ marginInlineStart: thumbSize, marginInlineEnd: 0, backgroundColor: tone.on }),
    ),
  },
});
