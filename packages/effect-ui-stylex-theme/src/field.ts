// @effect/ui-kit's Field, styled by the theme, with `restyle`, `input` and `textarea`.
import type { Html } from "@effect/ui/html";

import { Field as UiField } from "@effect/ui-kit/Field";
import { FieldStyle, sx } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { field } from "./internal/field.ts";
import { themed } from "./internal/themed.ts";

const styles = stylex.create({
  // As many lines tall as its `rows`, and resizable in height only: the field sets its width.
  textarea: { display: "block", resize: "vertical" },
});

// The label over the control, with the description and the error under it. The control is often
// another component's part too, which draws it, so the field gives it its state alone: the invalid
// edge, through field.invalid, which shows whichever part is applied last, and the dimming of a
// disabled field, which the other part does not hear of. A group and the `focusWithin` wrapper
// are the other component's root to lay out. A disabled field stays invalid in its state, while
// @effect/ui-kit hides its error and takes `aria-invalid` off its control, so the edge is drawn
// for an enabled field alone.
const look = {
  root: field.stack,
  label: (state) => [field.label, state.disabled && base.disabled],
  control: (state) => [
    state.invalid && !state.disabled && field.invalid,
    state.disabled && base.disabled,
  ],
  legend: (state) => [field.label, state.disabled && base.disabled],
  member: (state) => [
    state.invalid && !state.disabled && field.invalid,
    state.disabled && base.disabled,
  ],
  description: (state) => [field.description, state.disabled && base.disabled],
  error: [field.description, field.invalidDescription],
} satisfies FieldStyle.Styles;

// `Field`'s call signature, as @effect/ui-kit types a function that wraps a component. Named, so
// that this package's declarations follow the installed @effect/ui-kit and do not spell out the
// props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiField<Msg, RV, RF>>[0],
  options: Parameters<typeof UiField<Msg, RV, RF>>[1],
) => ReturnType<typeof UiField<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<FieldStyle.Styles>>(
  ...layers: FieldStyle.Layers<List, [typeof look]>
): Call => FieldStyle.styled(UiField, look, ...layers);

/**
 * @effect/ui-kit's `Field`, styled by the theme: call it in a view as you would `Field`, and keep
 * `Field` from `@effect/ui-kit` for what names the component. The root stacks the label, the
 * control, the description and the error. The control takes its look from the themed component
 * drawn on it, such as `Input(h, { element: field.control(h.input), props })` or
 * `checkbox.root(field.control(h.button))`, and from the field its invalid edge and the dimming of
 * a disabled field, in either order of the two parts.
 */
export const Field = themed(restyle, {
  /**
   * An `<input>` with the look of the theme's `Input`, for a control with no component of its
   * own, such as an input the browser keeps the value of: `field.control(Field.input(h))`. It
   * sets the element's class, so a `.class(...)` of yours on it replaces its look.
   */
  input: <Msg>(h: Html.H<Msg>) =>
    h.input.class(sx(field.control, base.hoverEase, base.focusRing, field.ring)),
  /**
   * A `<textarea>` with the look of the theme's `Input`, as many lines tall as its `rows` and
   * resizable in height: `field.control(Field.textarea(h))`. It sets the element's class, so a
   * `.class(...)` of yours on it replaces its look.
   */
  textarea: <Msg>(h: Html.H<Msg>) =>
    h.textarea.class(
      sx(field.control, base.hoverEase, styles.textarea, base.focusRing, field.ring),
    ),
});
