// @effect/ui-kit's Switch, styled by the theme, with `restyle`.
import { Switch as UiSwitch } from "@effect/ui-kit/Switch";
import { SwitchStyle, type Styled } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { themed } from "./internal/themed.ts";
import { color, fontSize, lineHeight, shadow, size } from "./tokens.stylex.ts";

// The thumb is 2px smaller than a checkbox's box, so the track, a 1px edge and 1px padding around
// it, is size.mark plus 2px tall: 1.125rem by 2rem at the default size.mark.
const thumb = `calc(${size.mark} - 2px)`;

const styles = stylex.create({
  // A content box two thumbs wide, so the thumb moves by one thumb toward the inline end, in either
  // direction. base.hitArea takes ::before. Off, the track is filled in color.control, the 3:1 of
  // WCAG 1.4.11. The edge takes the fill's color, so forced colors, which keep system colors and
  // draw edges in theirs, still show the track.
  track: {
    position: "relative",
    display: "inline-flex",
    alignItems: "center",
    flexShrink: 0,
    boxSizing: "content-box",
    inlineSize: `calc(2 * ${thumb})`,
    blockSize: thumb,
    // Centres the track on a label's first line, as base.lineMark does a checkbox's box.
    marginBlock: `calc((1lh - ${thumb} - 4px) / 2)`,
    padding: 1,
    borderWidth: 1,
    borderStyle: "solid",
    borderColor: color.control,
    borderRadius: 9999,
    backgroundColor: color.control,
    fontSize: fontSize.md,
    lineHeight: lineHeight.md,
    cursor: "pointer",
  },
  on: { borderColor: color.accent, backgroundColor: color.accent },
  // In the surface color and raised by shadow.control; its start margin moves it. Take
  // base.movement with it, so it snaps under reduced motion.
  thumb: {
    inlineSize: thumb,
    blockSize: thumb,
    borderRadius: 9999,
    backgroundColor: color.surface,
    boxShadow: shadow.control,
    transitionProperty: "margin-inline-start",
  },
  slid: { marginInlineStart: thumb, backgroundColor: color.onAccent },
});

// A round track with a size.target target and its thumb at the start, filled with the accent and
// the thumb at the end once on.
const look = {
  root: (state) => [
    styles.track,
    base.hitArea,
    base.focusRing,
    state.checked && styles.on,
    state.readOnly && base.readOnly,
    state.disabled && base.disabled,
  ],
  thumb: (state) => [styles.thumb, base.movement, state.checked && styles.slid],
} satisfies SwitchStyle.Styles;

const restyle = <const List extends ReadonlyArray<SwitchStyle.Styles>>(
  ...layers: SwitchStyle.Layers<List, [typeof look]>
): Styled<typeof UiSwitch> => SwitchStyle.styled(UiSwitch, look, ...layers);

/**
 * @effect/ui-kit's `Switch`, styled by the theme: call it as you would `Switch`, and draw
 * `parts.thumb(h.span)` inside `parts.root(h.button)`. Name the switch with a `<label>` around or
 * beside it; the track centres itself on the label's first line.
 */
export const Switch = themed(restyle, {});
