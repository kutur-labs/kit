// @effect/ui-kit's Checkbox, styled by the theme, with `restyle` and `mark`.
import { Checkbox as UiCheckbox } from "@effect/ui-kit/Checkbox";
import { CheckboxStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { field } from "./internal/field.ts";
import { dash, tick, type Draws } from "./internal/marks.ts";
import { themed } from "./internal/themed.ts";
import { color, fontSize, lineHeight, radius, size } from "./tokens.stylex.ts";

const styles = stylex.create({
  // Positioned for base.hitArea. field.mark draws the edge.
  box: {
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
    // Rounder than 0.25rem, a 1rem box reads as a radio.
    borderRadius: `min(${radius.control}, 0.25rem)`,
    backgroundColor: color.surface,
    color: color.onAccent,
    cursor: "pointer",
  },
  // The label's font, after base.lineMark's, so the box centres on the label's first line whatever
  // font the row inherits.
  line: { fontSize: fontSize.md, lineHeight: lineHeight.md },
  checked: { backgroundColor: color.accent },
  // The indicator and the mark in it fill the box inside its edge.
  fill: { display: "grid", inlineSize: "100%", blockSize: "100%" },
});

// A box with a size.target target, filled with the accent once checked or indeterminate. The
// indicator stays in the box while unchecked: `Checkbox.mark` keeps the tick undrawn then.
const look = {
  root: (state) => [
    styles.box,
    base.lineMark,
    styles.line,
    base.hitArea,
    base.focusRing,
    field.ring,
    field.mark,
    (state.checked || state.indeterminate) && [styles.checked, field.markOn],
    state.readOnly && base.readOnly,
    state.disabled && base.disabled,
  ],
  indicator: styles.fill,
} satisfies CheckboxStyle.Styles;

// `Checkbox`'s call signature, as @effect/ui-kit types a function that wraps a component. Named,
// so that this package's declarations follow the installed @effect/ui-kit and do not spell out
// the props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiCheckbox<Msg, RV, RF>>[0],
  options: Parameters<typeof UiCheckbox<Msg, RV, RF>>[1],
) => ReturnType<typeof UiCheckbox<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<CheckboxStyle.Styles>>(
  ...layers: CheckboxStyle.Layers<List, [typeof look]>
): Call => CheckboxStyle.styled(UiCheckbox, look, ...layers);

/** What `Checkbox.mark` reads of the parts a checkbox's view gets. */
type Ticked = Readonly<{ checked: boolean; indeterminate: boolean }>;

/**
 * @effect/ui-kit's `Checkbox`, styled by the theme: call it in a view as you would `Checkbox`, and
 * keep `Checkbox` from `@effect/ui-kit` for what names the component. Draw the indicator inside
 * the root with `Checkbox.mark` in it, and name the checkbox with a `<label>` around or beside
 * it: the box centres itself on the label's first line.
 */
export const Checkbox = themed(restyle, {
  /**
   * The mark inside the indicator, from the parts the view gets: a dash while indeterminate, else
   * a tick that draws in once checked, as
   * `checkbox.indicator(h.span).children(Checkbox.mark(h, checkbox))`.
   */
  mark: <Msg>(h: Draws<Msg>, checkbox: Ticked) =>
    checkbox.indeterminate ? dash(h, styles.fill) : tick(h, checkbox.checked, styles.fill),
});
