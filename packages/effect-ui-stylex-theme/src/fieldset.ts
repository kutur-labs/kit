// @effect/ui-kit's Fieldset, styled by the theme, with `restyle`.
import { Fieldset as UiFieldset } from "@effect/ui-kit/Fieldset";
import { FieldsetStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { themed } from "./internal/themed.ts";
import { color, fontSize, fontWeight, lineHeight, space } from "./tokens.stylex.ts";

const styles = stylex.create({
  // A grid, so the fields inside are spaced without styles of their own. No frame: the legend heads
  // the group, and space sets it apart from the next.
  fieldset: {
    display: "grid",
    gap: space.md,
    minInlineSize: 0,
    margin: 0,
    padding: 0,
    borderWidth: 0,
    color: color.text,
  },
  // Floated, so the browser lays a <legend> out as the group's first row rather than notched into
  // a frame; the grid ignores the float itself, on a <legend> and on the <div> a legend usually is.
  legend: {
    float: "inline-start",
    inlineSize: "100%",
    padding: 0,
    color: color.text,
    fontSize: fontSize.md,
    fontWeight: fontWeight.strong,
    lineHeight: lineHeight.md,
  },
});

// A group headed by its legend that spaces its fields. Disabled, it dims its legend only: each
// field inside reads the fieldset and dims its own parts, so nothing dims twice.
const look = {
  root: styles.fieldset,
  legend: (state) => [styles.legend, state.disabled && base.disabled],
} satisfies FieldsetStyle.Styles;

// `Fieldset`'s call signature, as @effect/ui-kit types a function that wraps a component. Named,
// so that this package's declarations follow the installed @effect/ui-kit and do not spell out
// the props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiFieldset<Msg, RV, RF>>[0],
  options: Parameters<typeof UiFieldset<Msg, RV, RF>>[1],
) => ReturnType<typeof UiFieldset<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<FieldsetStyle.Styles>>(
  ...layers: FieldsetStyle.Layers<List, [typeof look]>
): Call => FieldsetStyle.styled(UiFieldset, look, ...layers);

/**
 * @effect/ui-kit's `Fieldset`, styled by the theme: call it in a view as you would `Fieldset`, and
 * keep `Fieldset` from `@effect/ui-kit` for what names the component. It has no frame: the legend
 * heads the group, and the root spaces the fields under it.
 */
export const Fieldset = themed(restyle, {});
