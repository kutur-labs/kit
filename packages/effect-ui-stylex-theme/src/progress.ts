// @effect/ui-kit's Progress, styled by the theme, with `restyle`.
import { Progress as UiProgress } from "@effect/ui-kit/Progress";
import { ProgressStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { bar } from "./internal/bar.ts";
import { base } from "./internal/base.ts";
import { field } from "./internal/field.ts";
import { themed } from "./internal/themed.ts";
import { motion } from "./tokens.stylex.ts";

// From wholly before the track's inline start to wholly past its end, for an indicator 40% of its
// width. A margin rather than translate, so it runs the other way in a right-to-left page.
const sweep = stylex.keyframes({
  from: { marginInlineStart: "-40%" },
  to: { marginInlineStart: "100%" },
});

// Under reduced motion the indicator fills the track and fades instead: a still segment would read
// as a value.
const pulse = stylex.keyframes({
  from: { opacity: 1 },
  "50%": { opacity: 0.4 },
  to: { opacity: 1 },
});

const styles = stylex.create({
  // Linear, as updates often stream in and each would restart an ease-out.
  indicator: { transitionTimingFunction: "linear" },
  // @effect/ui-kit sets no width while indeterminate.
  indeterminate: {
    minInlineSize: { default: "40%", "@media (prefers-reduced-motion: reduce)": "100%" },
    animationName: { default: sweep, "@media (prefers-reduced-motion: reduce)": pulse },
    animationDuration: `calc(${motion.slow} * 10)`,
    animationIterationCount: "infinite",
    animationTimingFunction: "ease-in-out",
  },
});

// A thin round track filled with the accent, under a label and the value at its end, and a
// segment sweeping across the track while indeterminate.
const look = {
  root: bar.root,
  label: field.label,
  value: [field.label, field.value, bar.value],
  track: [bar.track, base.borderFill],
  indicator: (state) => [bar.fill, styles.indicator, state.indeterminate && styles.indeterminate],
} satisfies ProgressStyle.Styles;

// `Progress`'s call signature, as @effect/ui-kit types a function that wraps a component. Named,
// so that this package's declarations follow the installed @effect/ui-kit and do not spell out the
// props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiProgress<Msg, RV, RF>>[0],
  options: Parameters<typeof UiProgress<Msg, RV, RF>>[1],
) => ReturnType<typeof UiProgress<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<ProgressStyle.Styles>>(
  ...layers: ProgressStyle.Layers<List, [typeof look]>
): Call => ProgressStyle.styled(UiProgress, look, ...layers);

/**
 * @effect/ui-kit's `Progress`, styled by the theme: call it in a view as you would `Progress`,
 * and keep `Progress` from `@effect/ui-kit` for what names the component. Draw
 * `progress.label(h.span)` and `progress.value(h.span)` in the root, then
 * `progress.indicator(h.div)` inside `progress.track(h.div)`. While the value is `null`, a
 * segment sweeps across the track, or fades in place under reduced motion.
 */
export const Progress = themed(restyle, {});
