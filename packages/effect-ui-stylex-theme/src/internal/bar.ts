// What Meter and Progress share: a label and a value over a thin round track, filled with the
// accent.
import * as stylex from "@stylexjs/stylex";

import { color, motion, radius, size, space } from "../tokens.stylex.ts";

export const bar = stylex.create({
  // The label at the start and the value at the end, over the track. Either may be left out: the
  // value keeps the end and the track its own row.
  root: {
    display: "grid",
    gridTemplateColumns: "1fr auto",
    columnGap: space.sm,
    rowGap: space.xs,
    color: color.text,
  },
  // Take field.label and field.value with it, so the digits keep one width as the value changes.
  value: { gridColumnStart: 2 },
  // Three eighths of a mark thick, so it follows a preset that resizes the marks. The fill takes
  // its height from here: @effect/ui-kit gives it `height: inherit`.
  track: {
    display: "flex",
    gridColumnStart: 1,
    gridColumnEnd: -1,
    inlineSize: "100%",
    blockSize: `calc(${size.mark} * 0.375)`,
    overflow: "hidden",
    borderRadius: radius.control,
  },
  // A value moves at motion.slow, and snaps under reduced motion. @effect/ui-kit writes the
  // value's share of the range as the fill's width.
  fill: {
    borderRadius: radius.control,
    backgroundColor: color.accent,
    transitionDuration: { default: motion.slow, "@media (prefers-reduced-motion: reduce)": "0s" },
    transitionProperty: "width",
    transitionTimingFunction: motion.easing,
  },
});
