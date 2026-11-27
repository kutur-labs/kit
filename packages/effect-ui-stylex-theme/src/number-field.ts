// @effect/ui-kit's NumberField, styled by the theme, with `restyle`, `minus`, `plus` and `scrub`.
import { NumberField as UiNumberField } from "@effect/ui-kit/NumberField";
import { NumberFieldStyle } from "@kutur-kit/effect-ui-stylex";
import * as stylex from "@stylexjs/stylex";

import { base } from "./internal/base.ts";
import { field } from "./internal/field.ts";
import { dash, plus, scrub, type Draws } from "./internal/marks.ts";
import { themed } from "./internal/themed.ts";
import { color, space } from "./tokens.stylex.ts";

const styles = stylex.create({
  // The input between its two buttons, or before them, in the order the view draws them.
  // field.control asks for the whole row and shrinks to the room the buttons leave.
  group: { display: "flex", gap: space.xs },
  // As wide as its text, so a drag starts on the label and not in the empty row beside it. The
  // cursor says which way to drag; a view that passes `direction: "vertical"` sets its own.
  scrubArea: { justifySelf: "start", cursor: "ew-resize" },
  // The pointer lock hides the pointer, and @effect/ui-kit moves this element in its place. The
  // mark is drawn in the text color with a halo in the surface's, so it shows on either.
  cursor: {
    display: "grid",
    color: color.text,
    filter: `drop-shadow(0 0 1px ${color.surface})`,
  },
});

// The buttons of a read-only field step nothing and have `aria-disabled` without the disabled
// state, so they dim by either.
const stepper = (state: NumberFieldStyle.State) => [
  base.button,
  base.iconButton,
  base.hitArea,
  base.focusRing,
  (state.disabled || state.readOnly) && base.disabledButton,
];

// A field for the number between a minus and a plus button, each a square as tall as the field.
// field.control draws the well of a read-only field from the `readonly` attribute @effect/ui-kit
// writes on the input.
const look = {
  root: field.stack,
  group: styles.group,
  input: (state) => [
    field.control,
    base.hoverEase,
    field.value,
    base.focusRing,
    field.ring,
    state.disabled && base.disabled,
  ],
  decrement: stepper,
  increment: stepper,
  scrubArea: (state) => [styles.scrubArea, (state.disabled || state.readOnly) && base.readOnly],
  scrubAreaCursor: styles.cursor,
} satisfies NumberFieldStyle.Styles;

// `NumberField`'s call signature, as @effect/ui-kit types a function that wraps a component.
// Named, so that this package's declarations follow the installed @effect/ui-kit and do not spell
// out the props and events of the one it was built with.
type Call = <Msg, RV = never, RF = never>(
  h: Parameters<typeof UiNumberField<Msg, RV, RF>>[0],
  options: Parameters<typeof UiNumberField<Msg, RV, RF>>[1],
) => ReturnType<typeof UiNumberField<Msg, RV, RF>>;

const restyle = <const List extends ReadonlyArray<NumberFieldStyle.Styles>>(
  ...layers: NumberFieldStyle.Layers<List, [typeof look]>
): Call => NumberFieldStyle.styled(UiNumberField, look, ...layers);

/**
 * @effect/ui-kit's `NumberField`, styled by the theme: call it in a view as you would
 * `NumberField`, and keep `NumberField` from `@effect/ui-kit` for what names the component. The
 * root stacks the scrub area, which usually holds the label, over the group, a row of the input
 * and the two buttons.
 */
export const NumberField = themed(restyle, {
  /** The minus inside the `decrement` button, which @effect/ui-kit names "Decrease". */
  minus: <Msg>(h: Draws<Msg>) => dash(h),
  /** The plus inside the `increment` button, which @effect/ui-kit names "Increase". */
  plus: <Msg>(h: Draws<Msg>) => plus(h),
  /**
   * A two-headed arrow for `scrubAreaCursor`, which stands in for the pointer during a drag:
   * `numberField.scrubAreaCursor(h.span)?.children(NumberField.scrub(h))`.
   */
  scrub: <Msg>(h: Draws<Msg>) => scrub(h),
});
