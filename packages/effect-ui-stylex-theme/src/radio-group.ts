// @effect/ui-kit's RadioGroup, styled by the theme, with `restyle`.
import { RadioGroup as UiRadioGroup } from "@effect/ui-kit/RadioGroup";
import { RadioGroupStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { field } from "./internal/field.ts";
import { themed } from "./internal/themed.ts";
import { color, fontSize, lineHeight, motion, size } from "./tokens.stylex.ts";

const styles = stylex.create({
  // The radio is the ring, as a checkbox's root is its box. Positioned for base.hitArea, and
  // field.mark draws the edge.
  ring: {
    position: "relative",
    display: "inline-grid",
    placeItems: "center",
    flexShrink: 0,
    boxSizing: "border-box",
    inlineSize: size.mark,
    blockSize: size.mark,
    padding: 0,
    borderWidth: 1,
    borderStyle: "solid",
    borderRadius: 9999,
    backgroundColor: color.surface,
    cursor: "pointer",
  },
  // The label's font, after base.lineMark's, so the ring centres on the label's first line
  // whatever font the row inherits.
  line: { fontSize: fontSize.md, lineHeight: lineHeight.md },
  // 7px of a 1rem ring, filled with the accent, which forced colors keep as Highlight. It fades:
  // @effect/ui-kit draws it for a first frame as `"starting"` and keeps it as `"ending"` until
  // this transition ends.
  dot: {
    inlineSize: `calc(${size.mark} * 0.4375)`,
    blockSize: `calc(${size.mark} * 0.4375)`,
    borderRadius: 9999,
    backgroundColor: color.accent,
    transitionDuration: motion.fast,
    transitionProperty: "opacity",
    transitionTimingFunction: motion.easing,
  },
  hidden: { opacity: 0 },
});

// A column of rings, each with a size.target target, the checked one with the accent for its edge
// and a dot in it. The dot of an unchecked radio shows only while it leaves, or not at all with
// `keepMounted`.
const look = {
  root: field.choices,
  radio: (state) => [
    styles.ring,
    base.lineMark,
    styles.line,
    base.hitArea,
    base.focusRing,
    field.ring,
    field.mark,
    state.checked && field.markOn,
    state.readOnly && base.readOnly,
    state.disabled && base.disabled,
  ],
  indicator: (state) => [
    styles.dot,
    (!state.checked || state.transitionStatus === "starting") && styles.hidden,
  ],
} satisfies RadioGroupStyle.Styles;

// `RadioGroup`'s call signature, as @effect/ui-kit types a function that wraps a component. Named,
// so that this package's declarations follow the installed @effect/ui-kit and do not spell out
// the props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiRadioGroup<Msg, RV, RF>>[0],
  options: Parameters<typeof UiRadioGroup<Msg, RV, RF>>[1],
) => ReturnType<typeof UiRadioGroup<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<RadioGroupStyle.Styles>>(
  ...layers: RadioGroupStyle.Layers<List, [typeof look]>
): Call => RadioGroupStyle.styled(UiRadioGroup, look, ...layers);

/**
 * @effect/ui-kit's `RadioGroup`, styled by the theme: call it in a view as you would
 * `RadioGroup`, and keep `RadioGroup` from `@effect/ui-kit` for what names the component. The
 * root is a column: put each radio in it with its label, and draw the indicator inside the radio,
 * as `radioGroup.radio({ element: h.button, value }).children(radioGroup.indicator({ element:
 * h.span, value }))`. The dot fades in and out, and the ring centres itself on the label's first
 * line.
 */
export const RadioGroup = themed(restyle, {});
