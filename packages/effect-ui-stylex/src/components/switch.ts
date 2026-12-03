// Switch: the elements of effect/ui/kit's Switch, drawn. Each takes the view's `h` and the parts
// `Switch` hands its view, applies its own part and returns the builder.

import type { Not, Styled } from "../mechanism/style.ts";
import type * as Html from "effect/ui/html/Html";
import type * as Switch from "effect/ui/kit/Switch";

import * as stylex from "@stylexjs/stylex";

import { choice, control, focus, motion } from "../design/looks.ts";
import { palette, radius, shadow, tone } from "../design/tokens.stylex.ts";

export { Switch } from "effect/ui/kit/Switch";

export type { SwitchParts } from "effect/ui/kit/Switch";

// The thumb lies this far inside the track.
const inset = "0.125rem";

// The thumb: the line less the inset on both sides.
const thumb = `calc(1lh - 2 * ${inset})`;

const s = stylex.create({
  // A track the line tall and two thumbs and the insets long, so the thumb moves by its own width
  // toward the line's end, in either direction.
  track: {
    display: "inline-flex",
    alignItems: "center",
    inlineSize: `calc(2 * ${thumb} + 2 * ${inset})`,
    paddingInline: inset,
  },
  // A round knob, raised off the track: the page's color on a light page and the text's on a dark
  // one, as a knob reads as a thing to push in both. On the tone it takes the tone's label color.
  // Forced colors keep both: the palette is system colors there. It slides along its start margin,
  // which follows the line's direction, and snaps under reduced motion.
  thumb: {
    display: "block",
    flexShrink: 0,
    inlineSize: thumb,
    blockSize: thumb,
    marginInline: 0,
    borderRadius: radius.full,
    backgroundColor: {
      default: `light-dark(${palette.bg}, ${palette.fg})`,
      "@media (forced-colors: active)": "CanvasText",
    },
    boxShadow: shadow.lift,
    forcedColorAdjust: "none",
    transitionProperty: "margin-inline-start",
  },
  slid: { marginInline: `${thumb} 0`, backgroundColor: tone.on },
});

/** The knob inside the track, at its start while off and at its end while on. */
export const SwitchThumb = <Msg>(
  h: Html.H<Msg>,
  parts: Pick<Switch.SwitchParts<Msg>, "thumb" | "checked">,
  options: Styled<Not<"marginInline" | "marginInlineStart" | "marginInlineEnd">> = {},
) =>
  parts.thumb(
    h.span.attrs(stylex.attrs(s.thumb, motion.move, parts.checked && s.slid, options.style)),
  );

/**
 * The track, as tall as the line, with its thumb inside: a field's fill in a hairline while off,
 * the accent while on. Name it with a `<label>` whose `for` is its id, in `choice.row` beside it.
 * Pass `element` to stack another part under it, as `field.control(h.button)`.
 */
export const SwitchRoot = <Msg, R = never>(
  h: Html.H<Msg>,
  parts: Pick<Switch.SwitchParts<Msg>, "root" | "thumb" | "checked" | "disabled" | "readOnly">,
  options: Styled<Not<"boxShadow">> &
    Readonly<{ element?: Switch.SwitchButton<Msg, R> | undefined }> = {},
) =>
  parts
    .root(
      (options.element ?? h.button).attrs(
        stylex.attrs(
          focus.ring,
          choice.mark,
          choice.round,
          s.track,
          parts.checked && choice.on,
          parts.readOnly && choice.readOnly,
          parts.disabled && control.disabled,
          options.style,
        ),
      ),
    )
    .children(SwitchThumb(h, parts));
